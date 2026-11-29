import type { CdmApplyContext } from '@grantjs/core';
import { CdmModeStrategy, CdmOnConflict } from '@grantjs/schema';

import {
  buildCdmImportMetadata,
  CDM_IMPORT_METADATA_KEY,
  CDM_SOURCE_METADATA_KEY,
  mergeCdmImporterMetadata,
} from '@/constants/cdm-import.constants';
import { ValidationError } from '@/lib/errors';
import { mergeImporterMetadataWithSearchable } from '@/lib/search-document.lib';
import type { Transaction } from '@/lib/transaction-manager.lib';
import type {
  CdmMatchKind,
  ProjectImportRepository,
} from '@/repositories/project-import.repository';

import { buildExternalKey } from './identity.lib';

/** A row of the project that a document entry names by key. */
export interface CdmMatch {
  id: string;
  /** The whole base-table row as it is now, to tell whether an update would change anything. */
  row: Record<string, unknown>;
  /** True for a row made outside CDM, matched by its generated key (and marked by the update). */
  adopted: boolean;
}

const KIND_LABEL: Record<CdmMatchKind, string> = {
  role: 'roles',
  group: 'groups',
  tag: 'tags',
  resource: 'resources',
  permission: 'permissions',
};

/** Kinds a row made outside CDM can be adopted for: the ones an export names by generated key. */
const ADOPTABLE_KINDS: ReadonlySet<CdmMatchKind> = new Set(['role', 'group', 'tag']);

/**
 * Looks the document's keys up in this project, one batched query per kind. A key matches:
 *
 * 1. the project's live row carrying this project's import marker for this kind and key (the
 *    oldest one by `created_at`, then id, when earlier merges left several; each extra row is
 *    counted into one warning that names the kind and the counts, never a key, a name or an id);
 * 2. for roles, groups and tags, otherwise the project's live row that has no `cdmImport` marker
 *    at all and whose generated export key (kind and Grant id, see `cdmExportKey`) is the key.
 *    That row was made outside CDM and an export names it by that key, so a re-import of the
 *    project's own export adopts it instead of copying it. Rows of other projects are never
 *    looked at, and a row marked for any import is never adopted.
 *
 * A key with neither gets no entry. Writes nothing.
 */
export async function matchCdmRowsByKey(
  repo: ProjectImportRepository,
  params: {
    kind: CdmMatchKind;
    projectId: string;
    keys: readonly string[];
    result: { warnings: string[] };
    tx: Transaction;
  }
): Promise<Map<string, CdmMatch>> {
  const { kind, projectId, tx } = params;
  const keys = [...new Set(params.keys.filter((k) => k !== ''))];
  const matches = new Map<string, CdmMatch>();
  if (keys.length === 0) return matches;

  const keyed = await repo.listCdmKeyedRows(kind, projectId, keys, tx);
  let duplicateRows = 0;
  const duplicatedKeys = new Set<string>();
  for (const r of keyed) {
    if (matches.has(r.externalKey)) {
      duplicateRows += 1;
      duplicatedKeys.add(r.externalKey);
      continue;
    }
    matches.set(r.externalKey, { id: r.id, row: r.row, adopted: false });
  }
  if (duplicateRows > 0) {
    params.result.warnings.push(
      `${KIND_LABEL[kind]}: ${duplicateRows} duplicate row(s) for ${duplicatedKeys.size} key(s) in this project; ` +
        'each key matched its oldest row and nothing was deleted'
    );
  }

  const generatedPrefix = `cdm-${kind}-`;
  const unmatched = keys.filter((k) => !matches.has(k) && k.startsWith(generatedPrefix));
  if (ADOPTABLE_KINDS.has(kind) && unmatched.length > 0) {
    const wanted = new Set(unmatched);
    for (const row of await repo.listUnmarkedProjectRows(kind, projectId, tx)) {
      const generated = buildExternalKey(kind, row.id);
      if (wanted.has(generated) && !matches.has(generated)) {
        matches.set(generated, { id: row.id, row, adopted: true });
      }
    }
  }
  return matches;
}

/** What an import does with a row its key matches: `update` (the default), `skip` or `fail`. */
export type CdmConflictAction = 'update' | 'skip' | 'fail';

/**
 * The one reading of `mode.onConflict`. A replace always rewrites what the document names (an
 * adopted row is the only match a replace can find, since its teardown removed the marked ones),
 * so the option only means something in a merge. Omitted or null is `update`.
 */
export function cdmConflictAction(
  ctx: Pick<CdmApplyContext, 'modeStrategy' | 'onConflict'>
): CdmConflictAction {
  if (ctx.modeStrategy === CdmModeStrategy.Replace) return 'update';
  switch (ctx.onConflict) {
    case CdmOnConflict.Skip:
      return 'skip';
    case CdmOnConflict.Fail:
      return 'fail';
    default:
      return 'update';
  }
}

