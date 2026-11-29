/**
 * Shared CDM payloads and export inputs for project sync job tests.
 */
import { CdmFindBy, CdmModeStrategy } from '@grantjs/schema';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';

export const FIXTURE_PROJECT_ID = '00000000-0000-4000-8000-000000000011';
export const FIXTURE_ACCOUNT_ID = '00000000-0000-4000-8000-000000000020';
export const FIXTURE_JOB_ID = '40000000-0000-4000-8000-000000000077';

export const mergeMode: NonNullable<CdmDocumentInput['mode']> = {
  strategy: CdmModeStrategy.Merge,
  onConflict: null,
  confirmDestructive: false,
};

export const replaceMode = (confirmDestructive = true): NonNullable<CdmDocumentInput['mode']> => ({
  strategy: CdmModeStrategy.Replace,
  onConflict: null,
  confirmDestructive,
});

export function minimalCdm(overrides: Partial<CdmDocumentInput> = {}): CdmDocumentInput {
  return {
    version: 1,
    mode: mergeMode,
    roles: [],
    users: [],
    resources: [],
    permissions: [],
    groups: [],
    tags: [],
    ...overrides,
  };
}

/**
 * REST `startProjectSync` Zod schema accepts `id` as optional string only — not `null`.
 * GraphQL allows omitted/null `id`; use the raw `cdm` for GraphQL variables.
 */
export function cdmRestPayload(
  cdm: CdmDocumentInput
): Omit<CdmDocumentInput, 'id'> & { id?: string } {
  const { id, ...rest } = cdm;
  return id != null && id !== '' ? { ...rest, id } : rest;
}

