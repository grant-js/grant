import type {
  CdmApplyContext,
  CdmExportContext,
  CdmPermissionRefSpec,
  CdmTeardownContext,
  IApiKeyService,
  ICdmEntityHandler,
  IProjectUserApiKeyService,
} from '@grantjs/core';
import { CdmModeStrategy, Tenant } from '@grantjs/schema';

import { config } from '@/config';
import {
  buildCdmImportMetadata,
  CDM_IMPORT_METADATA_KEY,
  extractProjectUserMetadataForCdmExport,
  mergeCdmImporterMetadata,
} from '@/constants/cdm-import.constants';
import {
  type CdmDocumentApiKeyForClassify,
  type CdmExistingApiKeyFingerprint,
  classifyCdmApiKeyReplace,
  fingerprintCdmApiKeySecret,
  readCdmApiKeyExternalKey,
  withCdmApiKeySecretFingerprint,
} from '@/lib/cdm/cdm-api-key-fingerprint.lib';
import {
  peekPreparedCdmApiKeyHashByClassifyKey,
  peekPreparedCdmApiKeyHashes,
} from '@/lib/cdm/hash-cdm-api-key-secrets.lib';
import { credentialFingerprint } from '@/lib/credential-fingerprint.lib';
import { ValidationError } from '@/lib/errors';
import { hashSecretAsync } from '@/lib/token.lib';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type { ProjectImportRepository } from '@/repositories/project-import.repository';
import { clientSecretSchema } from '@/services/cdm.schemas';

import type { CdmProjectUserApiKeyInternal } from '../cdm-internal.types';
import { isSameJson, resolveCdmConflict } from '../cdm-key-match.lib';
import { buildExternalKey } from '../identity.lib';

const INPUT_KEY = 'projectUserApiKeys' as const;

type CdmImportMetadataBlock = {
  projectId?: string;
  kind?: string;
  externalKey?: string;
};

type PreparedApiKey = {
  userId: string;
  row: CdmProjectUserApiKeyInternal;
  secret: string;
  classifyKey: string;
  documentIndex: number;
};

type PreparedRows = {
  withSecret: PreparedApiKey[];
  withoutSecret: PreparedApiKey[];
};

/**
 * CDM handler for {@link project_user_api_keys}: export identity (no secret);
 * import takes a BYOK `clientSecret`. Runs after {@link UserAssignmentCdmEntity}.
 *
 * Replace matches by importer `externalKey` + HMAC fingerprint. Merge still creates.
 * Keys without `externalKey` do not keep/rotate.
 *
 * A key without a secret (an export never carries one) creates nothing: the project's key
 * that matches by `externalKey` or `clientId` is left as it is, otherwise the key is skipped
 * and counted in `projectUserApiKeysSkippedNoSecret`.
 */
export class ProjectUserApiKeyCdmEntity implements ICdmEntityHandler<
  CdmProjectUserApiKeyInternal,
  CdmProjectUserApiKeyInternal
