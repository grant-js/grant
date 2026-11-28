import type {
  CdmApplyContext,
  CdmExportContext,
  CdmPermissionRefSpec,
  CdmTeardownContext,
  ICdmEntityHandler,
  IPermissionService,
  IProjectPermissionService,
  IResourceService,
} from '@grantjs/core';
import { PermissionCdmInput } from '@grantjs/schema';

import {
  buildCdmImportMetadata,
  CDM_EXPORT_CATALOG_SNAPSHOT_KEY,
  isCdmCatalogSnapshotMetadata,
  isProjectCdmImportKind,
  mergeCdmImporterMetadata,
  readGrantPermissionIdFromCdmExportMetadata,
} from '@/constants/cdm-import.constants';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type {
  ProjectImportRepository,
  ResolvedCdmPermission,
} from '@/repositories/project-import.repository';

import { cdmExportKey, cdmTagKeyById } from '../cdm-export-key.lib';
import { extractCdmSourceMetadata } from '../cdm-export-metadata.lib';
import {
  buildMatchedCdmMetadata,
  isSameJson,
  matchCdmRowsByKey,
  resolveCdmConflict,
} from '../cdm-key-match.lib';
import { mapOwnerIdToExportedTagFields } from '../pivot-tag-export.lib';

const PERMISSION_INPUT_KEY = 'permissions' as const;

/**
 * Apply matches each custom permission's key against the project's CDM-marked permissions
 * first (see {@link matchCdmRowsByKey}): a match is updated in place (or skipped, or refused,
 * per `mode.onConflict`), never created again. Catalog snapshot rows bind to a catalog permission
 * (no import marker): by `grantPermissionId` when that id is one with the same resource slug and
 * action, else by resource slug + action + condition (counted in `catalogRowsBoundBySlug`),
 * else the import is refused naming the position; nothing is created for them.
 */
export class PermissionCdmEntity implements ICdmEntityHandler<
  PermissionCdmInput,
  PermissionCdmInput