/** Role templates require ≥1 permissionRef after expand (see RoleTemplateHandler.validateInput). */
function cdmRoleResourceBundle(roleKey: string, displayName: string) {
  const resourceKey = `${roleKey}-resource`;
  const permissionKey = `${roleKey}-read`;
  return {
    resources: [
      {
        key: resourceKey,
        slug: resourceKey,
        name: `${displayName} resource`,
        description: null,
        actions: ['read'],
        metadata: null,
      },
    ],
    permissions: [
      {
        key: permissionKey,
        resource: resourceKey,
        action: 'read',
        name: `${displayName}:read`,
        description: null,
        condition: null,
        metadata: null,
      },
    ],
    roles: [
      {
        key: roleKey,
        name: displayName,
        description: null,
        groups: [],
        permissions: [permissionKey],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
  };
}

export function cdmWithRoleTemplate(
  roleKey = 'e2e-viewer',
  overrides: Partial<CdmDocumentInput> = {}
): CdmDocumentInput {
  return minimalCdm({
    ...cdmRoleResourceBundle(roleKey, 'E2E Viewer'),
    ...overrides,
  });
}

export function cdmWithCustomResourceAndPermission(): CdmDocumentInput {
  return minimalCdm({
    resources: [
      {
        key: 'e2e-docs',
        slug: 'e2e-docs',
        name: 'E2E Docs',
        description: null,
        actions: ['read'],
        metadata: null,
      },
    ],
    permissions: [
      {
        key: 'e2e-docs-read',
        resource: 'e2e-docs',
        action: 'read',
        name: 'E2E Docs:read',
        description: null,
        condition: null,
        metadata: null,
      },
    ],
  });
}

export function replaceCdm(options?: {
  confirmDestructive?: boolean;
  roleKey?: string;
}): CdmDocumentInput {
  const confirmDestructive = options?.confirmDestructive ?? true;
  const roleKey = options?.roleKey ?? 'replace-only-role';
  return {
    version: 1,
    id: 'replace-import-1',
    mode: replaceMode(confirmDestructive),
    users: [],
    groups: [],
    tags: [],
    ...cdmRoleResourceBundle(roleKey, 'Replace Only Role'),
  };
}

/** Rich CDM payload for replace-teardown E2E: multi-resource, tag, group, role, direct user groups. */
function richCdmEntityBundle(prefix: string, userId: string) {
  const tagKey = `${prefix}-tag`;
  const groupKey = `${prefix}-group`;
  const roleKey = `${prefix}-role`;
  const resourceKeys = Array.from({ length: 5 }, (_, i) => `${prefix}-res-${i}`);
  const permissionKeys = resourceKeys.map((_, i) => `${prefix}-perm-${i}`);

  const resources = resourceKeys.map((key, i) => ({
    key,
    slug: key,
    name: `Resource ${i}`,
    description: null,
    actions: ['read'],
    tags: i === 0 ? [tagKey] : [],
    primaryTag: i === 0 ? tagKey : null,
    metadata: null,
  }));

  const permissions = resourceKeys.map((resourceKey, i) => ({
    key: permissionKeys[i],
    resource: resourceKey,
    action: 'read',
    name: `${resourceKey}:read`,
    description: null,
    condition: null,
    groups: [],
    tags: [],
    primaryTag: null,
    metadata: null,
  }));

  return {
    tags: [
      {
        key: tagKey,
        name: tagKey,
        color: 'blue',
        metadata: null,
      },
    ],
    resources,
    permissions,
    groups: [
      {
        key: groupKey,
        name: `${prefix} Group`,
        description: null,
        permissions: [permissionKeys[0]!],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    roles: [
      {
        key: roleKey,
        name: `${prefix} Role`,
        description: null,
        groups: [],
        permissions: [permissionKeys[1]!],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    users: [
      {
        key: { value: userId, findBy: CdmFindBy.Id },
        name: 'Rich CDM User',
        roles: [],
        groups: [groupKey],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
    ],
    tagKey,
    roleKey,
  };
}

export function richMergeCdm(prefix: string, userId: string): CdmDocumentInput {
  const bundle = richCdmEntityBundle(prefix, userId);
  return {
    version: 1,
    id: null,
    mode: mergeMode,
    tags: bundle.tags,
    resources: bundle.resources,
    permissions: bundle.permissions,
    groups: bundle.groups,
    roles: bundle.roles,
    users: bundle.users,
  };
}

export function richReplaceCdm(prefix: string, userId: string): CdmDocumentInput {
  const replacePrefix = `${prefix}-repl`;
  const bundle = richCdmEntityBundle(replacePrefix, userId);
  return {
    version: 1,
    id: `${prefix}-replace-import`,
    mode: replaceMode(true),
    tags: bundle.tags,
    resources: bundle.resources,
    permissions: bundle.permissions,
    groups: bundle.groups,
    roles: bundle.roles,
    users: bundle.users,
  };
}

/** Minimal CDM for direct user.groups → group → permission authorization E2E. */
export function cdmDirectGroupAuth(userId: string): CdmDocumentInput {
  return minimalCdm({
    resources: [
      {
        key: 'docs',
        slug: 'docs',
        name: 'Docs',
        description: null,
        actions: ['read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    permissions: [
      {
        key: 'docs-read',
        resource: 'docs',
        action: 'read',
        name: 'Docs:read',
        description: null,
        condition: null,
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    groups: [
      {
        key: 'direct-group',
        name: 'Direct Group',
        description: null,
        permissions: ['docs-read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    users: [
      {
        key: { value: userId, findBy: CdmFindBy.Id },
        name: 'Direct Group User',
        roles: [],
        groups: ['direct-group'],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
    ],
  });
}

export function invalidCdmMissingVersion(): Record<string, unknown> {
  return {
    mode: mergeMode,
    roles: [],
    users: [],
    resources: [],
    permissions: [],
    groups: [],
    tags: [],
  };
}

export function invalidCdmUnsupportedVersion(): CdmDocumentInput {
  return { ...minimalCdm(), version: 2 };
}

export function invalidCdmDuplicateRoleKeys(): CdmDocumentInput {
  return minimalCdm({
    roles: [
      {
        key: 'dup',
        name: 'Role A',
        description: null,
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
      {
        key: 'dup',
        name: 'Role B',
        description: null,
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
  });
}

export function cdmWithUserById(userId: string): CdmDocumentInput {
  return cdmWithRoleTemplate('linked-viewer', {
    users: [
      {
        key: { value: userId, findBy: CdmFindBy.Id },
        name: 'Linked User',
        roles: ['linked-viewer'],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
    ],
  });
}

export interface ExportInputOptions {
  version?: number;
  jobName?: string;
  sections?: string[];
  includeUserApiKeys?: boolean;
  mode?: CdmDocumentInput['mode'];
}

export function exportInput(options: ExportInputOptions = {}): {
  version: number;
  jobName?: string;
  sections?: string[];
  includeUserApiKeys?: boolean;
  mode?: CdmDocumentInput['mode'];
} {
  return {
    version: options.version ?? 1,
    ...(options.jobName !== undefined ? { jobName: options.jobName } : {}),
    ...(options.sections !== undefined ? { sections: options.sections } : {}),
    ...(options.includeUserApiKeys !== undefined
      ? { includeUserApiKeys: options.includeUserApiKeys }
      : {}),
    ...(options.mode !== undefined ? { mode: options.mode } : {}),
  };
}

export function accountProjectScope(accountId: string, projectId: string) {
  return {
    tenant: 'accountProject' as const,
    id: `${accountId}:${projectId}`,
  };
}

export function organizationProjectScope(organizationId: string, projectId: string) {
  return {
    tenant: 'organizationProject' as const,
    id: `${organizationId}:${projectId}`,
  };
}

/** Everything `fullCoverageCdm` needs from the database it runs against. */
export interface FullCoverageCdmOptions {
  /** Unique per run: every name and slug carries it so a test can clean up by `like`. */
  tag: string;
  /** An existing Grant user the document names with `findBy: key` plus `grantUserId`. */
  linkedUserId: string;
  /** An existing Grant user the document names with `findBy: id`. */
  byIdUserId: string;
  /** Address of the email user (use an `example.test` address). */
  emailAddress: string;
}

/** The document keys `fullCoverageCdm` uses, so a test can name an entity without a string literal. */
export const FULL_COVERAGE_KEYS = {
  tags: { alpha: 't-alpha', beta: 't-beta', gamma: 't-gamma' },
  users: {
    ada: 'u-ada',
    grace: 'u-grace',
    bare: 'u-bare',
    linked: 'u-linked',
  },
  roles: { editor: 'r-editor', viewer: 'r-viewer' },
  groups: { support: 'g-support', billing: 'g-billing' },
  apiKeys: { adaOne: 'k-ada-1', adaTwo: 'k-ada-2' },
} as const;

/** BYOK secrets of the API keys in `fullCoverageCdm`, by key. An export never carries them. */
export const FULL_COVERAGE_API_KEY_SECRETS: Readonly<Record<string, string>> = {
  [FULL_COVERAGE_KEYS.apiKeys.adaOne]: 'round-trip-secret-one-0123456789abcdef',
  [FULL_COVERAGE_KEYS.apiKeys.adaTwo]: 'round-trip-secret-two-0123456789abcdef',
};

/**
 * A document that uses every field the importer reads, for the CDM round-trip test
 * (`cdm-round-trip.postgres.integration.test.ts`). Later slices extend it rather than
 * writing a second one.
 *
 * - tags: three, one primary on a resource, a permission, a group, a role and a user each;
 * - resources: custom, with actions, tags and metadata; permissions: with a condition,
 *   tags, a primary tag and metadata;
 * - groups: with permissions, tags, a primary tag, a description and metadata;
 * - roles: two, with groups, permissions, tags, an object `searchable` and metadata;
 * - users: by key with roles + direct groups + direct permissions + tags + API keys with
 *   secrets; a group-only user; a keyed user with no assignment (a bare entry); an e-mail
 *   user; a user matched through `grantUserId`; a user named by an existing Grant id.
 */
export function fullCoverageCdm(options: FullCoverageCdmOptions): CdmDocumentInput {
  const { tag, linkedUserId, byIdUserId, emailAddress } = options;
  const K = FULL_COVERAGE_KEYS;
  const docs = `docs-${tag}`;
  const billing = `billing-${tag}`;
  return {
    version: 1,
    id: `round-trip-${tag}`,
    mode: replaceMode(true),
    tags: [
      { key: K.tags.alpha, name: `Alpha ${tag}`, color: 'blue', metadata: null },
      { key: K.tags.beta, name: `Beta ${tag}`, color: 'green', metadata: null },
      { key: K.tags.gamma, name: `Gamma ${tag}`, color: 'red', metadata: { note: 'g' } },
    ],
    resources: [
      {
        key: 'res-docs',
        slug: docs,
        name: `Docs ${tag}`,
        description: 'Documents',
        actions: ['read', 'write'],
        tags: [K.tags.alpha],
        primaryTag: K.tags.alpha,
        metadata: { owner: 'docs-team' },
      },
      {
        key: 'res-billing',
        slug: billing,
        name: `Billing ${tag}`,
        description: null,
        actions: ['read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    permissions: [
      {
        key: 'perm-docs-read',
        resource: 'res-docs',
        action: 'read',
        name: `Docs:read ${tag}`,
        description: 'Read documents',
        condition: null,
        groups: [],
        tags: [K.tags.beta],
        primaryTag: K.tags.beta,
        metadata: { origin: 'fixture' },
      },
      {
        key: 'perm-docs-write',
        resource: 'res-docs',
        action: 'write',
        name: `Docs:write ${tag}`,
        description: null,
        condition: { StringEquals: { 'metadata.department': 'sales' } },
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
      {
        key: 'perm-billing-read',
        resource: 'res-billing',
        action: 'read',
        name: `Billing:read ${tag}`,
        description: null,
        condition: null,
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    groups: [
      {
        key: K.groups.support,
        name: `Support ${tag}`,
        description: 'Support group',
        permissions: ['perm-docs-read'],
        tags: [K.tags.alpha],
        primaryTag: K.tags.alpha,
        searchable: { team: 'support' },
        metadata: { tier: 1 },
      },
      {
        key: K.groups.billing,
        name: `Billing group ${tag}`,
        description: null,
        permissions: ['perm-billing-read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    roles: [
      {
        key: K.roles.editor,
        name: `Editor ${tag}`,
        description: 'Edits documents',
        groups: [K.groups.support],
        permissions: ['perm-docs-read', 'perm-docs-write'],
        tags: [K.tags.alpha, K.tags.beta],
        primaryTag: K.tags.beta,
        searchable: { level: 'editor' },
        metadata: { origin: 'fixture' },
      },
      {
        key: K.roles.viewer,
        name: `Viewer ${tag}`,
        description: null,
        groups: [],
        permissions: ['perm-docs-read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    users: [
      {
        key: { value: K.users.ada, findBy: CdmFindBy.Key },
        name: `Ada Example ${tag}`,
        roles: [K.roles.editor],
        groups: [K.groups.billing],
        permissions: ['perm-billing-read'],
        tags: [K.tags.gamma],
        primaryTag: K.tags.gamma,
        searchable: { kind: 'person' },
        metadata: { source: 'fixture' },
        apiKeys: [
          {
            key: K.apiKeys.adaOne,
            clientId: null,
            clientSecret: FULL_COVERAGE_API_KEY_SECRETS[K.apiKeys.adaOne],
            name: `Ada key one ${tag}`,
            description: null,
            metadata: null,
          },
          {
            key: K.apiKeys.adaTwo,
            clientId: null,
            clientSecret: FULL_COVERAGE_API_KEY_SECRETS[K.apiKeys.adaTwo],
            name: `Ada key two ${tag}`,
            description: 'second',
            metadata: { purpose: 'ci' },
          },
        ],
      },
      {
        key: { value: K.users.grace, findBy: CdmFindBy.Key },
        name: `Grace Example ${tag}`,
        roles: [],
        groups: [K.groups.support],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
      {
        key: { value: K.users.bare, findBy: CdmFindBy.Key },
        name: `Bare Example ${tag}`,
        roles: [],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
      {
        key: { value: emailAddress, findBy: CdmFindBy.Email },
        name: `Email Example ${tag}`,
        roles: [K.roles.viewer],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
      {
        key: { value: K.users.linked, findBy: CdmFindBy.Key, grantUserId: linkedUserId },
        name: `Linked Example ${tag}`,
        roles: [K.roles.viewer],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
      {
        key: { value: byIdUserId, findBy: CdmFindBy.Id },
        name: `ById Example ${tag}`,
        roles: [K.roles.viewer],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: null,
      },
    ],
  };
}
