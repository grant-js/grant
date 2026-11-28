import { CDM_IMPORT_METADATA_KEY } from '@/constants/cdm-import.constants';

import { buildExternalKey } from './identity.lib';

/** A role's name without the `CDM: ` prefix an import gives the roles it creates. */
export function stripCdmRolePrefix(name: string): string {
  return name.startsWith('CDM: ') ? name.slice('CDM: '.length) : name;
}

/** The kinds of entity an export names by an external key and references from other sections. */
export type CdmKeyedKind = 'tag' | 'resource' | 'permission' | 'role' | 'group';

/**
 * The one export key of a tag, resource, permission, role or group: what `tags[].key`,
 * `resources[].key`, `permissions[].key`, `roles[].key`, `groups[].key` and every reference to
 * them (role, group and user permission refs, `tags` lists, `primaryTag`, `permissions[].resource`,
 * `roles[].groups`, `users[].roles`, `users[].groups`) use, so a re-import resolves each one.
 *
 * A row the import created keeps the key the document gave it: the importer key in
 * `metadata.cdmImport`, read only when it is for `projectId` and `kind`. Any other row gets a
 * generated key, built from the kind and the Grant id alone. A mutable field (a tag's name or
 * colour, a role's name) is never part of it, so a rename does not change the key.
 */
export function cdmExportKey(params: {
  kind: CdmKeyedKind;
  projectId: string;
  grantId: string;
  metadata: Record<string, unknown> | null | undefined;
}): string {
  return (
    readImporterKey(params.metadata, params.projectId, params.kind) ??
    buildExternalKey(params.kind, params.grantId)
  );
}

/** Tag id to export key for the tags of a project (`project_tags`), one map for every section. */
export function cdmTagKeyById(
  projectId: string,
  tagDefinitions: readonly { tagId: string; metadata: Record<string, unknown> }[]
): Map<string, string> {
  return new Map(
    tagDefinitions.map((t) => [
      t.tagId,
      cdmExportKey({ kind: 'tag', projectId, grantId: t.tagId, metadata: t.metadata }),
    ])
  );
}

function readImporterKey(
  metadata: Record<string, unknown> | null | undefined,
  projectId: string,
  kind: CdmKeyedKind | 'user'
): string | null {
  const marker = metadata?.[CDM_IMPORT_METADATA_KEY];
  if (marker == null || typeof marker !== 'object' || Array.isArray(marker)) return null;
  const m = marker as { projectId?: unknown; kind?: unknown; externalKey?: unknown };
  if (m.kind !== kind || m.projectId !== projectId) return null;
  const key = typeof m.externalKey === 'string' ? m.externalKey.trim() : '';
  return key === '' ? null : key;
}

/**
 * The importer's key for a user in this project, or null when the user has none. The one
 * rule for every user an export names (assignments, API keys, provisioned users): the
 * marker on this project's **membership row** first (written for users matched by email or
 * `grantUserId`, and for created ones), then the global user's marker (written for users the
 * import created). Both markers must be for `projectId` and `kind: 'user'`.
 */
export function resolveCdmUserImporterKey(params: {
  projectId: string;
  membershipMetadata?: Record<string, unknown> | null;
  globalMetadata?: Record<string, unknown> | null;
}): string | null {
  return (
    readImporterKey(params.membershipMetadata, params.projectId, 'user') ??
    readImporterKey(params.globalMetadata, params.projectId, 'user')
  );
}
