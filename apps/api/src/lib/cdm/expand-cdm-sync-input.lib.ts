import type {
  GroupCdmInput,
  PermissionCdmInput,
  ResourceCdmInput,
  RoleCdmInput,
  SyncProjectInput,
  TagCdmInput,
} from '@grantjs/schema';
import { CdmFindBy } from '@grantjs/schema';

import {
  isCdmCatalogSnapshotMetadata,
  stripCdmExportTraces,
} from '@/constants/cdm-import.constants';
import { ValidationError } from '@/lib/errors';
import { readCdmInputSearchable } from '@/lib/search-document.lib';

import type { CdmDocumentInput } from './cdm-document.schemas';
import type {
  CdmPermissionRefInternal,
  CdmProjectUserApiKeyInternal,
  CdmRoleTemplateInternal,
  CdmUserAssignmentInternal,
  CdmUserProvisionInternal,
} from './cdm-internal.types';
import {
  addPermissionRefDeduped,
  parseCdmPermissionDocumentString,
} from './cdm-permission-document-ref.lib';
import { isSyntheticCdmRoleKey } from './cdm-synthetic.lib';

/**
 * Handler pipeline input: canonical CDM document expanded into the slices
 * entity handlers expect (role templates, assignments, nested API keys, …).
 */
export interface ExpandedCdmSyncPayload {
  version: number;
  id: string | null;
  mode: SyncProjectInput['mode'];
  resources: ResourceCdmInput[];
  permissions: PermissionCdmInput[];
  tags: TagCdmInput[];
  groups: GroupCdmInput[];
  roleTemplates: CdmRoleTemplateInternal[];
  provisionedUsers: CdmUserProvisionInternal[];
  userAssignments: CdmUserAssignmentInternal[];
  projectUserApiKeys: CdmProjectUserApiKeyInternal[];
  warnings: string[];
}

/**
 * Expand the ubiquitous CDM document into handler-owned slices.
 */