> {
  public readonly handlerKind = 'projectUserApiKey';
  public readonly inputKey = INPUT_KEY;
  public readonly order = 300;

  constructor(
    private readonly importRepo: ProjectImportRepository,
    private readonly exportRepo: ProjectExportRepository,
    private readonly apiKeys: IApiKeyService,
    private readonly projectUserApiKeys: IProjectUserApiKeyService
  ) {}

  public validateInput(input: readonly CdmProjectUserApiKeyInternal[]): void {
    const externalKeys = new Set<string>();
    for (const row of input) {
      if (row.externalKey != null && row.externalKey !== '') {
        if (externalKeys.has(row.externalKey)) {
          throw new ValidationError(`Duplicate projectUserApiKeys externalKey: ${row.externalKey}`);
        }
        externalKeys.add(row.externalKey);
      }
      const secret = row.clientSecret?.trim() ?? '';
      if (!secret) {
        continue;
      }
      const parsed = clientSecretSchema.safeParse(secret);
      if (!parsed.success) {
        throw new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid clientSecret');
      }
    }
  }

  public collectPermissionRefs(
    _input: readonly CdmProjectUserApiKeyInternal[]
  ): readonly CdmPermissionRefSpec[] {
    return [];
  }

  /**
   * Replace set-diff lives in {@link apply} so unchanged keys can be kept.
   * Other handlers still teardown-then-apply.
   */
  public async teardown(_ctx: CdmTeardownContext): Promise<void> {}

  public async apply(
    ctx: CdmApplyContext,
    input: readonly CdmProjectUserApiKeyInternal[]
  ): Promise<void> {
    const tx = ctx.tx as Transaction;
    const { withSecret: prepared, withoutSecret } = this.prepareRows(ctx, input);
    const keptApiKeyIds = await this.keepOrSkipKeysWithoutSecret(ctx, withoutSecret, tx);

    if (ctx.modeStrategy === CdmModeStrategy.Replace) {
      await this.applyReplace(ctx, prepared, keptApiKeyIds, tx);
      return;
    }

    await this.applyMerge(ctx, prepared, withoutSecret, tx);
  }

  /**
   * Project current `project_user_api_keys` rows back to `ProjectUserApiKeyCdmInput[]`.
   *
   * Identity: prefer `metadata.cdmImport.externalKey` from the pivot (set on import);
   * otherwise `externalKey = buildExternalKey('apikey', clientId, userId)` using
   * identity resolved by {@link ProjectExportRepository.getProjectUserApiKeyExportIdentities}.
   *
   * The Grant client id is preserved on the row itself (not as identity); the
   * importer-supplied `cdmSource` history is preserved via
   * `extractProjectUserMetadataForCdmExport`. `clientSecret` and `cdmImport`
   * (including the secret fingerprint) are never emitted.
   */
  public async export(ctx: CdmExportContext): Promise<readonly CdmProjectUserApiKeyInternal[]> {
    const tx = ctx.tx as Transaction | undefined;
    const [rows, userImporterKeys] = await Promise.all([
      this.exportRepo.getProjectUserApiKeysForCdmExport(ctx.projectId, tx),
      this.exportRepo.getProjectUserImporterKeys(ctx.projectId, tx),
    ]);

    const derivedKeyApiKeyIds = rows
      .filter((row) => {
        const cdm = row.pivotMetadata[CDM_IMPORT_METADATA_KEY] as
          CdmImportMetadataBlock | undefined;
        const importerExternalKey = cdm?.externalKey;
        return importerExternalKey == null || importerExternalKey === '';
      })
      .map((row) => row.apiKeyId);
    const exportIdentities = await this.exportRepo.getProjectUserApiKeyExportIdentities(
      ctx.projectId,
      derivedKeyApiKeyIds,
      tx
    );

    return rows.map((row) => {
      const { apiKeyId, clientId, userId, name, description, expiresAt, pivotMetadata } = row;
      const cdm = pivotMetadata[CDM_IMPORT_METADATA_KEY] as CdmImportMetadataBlock | undefined;
      const importerExternalKey =
        cdm?.externalKey != null && cdm.externalKey !== '' ? cdm.externalKey : null;
      const identity = exportIdentities.get(apiKeyId);
      if (importerExternalKey == null && identity == null) {
        throw new ValidationError(
          `projectUserApiKeys: missing export identity for apiKeyId ${apiKeyId}`
        );
      }
      const externalKey =
        importerExternalKey ?? buildExternalKey('apikey', identity!.clientId, identity!.userId);
      const userKey = userImporterKeys.get(userId);
      const base = {
        clientId,
        name: name ?? undefined,
        description: description ?? undefined,
        expiresAt:
          expiresAt != null
            ? expiresAt instanceof Date
              ? expiresAt
              : new Date(String(expiresAt))
            : undefined,
        externalKey,
        metadata: extractProjectUserMetadataForCdmExport(pivotMetadata) ?? undefined,
      };
      if (userKey != null) {
        return { ...base, userKey, userId: undefined };
      }
      return { ...base, userId, userKey: undefined };
    });
  }

  private prepareRows(
    ctx: CdmApplyContext,
    input: readonly CdmProjectUserApiKeyInternal[]
  ): PreparedRows {
    const withSecret: PreparedApiKey[] = [];
    const withoutSecret: PreparedApiKey[] = [];
    for (const [documentIndex, row] of input.entries()) {
      // The provision step skipped this user (a deletion tombstone covers the key): no
      // identity exists to own a key, so the key is dropped, silently and uncounted.
      if (row.userKey != null && ctx.skippedUserKeys.has(row.userKey)) continue;
      const effectiveUserId = resolveApiKeyUserId(row, ctx);
      if (!ctx.assignmentUserIds.has(effectiveUserId)) {
        throw new ValidationError(
          `projectUserApiKeys: user ${effectiveUserId} is not part of this import's user assignments`
        );
      }
      const secret = row.clientSecret?.trim() ?? '';
      const externalKey = row.externalKey?.trim() ? row.externalKey.trim() : null;
      const item: PreparedApiKey = {
        userId: effectiveUserId,
        row,
        secret,
        classifyKey: externalKey ?? `__anon:${documentIndex}`,
        documentIndex,
      };
      if (secret || row.clientSecretHash?.trim()) {
        withSecret.push(item);
      } else {
        withoutSecret.push(item);
      }
    }
    return { withSecret, withoutSecret };
  }

  /**
   * Keys without a secret: keep the project key matching by `externalKey`, else by `clientId`
   * (counted unchanged), skip the rest. Returns the kept ids so replace does not delete them.
   */
  private async keepOrSkipKeysWithoutSecret(
    ctx: CdmApplyContext,
    items: readonly PreparedApiKey[],
    tx: Transaction
  ): Promise<ReadonlySet<string>> {
    const kept = new Set<string>();
    if (items.length === 0) {
      return kept;
    }
    const existing = await this.exportRepo.getProjectUserApiKeysForCdmExport(ctx.projectId, tx);
    const byExternalKey = new Map<string, string>();
    const byClientId = new Map<string, string>();
    for (const row of existing) {
      const externalKey = readCdmApiKeyExternalKey(row.pivotMetadata);
      if (externalKey) {
        byExternalKey.set(externalKey, row.apiKeyId);
      }
      byClientId.set(row.clientId, row.apiKeyId);
    }
    for (const item of items) {
      const externalKey = item.row.externalKey?.trim();
      const clientId = item.row.clientId?.trim();
      const match =
        (externalKey ? byExternalKey.get(externalKey) : undefined) ??
        (clientId ? byClientId.get(clientId) : undefined);
      if (match) {
        kept.add(match);
        ctx.result.projectUserApiKeysUnchanged += 1;
      } else {
        ctx.result.projectUserApiKeysSkippedNoSecret += 1;
      }
    }
    return kept;
  }

  private async applyReplace(
    ctx: CdmApplyContext,
    prepared: readonly PreparedApiKey[],
    keptApiKeyIds: ReadonlySet<string>,
    tx: Transaction
  ): Promise<void> {
    const existing = (
      await this.importRepo.listCdmProjectUserApiKeysForReplace(ctx.projectId, tx)
    ).filter((row) => !keptApiKeyIds.has(row.apiKeyId));
    const documentKeys: CdmDocumentApiKeyForClassify[] = prepared.map((item) => ({
      classifyKey: item.classifyKey,
      externalKey: item.row.externalKey?.trim() ? item.row.externalKey.trim() : null,
      secret: item.secret,
      documentIndex: item.documentIndex,
    }));
    const classified = classifyCdmApiKeyReplace(
      documentKeys,
      existing,
      config.cdm.apiKeyFingerprintHmacSecret
    );

    const deleteIds = classified.delete.map((row) => row.apiKeyId);
    if (deleteIds.length > 0) {
      await this.apiKeys.deleteApiKeysForCdmImport({ ids: deleteIds }, tx);
    }
    ctx.result.projectUserApiKeysDeleted += classified.delete.length;

    await this.applyClassified(ctx, classified, prepared, tx);
  }

  /**
   * Merge: a key with a secret whose `externalKey` names a CDM key of the project is that key,
   * not a new one. It is kept (the secret is the one it holds) or rotated, by the same rule a
   * replace uses, and never deleted. A key without a match is created. A key without a secret
   * keeps its existing behaviour (see {@link keepOrSkipKeysWithoutSecret}). For every key
   * matched by `externalKey` the importer's `cdmSource` metadata on the project link is
   * rewritten when it differs (`mode.onConflict` can skip or refuse a match). The key's name,
   * description and expiry are not written: no import path updates them.
   */
  private async applyMerge(
    ctx: CdmApplyContext,
    prepared: readonly PreparedApiKey[],
    withoutSecret: readonly PreparedApiKey[],
    tx: Transaction
  ): Promise<void> {
    const keyed = [...prepared, ...withoutSecret].filter((item) => item.row.externalKey?.trim());
    const byKey = new Map<string, CdmExistingApiKeyFingerprint>();
    if (keyed.length > 0) {
      let duplicateRows = 0;
      const duplicatedKeys = new Set<string>();
      for (const row of await this.importRepo.listCdmProjectUserApiKeysForReplace(
        ctx.projectId,
        tx
      )) {
        const key = row.externalKey?.trim() ?? '';
        if (key === '') continue;
        if (byKey.has(key)) {
          duplicateRows += 1;
          duplicatedKeys.add(key);
        } else {
          byKey.set(key, row);
        }
      }
      if (duplicateRows > 0) {
        ctx.result.warnings.push(
          `projectUserApiKeys: ${duplicateRows} duplicate row(s) for ${duplicatedKeys.size} key(s) in this project; ` +
            'each key matched its oldest row and nothing was deleted'
        );
      }
    }

    const matchedOf = (item: PreparedApiKey) => byKey.get(item.row.externalKey?.trim() ?? '');
    const skipped = new Set<PreparedApiKey>();
    const rewrite: { item: PreparedApiKey; existing: CdmExistingApiKeyFingerprint }[] = [];
    for (const item of keyed) {
      const existing = matchedOf(item);
      if (!existing) continue;
      const proceed = resolveCdmConflict(
        ctx,
        { id: existing.apiKeyId, row: {}, adopted: false },
        `projectUserApiKeys[${item.documentIndex}]`
      );
      if (proceed) rewrite.push({ item, existing });
      else skipped.add(item);
    }

    // Import metadata first: the rotate step below writes its fingerprint onto what it finds.
    const updates = rewrite.flatMap(({ item, existing }) => {
      const { cdmSource: _previous, ...rest } = existing.metadata ?? {};
      const metadata = mergeCdmImporterMetadata(rest, item.row.metadata ?? undefined);
      if (isSameJson(existing.metadata ?? {}, metadata)) return [];
      byKey.set(item.row.externalKey!.trim(), { ...existing, metadata });
      return [{ apiKeyId: existing.apiKeyId, projectId: ctx.projectId, metadata }];
    });
    await this.importRepo.updateCdmProjectUserApiKeyMetadata(updates, tx);
    ctx.result.projectUserApiKeysUpdated += updates.length;

    const toCreate = prepared.filter((item) => !matchedOf(item));
    const toClassify = prepared.filter((item) => matchedOf(item) && !skipped.has(item));
    if (toClassify.length > 0) {
      const classified = classifyCdmApiKeyReplace(
        toClassify.map((item) => ({
          classifyKey: item.classifyKey,
          externalKey: item.row.externalKey?.trim() ?? null,
          secret: item.secret,
          documentIndex: item.documentIndex,
        })),
        [...byKey.values()],
        config.cdm.apiKeyFingerprintHmacSecret
      );
      await this.applyClassified(ctx, { ...classified, delete: [] }, toClassify, tx);
    }
    if (toCreate.length > 0) {
      await this.createKeys(ctx, toCreate, tx);
      ctx.result.projectUserApiKeysCreated += toCreate.length;
    }
  }

  /** Rotates, keeps and creates the keys a classification names (the delete part is the caller's). */
  private async applyClassified(
    ctx: CdmApplyContext,
    classified: ReturnType<typeof classifyCdmApiKeyReplace>,
    prepared: readonly PreparedApiKey[],
    tx: Transaction
  ): Promise<void> {
    const preparedByClassifyKey = new Map(prepared.map((item) => [item.classifyKey, item]));

    const rotateItems = classified.rotate.map((row) => {
      const item = preparedByClassifyKey.get(row.document.classifyKey);
      if (!item) {
        throw new ValidationError('projectUserApiKeys: replace rotate is missing a document key');
      }
      return { item, existing: row.existing };
    });
    if (rotateItems.length > 0) {
      const rotateHashes = await resolveCdmApiKeyHashes(rotateItems.map((row) => row.item));
      await this.apiKeys.rotateApiKeysForCdmImport(
        {
          keys: rotateItems.map((row, index) => ({
            id: row.existing.apiKeyId,
            clientSecretHash: rotateHashes[index]!,
            clientSecretFingerprint: fingerprintOfHashedSecret(row.item),
          })),
        },
        tx
      );
      await this.writeFingerprints(
        ctx.projectId,
        rotateItems.map((row) => ({ item: row.item, existing: row.existing })),
        tx
      );
    }
    ctx.result.projectUserApiKeysRotated += classified.rotate.length;

    // A kept key holds the secret the document supplies (the HMAC matched), so a key that has
    // no plaintext fingerprint yet gets it now instead of waiting for its next rotation. The
    // secret, the hash and the copy table are not touched.
    const keepFingerprints = classified.keep
      .filter((row) => !row.existing.clientSecretFingerprint)
      .map((row) => ({
        id: row.existing.apiKeyId,
        clientSecretFingerprint: credentialFingerprint(row.document.secret),
      }));
    if (keepFingerprints.length > 0) {
      await this.apiKeys.setMissingClientSecretFingerprintsForCdmImport(
        { keys: keepFingerprints },
        tx
      );
    }
    ctx.result.projectUserApiKeysUnchanged += classified.keep.length;

    const createItems = classified.create.map((row) => {
      const item = preparedByClassifyKey.get(row.document.classifyKey);
      if (!item) {
        throw new ValidationError('projectUserApiKeys: replace create is missing a document key');
      }
      return item;
    });
    if (createItems.length > 0) {
      await this.createKeys(ctx, createItems, tx);
    }
    ctx.result.projectUserApiKeysCreated += createItems.length;
  }

  private async createKeys(
    ctx: CdmApplyContext,
    prepared: readonly PreparedApiKey[],
    tx: Transaction
  ): Promise<void> {
    const hashes = await resolveCdmApiKeyHashes(prepared);
    const created = await this.apiKeys.createApiKeysForCdmImport(
      {
        keys: prepared.map((item, index) => ({
          clientSecretHash: hashes[index]!,
          clientSecretFingerprint: fingerprintOfHashedSecret(item),
          clientId: item.row.clientId ?? undefined,
          scope: { tenant: Tenant.ProjectUser, id: `${ctx.projectId}:${item.userId}` },
          name: item.row.name ?? undefined,
          description: item.row.description ?? undefined,
          expiresAt:
            item.row.expiresAt != null ? new Date(item.row.expiresAt as string | Date) : undefined,
        })),
      },
      tx
    );

    await this.projectUserApiKeys.addProjectUserApiKeysForCdmImport(
      {
        links: created.map((key, index) => {
          const item = prepared[index]!;
          const fingerprint = fingerprintForSecret(item.secret, item.row.externalKey);
          const importBase = buildCdmImportMetadata(
            ctx.projectId,
            'projectUserApiKey',
            item.row.externalKey ?? undefined,
            fingerprint
          );
          return {
            projectId: ctx.projectId,
            userId: item.userId,
            apiKeyId: key.id,
            metadata: mergeCdmImporterMetadata(importBase, item.row.metadata ?? undefined),
          };
        }),
      },
      tx
    );
  }

  private async writeFingerprints(
    projectId: string,
    rows: readonly { item: PreparedApiKey; existing: CdmExistingApiKeyFingerprint }[],
    tx: Transaction
  ): Promise<void> {
    const updates = rows.flatMap((row) => {
      const fingerprint = fingerprintForSecret(row.item.secret, row.item.row.externalKey);
      if (!fingerprint) {
        return [];
      }
      const metadata = withCdmApiKeySecretFingerprint(row.existing.metadata ?? {}, fingerprint);
      return [{ apiKeyId: row.existing.apiKeyId, projectId, metadata }];
    });
    await this.importRepo.updateCdmProjectUserApiKeyMetadata(updates, tx);
  }
}

