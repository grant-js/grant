import type { CdmExportSection } from '@grantjs/schema';

import type { CdmDocumentInput } from './cdm-document.schemas';

/** The sections of an assembled export, which this module narrows. */
export type AssembledCdmExport = Pick<
  CdmDocumentInput,
  'roles' | 'users' | 'groups' | 'resources' | 'permissions' | 'tags'
>;

/**
 * The export handlers whose slices an export of `sections` needs: the sections themselves and
 * everything their entries can reference, so every reference can be resolved from the document
 * (see {@link restrictCdmExportToSections}). Users are read only when the users section is asked
 * for: nothing references a user.
 */
export type CdmExportHandlerKey =
  'tags' | 'resources' | 'permissions' | 'roleTemplates' | 'provisionedUsers' | 'userAssignments';

const HANDLERS_BY_SECTION: Record<CdmExportSection, readonly CdmExportHandlerKey[]> = {
  tags: ['tags'],
  resources: ['resources', 'tags'],
  permissions: ['permissions', 'resources', 'tags'],
  roles: ['roleTemplates', 'permissions', 'resources', 'tags'],
  groups: ['roleTemplates', 'permissions', 'resources', 'tags'],
  users: [
    'provisionedUsers',
    'userAssignments',
    'roleTemplates',
    'permissions',
    'resources',
    'tags',
  ],
};

/** The handlers to run for `sections`, as a set. */
export function exportHandlersForSections(
  sections: ReadonlySet<CdmExportSection>
): Set<CdmExportHandlerKey> {
  const out = new Set<CdmExportHandlerKey>();
  for (const s of sections) {
    for (const h of HANDLERS_BY_SECTION[s] ?? []) out.add(h);
  }
  return out;
}

/**
 * Narrows a complete export to the sections asked for, keeping the entries those sections
 * reference, so a partial export is self-contained: it imports into an empty project with no
 * reference left dangling.
 *
 * The roots are the entries of the selected sections (the groups section also keeps the roles:
 * groups are exported through the roles that link them, as they always were). From them the
 * closure follows the references an import must resolve:
 *
 * - role: `groups`, `permissions`, `tags`
 * - group: `permissions`, `tags`
 * - user: `roles`, `groups`, `permissions`, `tags`
 * - permission: `resource`, `tags`
 * - resource: `tags`
 *
 * A permission reference that is not a `permissions[].key` is a portable `resourceSlug:action`
 * reference (with its condition) and is left as it is. A permission's `groups` list is the one
 * reference not followed: it only repeats what each group's own `permissions` says, so it is
 * cut down to the groups kept rather than pulling in every group of a permission.
 */
export function restrictCdmExportToSections(
  doc: AssembledCdmExport,
  sections: ReadonlySet<CdmExportSection>
): AssembledCdmExport {
  const roles = doc.roles ?? [];
  const users = doc.users ?? [];
  const groups = doc.groups ?? [];
  const resources = doc.resources ?? [];
  const permissions = doc.permissions ?? [];
  const tags = doc.tags ?? [];

  const keptRoles = new Set<string>();
  const keptGroups = new Set<string>();
  const keptResources = new Set<string>();
  const keptPermissions = new Set<string>();
  const keptTags = new Set<string>();

  const roleByKey = new Map(roles.map((r) => [r.key, r]));
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  const resourceByKey = new Map(resources.map((r) => [r.key, r]));
  const permissionByKey = new Map(permissions.flatMap((p) => (p.key ? [[p.key, p] as const] : [])));

  const queue: Array<() => void> = [];
  const keepTags = (keys: readonly (string | null)[] | null | undefined) => {
    for (const k of keys ?? []) if (k) keptTags.add(k);
  };
  const keepPermissionRefs = (refs: readonly string[] | null | undefined) => {
    for (const ref of refs ?? []) keepPermission(ref);
  };
  const keepRole = (key: string) => {
    const role = roleByKey.get(key);
    if (!role || keptRoles.has(key)) return;
    keptRoles.add(key);
    queue.push(() => {
      for (const g of role.groups ?? []) keepGroup(g);
      keepPermissionRefs(role.permissions);
      keepTags([...(role.tags ?? []), role.primaryTag ?? null]);
    });
  };
  const keepGroup = (key: string) => {
    const group = groupByKey.get(key);
    if (!group || keptGroups.has(key)) return;
    keptGroups.add(key);
    queue.push(() => {
      keepPermissionRefs(group.permissions);
      keepTags([...(group.tags ?? []), group.primaryTag ?? null]);
    });
  };
  const keepPermission = (key: string) => {
    const permission = permissionByKey.get(key);
    if (!permission || keptPermissions.has(key)) return;
    keptPermissions.add(key);
    queue.push(() => {
      keepResource(permission.resource);
      keepTags([...(permission.tags ?? []), permission.primaryTag ?? null]);
    });
  };
  const keepResource = (key: string) => {
    const resource = resourceByKey.get(key);
    if (!resource || keptResources.has(key)) return;
    keptResources.add(key);
    queue.push(() => keepTags([...(resource.tags ?? []), resource.primaryTag ?? null]));
  };

  if (sections.has('roles') || sections.has('groups')) for (const r of roles) keepRole(r.key);
  if (sections.has('groups')) for (const g of groups) keepGroup(g.key);
  if (sections.has('resources')) for (const r of resources) keepResource(r.key);
  if (sections.has('permissions')) for (const p of permissions) if (p.key) keepPermission(p.key);
  if (sections.has('tags')) for (const t of tags) keptTags.add(t.key);
  if (sections.has('users')) {
    for (const u of users) {
      for (const r of u.roles ?? []) keepRole(r);
      for (const g of u.groups ?? []) keepGroup(g);
      keepPermissionRefs(u.permissions);
      keepTags([...(u.tags ?? []), u.primaryTag ?? null]);
    }
  }
  for (let next = queue.shift(); next; next = queue.shift()) next();

  return {
    roles: roles.filter((r) => keptRoles.has(r.key)),
    users: sections.has('users') ? users : [],
    groups: groups.filter((g) => keptGroups.has(g.key)),
    resources: resources.filter((r) => keptResources.has(r.key)),
    permissions: permissions
      .filter((p) => p.key != null && keptPermissions.has(p.key))
      .map((p) => ({ ...p, groups: (p.groups ?? []).filter(isKept(keptGroups)) })),
    tags: tags.filter((t) => keptTags.has(t.key)),
  };
}

function isKept(kept: ReadonlySet<string>) {
  return (key: string) => kept.has(key);
}