> {
  public readonly handlerKind = 'permission';
  public readonly inputKey = PERMISSION_INPUT_KEY;
  public readonly order = 4;

  constructor(
    private readonly importRepo: ProjectImportRepository,
    private readonly exportRepo: ProjectExportRepository,
    private readonly permissions: IPermissionService,
    private readonly projectPermissions: IProjectPermissionService,
    private readonly resources: IResourceService
  ) {}

  public validateInput(input: readonly PermissionCdmInput[]): void {
    const externalKeys = new Set<string>();
    for (const p of input) {
      const key = p.key?.trim() ?? '';
      if (key === '') {
        throw new ValidationError('permissions[]: key is required for each permission');
      }
      if (externalKeys.has(key)) {
        throw new ValidationError(`Duplicate permissions key: ${key}`);
      }
      externalKeys.add(key);
      const resourceKey = p.resource?.trim() ?? '';
      if (resourceKey === '') {
        throw new ValidationError(`permissions[${key}]: resource is required`);
      }
      if (typeof p.action !== 'string' || p.action.trim() === '') {
        throw new ValidationError(`permissions[${key}]: action is required`);
      }
      if (typeof p.name !== 'string' || p.name.trim() === '') {
        throw new ValidationError(`permissions[${key}]: name is required`);
      }
    }
  }

  public collectPermissionRefs(
    _input: readonly PermissionCdmInput[]
  ): readonly CdmPermissionRefSpec[] {
    return [];
  }

  public async teardown(ctx: CdmTeardownContext): Promise<void> {
    const tx = ctx.tx as Transaction;
    const permissionIds = await this.importRepo.listCdmPermissionIdsForProject(ctx.projectId, tx);
    if (permissionIds.length === 0) return;
    await this.importRepo.bulkSoftDeleteCdmPermissions(permissionIds, ctx.projectId, tx);
  }

  public async apply(ctx: CdmApplyContext, input: readonly PermissionCdmInput[]): Promise<void> {
    const tx = ctx.tx as Transaction;
    // One batched lookup for the custom permissions (catalog snapshot rows bind to the catalog below).
    const matches = await matchCdmRowsByKey(this.importRepo, {
      kind: 'permission',
      projectId: ctx.projectId,
      keys: input
        .filter((row) => !isCdmCatalogSnapshotMetadata(row.metadata))
        .map((row) => row.key?.trim() ?? ''),
      result: ctx.result,
      tx,
    });
    for (const [index, row] of input.entries()) {
      const key = row.key?.trim() ?? '';
      const resourceKey = row.resource?.trim() ?? '';
      const resourceId = ctx.produced.resourceIds.get(resourceKey);
      if (!resourceId) {
        throw new ValidationError(
          `permissions[${key}]: resourceKey "${resourceKey}" must reference a resource declared in the same CDM document`
        );
      }

      if (isCdmCatalogSnapshotMetadata(row.metadata)) {
        const resource = await this.resources.getResourceById(resourceId, tx);
        if (!resource) {
          throw new NotFoundError('Resource');
        }
        // The Grant id binds when it is a catalog permission of this instance with the
        // document's resource slug and action; otherwise the catalog permission with the same
        // slug + action + condition binds (counted). Neither, or more than one: refused,
        // naming the position.
        let resolved: ResolvedCdmPermission;
        try {
          resolved = await this.importRepo.resolvePermission(
            {
              projectId: ctx.projectId,
              resourceSlug: resource.slug,
              action: row.action,
              permissionId: readGrantPermissionIdFromCdmExportMetadata(row.metadata),
              condition: (row.condition as Record<string, unknown> | null) ?? null,
              catalogOnly: true,
            },
            tx
          );
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          if (
            msg === 'PERMISSION_NOT_FOUND' ||
            msg === 'PERMISSION_CONDITION_MISMATCH' ||
            msg === 'PERMISSION_AMBIGUOUS'
          ) {
            throw new ValidationError(
              `permissions[${index}]: ${
                msg === 'PERMISSION_AMBIGUOUS'
                  ? 'more than one catalog permission on this instance matches this row'
                  : 'no catalog permission on this instance matches this row'
              }`
            );
          }
          throw e;
        }
        if (resolved.boundBySlug) {
          ctx.result.catalogRowsBoundBySlug += 1;
        }
        try {
          await this.projectPermissions.addProjectPermission(
            { projectId: ctx.projectId, permissionId: resolved.id },
            tx
          );
          ctx.result.projectPermissionsLinked += 1;
        } catch (e) {
          if (!(e instanceof ConflictError)) throw e;
        }
        ctx.produced.permissionIds.set(key, resolved.id);
        continue;
      }

      const match = matches.get(key);
      if (match) {
        ctx.produced.permissionIds.set(key, match.id);
        if (!resolveCdmConflict(ctx, match, `permissions[${key}]`)) continue;
        const condition = (row.condition as Record<string, unknown> | null) ?? null;
        const description = row.description ?? null;
        const matchedMetadata = buildMatchedCdmMetadata({
          existing: match.row.metadata,
          projectId: ctx.projectId,
          kind: 'permission',
          externalKey: key,
          importerMetadata: row.metadata,
        });
        if (
          match.row.name === row.name &&
          (match.row.description ?? null) === description &&
          match.row.action === row.action &&
          match.row.resourceId === resourceId &&
          isSameJson(match.row.condition ?? null, condition) &&
          isSameJson(match.row.metadata, matchedMetadata)
        ) {
          continue;
        }
        await this.permissions.updatePermission(
          match.id,
          {
            scope: ctx.scope,
            name: row.name,
            description,
            action: row.action,
            resourceId,
            condition,
            metadata: matchedMetadata,
          },
          tx
        );
        ctx.result.permissionsUpdated += 1;
        continue;
      }

      const metadata = mergeCdmImporterMetadata(
        buildCdmImportMetadata(ctx.projectId, 'permission', key),
        row.metadata
      );
      const permission = await this.permissions.createPermission(
        {
          name: row.name,
          description: row.description ?? null,
          action: row.action,
          resourceId,
          condition: (row.condition as Record<string, unknown> | null) ?? null,
          metadata,
        },
        tx
      );
      await this.projectPermissions.addProjectPermission(
        { projectId: ctx.projectId, permissionId: permission.id },
        tx
      );
      ctx.produced.permissionIds.set(key, permission.id);
      ctx.result.permissionsCreated += 1;
      ctx.result.projectPermissionsLinked += 1;
    }
  }

  /**
   * Project current `project_permissions` membership back to
   * `PermissionCdmInput[]`.
   *
   * Identity: `key = cdmExportKey({ kind: 'permission', ... })`: the key the import gave the
   * permission, or a generated one built from the Grant id alone.
   * `resourceKey` is the matching resource's exported key (recomputed here so a
   * single re-export call is enough — handlers don't share state via this path).
   * The Grant id is preserved under `metadata.grantPermissionId`, a trace an import never
   * stores. Only permissions with a live resource are listed (see
   * `getProjectLinkedPermissionsForExport`), and that resource is always in the resources slice.
   */
  public async export(ctx: CdmExportContext): Promise<readonly PermissionCdmInput[]> {
    const tx = ctx.tx as Transaction | undefined;
    const [permissionRows, resourceRows, permissionTagRows, tagDefs] = await Promise.all([
      this.exportRepo.getProjectLinkedPermissionsForExport(ctx.projectId, tx),
      this.exportRepo.getProjectLinkedResourcesForExport(ctx.projectId, tx),
      this.exportRepo.getProjectPermissionTagsForExport(ctx.projectId, tx),
      this.exportRepo.getProjectTagDefinitions(ctx.projectId, tx),
    ]);

    const resourceKeyById = new Map<string, string>();
    for (const r of resourceRows) {
      resourceKeyById.set(
        r.resourceId,
        cdmExportKey({
          kind: 'resource',
          projectId: ctx.projectId,
          grantId: r.resourceId,
          metadata: r.metadata,
        })
      );
    }

    const tagByPermission = mapOwnerIdToExportedTagFields(
      permissionTagRows.map((t) => ({
        ownerId: t.permissionId,
        tagId: t.tagId,
        isPrimary: t.isPrimary,
      })),
      cdmTagKeyById(ctx.projectId, tagDefs)
    );

    return permissionRows.flatMap((p) => {
      if (p.resourceId == null) {
        return [];
      }
      const resourceKey = resourceKeyById.get(p.resourceId);
      if (!resourceKey) {
        return [];
      }
      const externalKey = cdmExportKey({
        kind: 'permission',
        projectId: ctx.projectId,
        grantId: p.permissionId,
        metadata: p.metadata,
      });
      const cdmSource = stripPivotDerivedMetadata(extractCdmSourceMetadata(p.metadata));
      const catalogSnapshot = !isProjectCdmImportKind(p.metadata, ctx.projectId, 'permission');
      const metadata: Record<string, unknown> = {
        ...(cdmSource ?? {}),
        grantPermissionId: p.permissionId,
        ...(catalogSnapshot ? { [CDM_EXPORT_CATALOG_SNAPSHOT_KEY]: true } : {}),
      };
      const tagFields = tagByPermission.get(p.permissionId);
      return [
        {
          key: externalKey,
          resource: resourceKey,
          action: p.action,
          name: p.name,
          description: p.description,
          condition: p.condition,
          metadata,
          ...(tagFields && tagFields.tagKeys.length > 0
            ? { tags: tagFields.tagKeys, primaryTag: tagFields.primaryTagKey }
            : {}),
        },
      ];
    });
  }
}

/**
 * Earlier imports copied the permission's `groups`, `tags` and `primaryTag` into
 * `metadata.cdmSource`. The pivots are the only source of them, so an export drops the copies,
 * which also cleans rows written by those imports.
 */
const PIVOT_DERIVED_METADATA_KEYS = ['groups', 'tags', 'primaryTag'] as const;

function stripPivotDerivedMetadata(
  metadata: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (metadata == null) return null;
  const out = { ...metadata };
  for (const k of PIVOT_DERIVED_METADATA_KEYS) delete out[k];
  return Object.keys(out).length > 0 ? out : null;
}