async function resolveCdmApiKeyHashes(prepared: readonly PreparedApiKey[]): Promise<string[]> {
  return Promise.all(
    prepared.map(async (item) => {
      if (item.row.clientSecretHash?.trim()) {
        return item.row.clientSecretHash.trim();
      }
      const byKey = peekPreparedCdmApiKeyHashByClassifyKey(item.classifyKey);
      if (byKey) {
        return byKey;
      }
      const ready = peekPreparedCdmApiKeyHashes();
      if (ready != null && ready.length === prepared.length) {
        const index = prepared.indexOf(item);
        const hash = ready[index];
        if (hash) {
          return hash;
        }
      }
      if (!item.secret) {
        throw new ValidationError('projectUserApiKeys: clientSecret is required for each key');
      }
      return hashSecretAsync(item.secret);
    })
  );
}

/**
 * SHA-256 of the plaintext the stored hash is made from, `null` when the importer supplied only
 * a hash (the plaintext is then unknown, so no fingerprint is claimed).
 */
function fingerprintOfHashedSecret(item: PreparedApiKey): string | null {
  if (item.row.clientSecretHash?.trim() || !item.secret) {
    return null;
  }
  return credentialFingerprint(item.secret);
}

function fingerprintForSecret(
  secret: string,
  externalKey: string | null | undefined
): string | undefined {
  if (!externalKey?.trim() || !secret) {
    return undefined;
  }
  const digest = fingerprintCdmApiKeySecret(secret, config.cdm.apiKeyFingerprintHmacSecret);
  return digest || undefined;
}

function resolveApiKeyUserId(row: CdmProjectUserApiKeyInternal, ctx: CdmApplyContext): string {
  if (row.userId != null && row.userId !== '') {
    return row.userId;
  }
  if (row.userKey != null && row.userKey !== '') {
    const id = ctx.produced.userIds.get(row.userKey);
    if (!id) {
      throw new ValidationError(`projectUserApiKeys: unresolved userKey '${row.userKey}'`);
    }
    return id;
  }
  throw new ValidationError('projectUserApiKeys: each entry requires userId or userKey');
}