export function expandCdmSyncInput(input: CdmDocumentInput): ExpandedCdmSyncPayload {
  const version = input.version;
  const id = input.id ?? null;
  const mode = input.mode;
  const warnings: string[] = [];

  const permissionByKey = new Map<string, PermissionCdmInput>();
  for (const p of input.permissions ?? []) {
    const key = p.key?.trim() ?? '';
    if (key === '') continue;
    permissionByKey.set(key, { ...p, metadata: stripPersistedTraces(p.metadata) });
  }
  const groupByKey = new Map((input.groups ?? []).map((g) => [g.key, g]));

  for (const g of input.groups ?? []) {
    for (const p of g.permissions ?? []) {
      if (!permissionByKey.has(p)) continue;
      const perm = permissionByKey.get(p)!;
      const prev = perm.groups ?? [];
      perm.groups = Array.from(new Set([...prev, g.key]));
    }
  }

  const roleTemplates: CdmRoleTemplateInternal[] = (input.roles ?? []).map((role, roleIndex) => {
    const permissionRefs: CdmRoleTemplateInternal['permissionRefs'] = [];
    // A role's group is created from its `groups[]` entry, so a key with no entry has nothing to
    // create: refused by position, as `users[].groups` is (a key must not be silently dropped).
    for (const [groupIndex, gk] of (role.groups ?? []).entries()) {
      if (typeof gk === 'string' && gk.length > 0 && !groupByKey.has(gk)) {
        throw new ValidationError(
          `roles[${roleIndex}].groups[${groupIndex}]: unknown group key '${gk}'; must appear in the groups section`
        );
      }
    }
    for (const p of role.permissions ?? []) {
      addPermissionRefDeduped(permissionRefs, parseCdmPermissionDocumentString(p, permissionByKey));
    }
    for (const gk of roleGroupKeys(role)) {
      const g = groupByKey.get(gk);
      for (const gp of g?.permissions ?? []) {
        addPermissionRefDeduped(
          permissionRefs,
          parseCdmPermissionDocumentString(gp, permissionByKey)
        );
      }
      for (const [pk, p] of permissionByKey.entries()) {
        const groups = p.groups ?? [];
        if (groups.includes(gk)) {
          addPermissionRefDeduped(
            permissionRefs,
            parseCdmPermissionDocumentString(pk, permissionByKey)
          );
        }
      }
    }
    const documentGroups = roleGroupKeys(role).map((groupKey) => ({
      groupKey,
      permissionRefs: collectDocumentGroupPermissionRefs(groupKey, groupByKey, permissionByKey),
    }));
    return {
      externalKey: role.key,
      name: role.name,
      description: role.description ?? null,
      permissionRefs,
      metadata: stripCdmExportTraces(role.metadata ?? null),
      searchable: readCdmInputSearchable(role.searchable),
      tagKeys: role.tags ?? [],
      primaryRoleTagKey: role.primaryTag ?? null,
      documentGroups,
    };
  });

  const provisionedUsers: CdmUserProvisionInternal[] = [];
  const userAssignments: CdmUserAssignmentInternal[] = [];
  const projectUserApiKeys: CdmProjectUserApiKeyInternal[] = [];

  for (const [documentIndex, u] of (input.users ?? []).entries()) {
    const resolver = u.key;
    const isId = resolver.findBy === CdmFindBy.Id;
    const isEmail = resolver.findBy === CdmFindBy.Email;
    const userKey = !isId ? normalizeUserKey(resolver.value, resolver.findBy) : null;
    const userId = isId ? resolver.value : null;

    if (userKey) {
      provisionedUsers.push({
        externalKey: userKey,
        findBy: isEmail ? 'email' : 'key',
        name: u.name,
        documentIndex,
        grantUserId: !isEmail ? (resolver.grantUserId ?? null) : null,
        metadata: stripCdmExportTraces(u.metadata ?? null),
        searchable: readCdmInputSearchable(u.searchable),
        password: u.password ? { algorithm: u.password.algorithm, hash: u.password.hash } : null,
      });
    }

    const requestedDirectPermissionKeys = (u.permissions ?? []).filter(
      (k): k is string => typeof k === 'string' && k.length > 0
    );
    const directPermissionRefs: CdmUserAssignmentInternal['directPermissionRefs'] = [];
    for (const key of requestedDirectPermissionKeys) {
      addPermissionRefDeduped(
        directPermissionRefs,
        parseCdmPermissionDocumentString(key, permissionByKey)
      );
    }

    const rawRoleKeys = (u.roles ?? []).filter(
      (k): k is string => typeof k === 'string' && k.length > 0
    );
    const strippedSyntheticKeys = rawRoleKeys.filter((k) => isSyntheticCdmRoleKey(k));
    const roleTemplateKeys = rawRoleKeys.filter((k) => !isSyntheticCdmRoleKey(k));
    if (strippedSyntheticKeys.length > 0) {
      const subject = userKey ?? userId ?? 'unknown';
      warnings.push(
        `users[${subject}]: removed legacy synthetic role key(s) ${strippedSyntheticKeys.join(', ')}; use users.permissions for direct grants`
      );
    }

    const directGroupKeys = (u.groups ?? []).filter(
      (k): k is string => typeof k === 'string' && k.length > 0
    );
    const directGroups = directGroupKeys.map((groupKey) => ({
      groupKey,
      permissionRefs: collectDocumentGroupPermissionRefs(groupKey, groupByKey, permissionByKey),
    }));

    userAssignments.push({
      userId,
      userKey,
      roleTemplateKeys,
      directGroupKeys,
      directGroups,
      directPermissionRefs,
      tagKeys: u.tags ?? [],
      primaryUserTagKey: u.primaryTag ?? null,
      metadata: stripCdmExportTraces(u.metadata ?? null),
      searchable: readCdmInputSearchable(u.searchable),
    });

    for (const apiKey of u.apiKeys ?? []) {
      projectUserApiKeys.push({
        externalKey: apiKey.key ?? null,
        userId,
        userKey,
        clientId: apiKey.clientId ?? null,
        clientSecret: apiKey.clientSecret ?? null,
        name: apiKey.name ?? null,
        description: apiKey.description ?? null,
        expiresAt: apiKey.expiresAt ?? null,
        metadata: stripCdmExportTraces(apiKey.metadata ?? null),
      });
    }
  }

  const resources: ResourceCdmInput[] = (input.resources ?? []).map((r) => ({
    ...r,
    slug: r.slug ?? slugify(r.name),
    metadata: stripPersistedTraces(r.metadata),
  }));

  const permissions: PermissionCdmInput[] = Array.from(permissionByKey.values()).map((p) => ({
    ...p,
    // `groups`, `tags` and `primaryTag` stay on the entry (the pivots are written from them);
    // they are not copied into the metadata, where they would go stale once a pivot changes.
    metadata: typeof p.metadata === 'object' && p.metadata != null ? p.metadata : {},
  }));

  const tags: TagCdmInput[] = (input.tags ?? []).map((t) => ({
    ...t,
    metadata: stripCdmExportTraces(t.metadata),
  }));

  return {
    version,
    id,
    mode,
    resources,
    permissions,
    tags,
    groups: (input.groups ?? []).map((g) => ({ ...g, metadata: stripCdmExportTraces(g.metadata) })),
    roleTemplates,
    provisionedUsers,
    userAssignments,
    projectUserApiKeys,
    warnings,
  };
}

/**
 * Resource and permission metadata, without the export traces unless the row is a catalog
 * snapshot: those rows are bound, never written, and their binding reads `grantResourceId` /
 * `grantPermissionId` from here.
 */
function stripPersistedTraces<T>(metadata: T): T {
  return isCdmCatalogSnapshotMetadata(metadata) ? metadata : stripCdmExportTraces(metadata);
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

function normalizeUserKey(value: string, findBy: CdmFindBy | null | undefined): string {
  if (findBy !== CdmFindBy.Email) {
    return value;
  }
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError(`users[${value}]: key.value must be a valid email`);
  }
  return email;
}

function collectDocumentGroupPermissionRefs(
  groupKey: string,
  groupByKey: Map<string, GroupCdmInput>,
  permissionByKey: Map<string, PermissionCdmInput>
): CdmPermissionRefInternal[] {
  const refs: CdmPermissionRefInternal[] = [];
  const g = groupByKey.get(groupKey);
  for (const gp of g?.permissions ?? []) {
    if (typeof gp === 'string' && gp.length > 0) {
      addPermissionRefDeduped(refs, parseCdmPermissionDocumentString(gp, permissionByKey));
    }
  }
  for (const [pk, p] of permissionByKey.entries()) {
    const groups = p.groups ?? [];
    if (groups.includes(groupKey)) {
      addPermissionRefDeduped(refs, parseCdmPermissionDocumentString(pk, permissionByKey));
    }
  }
  return refs;
}

/** The group keys a role names, empty entries dropped. */
function roleGroupKeys(role: RoleCdmInput): string[] {
  return (role.groups ?? []).filter((k): k is string => typeof k === 'string' && k.length > 0);
}