/**
 * Applies `mode.onConflict` to a matched row: returns `true` when the caller should rewrite it,
 * `false` when it is left alone (`skip`, remembered in `ctx.skippedRowIds`), and throws a
 * `ValidationError` naming the position (not the key's row) for `fail`.
 */
export function resolveCdmConflict(
  ctx: Pick<CdmApplyContext, 'modeStrategy' | 'onConflict' | 'skippedRowIds'>,
  match: CdmMatch,
  position: string
): boolean {
  const action = cdmConflictAction(ctx);
  if (action === 'fail') {
    throw new ValidationError(
      `${position}: a row with this key already exists in the project and mode.onConflict is fail`
    );
  }
  if (action === 'skip') {
    ctx.skippedRowIds?.add(match.id);
    return false;
  }
  return true;
}

/**
 * The metadata of a matched row after an update: Grant's `cdmImport` marker for this project,
 * kind and key, the document's `metadata` and `searchable` as the row's `cdmSource` (replacing
 * the previous one, so a key the document dropped goes away), and every other top-level key the
 * row had (set outside CDM) kept as it is.
 */
export function buildMatchedCdmMetadata(params: {
  existing: unknown;
  projectId: string;
  kind: string;
  externalKey: string;
  importerMetadata: unknown;
  searchable?: Record<string, unknown> | null;
}): Record<string, unknown> {
  const rest: Record<string, unknown> = {};
  if (
    params.existing != null &&
    typeof params.existing === 'object' &&
    !Array.isArray(params.existing)
  ) {
    for (const [k, v] of Object.entries(params.existing as Record<string, unknown>)) {
      if (k === CDM_IMPORT_METADATA_KEY || k === CDM_SOURCE_METADATA_KEY) continue;
      rest[k] = v;
    }
  }
  const importer =
    params.importerMetadata != null &&
    typeof params.importerMetadata === 'object' &&
    !Array.isArray(params.importerMetadata)
      ? (params.importerMetadata as Record<string, unknown>)
      : params.importerMetadata == null
        ? undefined
        : params.importerMetadata;
  const withSearchable = mergeImporterMetadataWithSearchable(
    importer as Record<string, unknown> | undefined,
    params.searchable
  );
  return {
    ...rest,
    ...mergeCdmImporterMetadata(
      buildCdmImportMetadata(
        params.projectId,
        params.kind as Parameters<typeof buildCdmImportMetadata>[1],
        params.externalKey
      ),
      withSearchable
    ),
  };
}

/** Deep equality of two JSON values; object key order does not matter, array order does. */
export function isSameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => isSameJson(v, b[i]))
    );
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as object).filter(
      (k) => (a as Record<string, unknown>)[k] !== undefined
    );
    const kb = Object.keys(b as object).filter(
      (k) => (b as Record<string, unknown>)[k] !== undefined
    );
    return (
      ka.length === kb.length &&
      ka.every((k) =>
        isSameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
      )
    );
  }
  return false;
}

/** A tag pivot as a service lists it. */
export interface TagPivotRow {
  tagId: string;
  isPrimary: boolean;
}

/** Links and flags one owner's tag pivots, through the service of its kind (role, group, ...). */
export interface CdmTagPivotPort {
  add(ownerId: string, tagId: string, isPrimary: boolean): Promise<void>;
  setPrimary(ownerId: string, tagId: string, isPrimary: boolean): Promise<void>;
}

/**
 * Brings an owner's tag pivots to what the document says, additively: a tag the document lists
 * and the owner lacks (`existing` is what it has) is linked, a listed tag whose primary flag
 * differs gets the flag, and when the document names a primary tag, any other pivot of the owner
 * that is flagged primary loses the flag (an owner has one). A tag the document does not list is
 * never unlinked. Returns the number of pivots linked. Callers load `existing` for every owner
 * in one batch.
 */
export async function syncTagPivots(
  port: CdmTagPivotPort,
  ownerId: string,
  desired: readonly { tagId: string; isPrimary: boolean }[],
  existing: readonly TagPivotRow[]
): Promise<number> {
  const current = new Map(existing.map((p) => [p.tagId, p]));
  const hasPrimary = desired.some((d) => d.isPrimary);
  let linked = 0;
  for (const d of desired) {
    const row = current.get(d.tagId);
    if (!row) {
      await port.add(ownerId, d.tagId, d.isPrimary);
      linked += 1;
    } else if (row.isPrimary !== d.isPrimary) {
      await port.setPrimary(ownerId, d.tagId, d.isPrimary);
    }
  }
  if (hasPrimary) {
    const listed = new Set(desired.map((d) => d.tagId));
    for (const [tagId, row] of current) {
      if (!listed.has(tagId) && row.isPrimary) await port.setPrimary(ownerId, tagId, false);
    }
  }
  return linked;
}
