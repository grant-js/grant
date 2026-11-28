import { CDM_IMPORT_METADATA_KEY } from '@/constants/cdm-import.constants';

import type { CdmExternalKeyKind } from './identity.lib';
import { buildExternalKey } from './identity.lib';

export function resolveCdmExportExternalKey(
  kind: CdmExternalKeyKind,
  grantId: string,
  displayName: string,
  metadata: Record<string, unknown>,
  ...hashInputs: string[]
): string {
  const cdmImport = metadata[CDM_IMPORT_METADATA_KEY];
  if (cdmImport != null && typeof cdmImport === 'object' && !Array.isArray(cdmImport)) {
    const externalKey = (cdmImport as { externalKey?: string }).externalKey?.trim();
    if (externalKey && externalKey.length > 0) {
      return externalKey;
    }
  }
  return buildExternalKey(kind, grantId, displayName, ...hashInputs);
}

/** A role's name without the `CDM: ` prefix an import gives the roles it creates. */
export function stripCdmRolePrefix(name: string): string {
  return name.startsWith('CDM: ') ? name.slice('CDM: '.length) : name;
}

/**
 * The one export key of a role: `roles[].key` and every `users[].roles` entry use it, so a
 * re-import resolves each assignment. An imported role keeps the importer's key.
 */
export function cdmExportRoleKey(
  roleId: string,
  name: string,
  metadata: Record<string, unknown>
): string {
  return resolveCdmExportExternalKey('role', roleId, stripCdmRolePrefix(name), metadata);
}

/**
 * The one export key of a group: `groups[].key`, `roles[].groups` and `users[].groups` use it.
 * An imported group keeps the importer's key.
 */
export function cdmExportGroupKey(
  groupId: string,
  name: string,
  metadata: Record<string, unknown>
): string {
  return resolveCdmExportExternalKey('group', groupId, name, metadata);
}

function readImporterUserKey(
  metadata: Record<string, unknown> | null | undefined,
  projectId: string
) {
  const marker = metadata?.[CDM_IMPORT_METADATA_KEY];
  if (marker == null || typeof marker !== 'object' || Array.isArray(marker)) return null;
  const m = marker as { projectId?: unknown; kind?: unknown; externalKey?: unknown };
  if (m.kind !== 'user' || m.projectId !== projectId) return null;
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
    readImporterUserKey(params.membershipMetadata, params.projectId) ??
    readImporterUserKey(params.globalMetadata, params.projectId)
  );
}
