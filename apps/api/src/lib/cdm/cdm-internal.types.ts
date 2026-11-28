/**
 * CDM shapes used only inside the API after expanding the public
 * {@link SyncProjectInput} contract. Handlers operate on these rows;
 * they are not exposed on the GraphQL boundary.
 */

export interface CdmPermissionRefInternal {
  resourceSlug?: string | null;
  action?: string | null;
  permissionKey?: string | null;
  permissionId?: string | null;
  condition?: unknown;
}

export interface CdmRoleTemplateInternal {
  externalKey: string;
  name: string;
  description: string | null;
  permissionRefs: CdmPermissionRefInternal[];
  metadata: Record<string, unknown> | null | undefined;
  tagKeys?: string[];
  primaryRoleTagKey?: string | null;
  groupTagKeys?: string[];
  primaryGroupTagKey?: string | null;
  /**
   * Grant group linked via `role_groups` (export-only). Drives `groups[]` and
   * `roles[].groups` in {@link assembleExportedSyncProjectInput}.
   */
  linkedGrantGroup?: {
    grantGroupId: string;
    groupKey: string;
    groupName: string;
    groupDescription: string | null;
    permissionKeys: readonly string[];
    tagKeys: readonly string[];
    primaryGroupTagKey?: string | null;
    searchable?: Record<string, unknown> | null;
  };
  /**
   * Import-only: first `groups[].name` / description from the CDM document for
   * a role's linked group key(s), so {@link CdmEntityBuilder.createRoleWithGroup}
   * can create the paired Grant group with a human label instead of `CDM: {roleKey}`.
   */
  linkedGroupImportName?: string | null;
  linkedGroupImportDescription?: string | null;
  /** Import-only: CDM `roles[].groups` keys mapped to the paired Grant group. */
  linkedDocumentGroupKeys?: string[];
  searchable?: Record<string, unknown> | null;
  /** Searchable tokens for the paired Grant group (from document `groups[]`). */
  groupSearchable?: Record<string, unknown> | null;
}

export interface CdmUserAssignmentInternal {
  userId?: string | null;
  userKey?: string | null;
  /**
   * Export-only: the Grant user behind this assignment, whether it is exported by key or by id.
   * The assembler uses it to tell that a provisioned user is already exported with its roles.
   */
  exportUserId?: string;
  /** Export-only: this project's name for the person (`display_name`, else the global name). */
  name?: string | null;
  roleTemplateKeys?: string[];
  /** CDM document `users[].groups` keys → native `user_groups` on import. */
  directGroupKeys?: string[];
  /** Resolved permission refs per direct group key (computed during expand). */
  directGroups?: Array<{
    groupKey: string;
    permissionRefs: CdmPermissionRefInternal[];
  }>;
  directPermissionRefs?: CdmPermissionRefInternal[];
  metadata?: Record<string, unknown> | null;
  searchable?: Record<string, unknown> | null;
  tagKeys?: string[];
  primaryUserTagKey?: string | null;
  /**
   * Export-only: document groups referenced via `directGroupKeys` that are
   * not already emitted through a role's `linkedGrantGroup`.
   */
  exportDocumentGroups?: NonNullable<CdmRoleTemplateInternal['linkedGrantGroup']>[];
}

export interface CdmProjectUserApiKeyInternal {
  externalKey?: string | null;
  userId?: string | null;
  userKey?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
  /** Import-only: bcrypt hash prepared before the import TX. Never exported. */
  clientSecretHash?: string | null;
  name?: string | null;
  description?: string | null;
  expiresAt?: string | Date | null;
  metadata?: Record<string, unknown> | null;
}

export interface CdmUserProvisionInternal {
  externalKey: string;
  /** Export-only: the Grant user, so the assembler can drop one already exported as an assignment. */
  userId?: string;
  findBy: 'key' | 'email';
  name: string;
  metadata?: Record<string, unknown> | null;
  searchable?: Record<string, unknown> | null;
  /** Position of this user in the document's `users[]`, so an apply-time error can name it. */
  documentIndex?: number;
  /**
   * `findBy: 'key'` only: an existing Grant user this key is. Used when no user of the project
   * carries the key yet (see `decideGrantUserMatch`); never exported.
   */
  grantUserId?: string | null;
  /**
   * Import-only, `findBy: 'email'` only: a bcrypt hash for the importing project's password
   * credential (ADR 0011 § 4). A credential: it goes to the credential store and nowhere
   * else, so it is never copied into `metadata`, `searchable`, a log line or an error message.
   */
  password?: { algorithm: 'bcrypt'; hash: string } | null;
}
