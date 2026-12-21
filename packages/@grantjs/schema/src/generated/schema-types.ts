export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  Date: { input: Date; output: Date };
  JSON: { input: Record<string, unknown>; output: Record<string, unknown> };
};

export type AcceptInvitationInput = {
  token: Scalars['String']['input'];
  userData?: InputMaybe<UserRegistrationData>;
};

export type AcceptInvitationResult = {
  __typename?: 'AcceptInvitationResult';
  accounts: Array<Account>;
  invitation?: Maybe<OrganizationInvitation>;
  isNewUser?: Maybe<Scalars['Boolean']['output']>;
  requiresRegistration: Scalars['Boolean']['output'];
  user?: Maybe<User>;
};

export type Account = Auditable & {
  __typename?: 'Account';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  owner: User;
  ownerId: Scalars['ID']['output'];
  projects?: Maybe<Array<Project>>;
  tags?: Maybe<Array<Tag>>;
  type: AccountType;
  updatedAt: Scalars['Date']['output'];
};

export type AccountExportData = {
  __typename?: 'AccountExportData';
  createdAt: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  type: AccountType;
  updatedAt: Scalars['Date']['output'];
};

export type AccountPage = PaginatedResults & {
  __typename?: 'AccountPage';
  accounts: Array<Account>;
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
};

export type AccountProject = Auditable & {
  __typename?: 'AccountProject';
  account?: Maybe<Account>;
  accountId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type AccountProjectApiKey = Auditable & {
  __typename?: 'AccountProjectApiKey';
  account?: Maybe<Account>;
  accountId: Scalars['ID']['output'];
  accountRoleId: Scalars['ID']['output'];
  apiKey?: Maybe<ApiKey>;
  apiKeyId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  role?: Maybe<Role>;
  updatedAt: Scalars['Date']['output'];
};

export type AccountProjectTag = Auditable & {
  __typename?: 'AccountProjectTag';
  account?: Maybe<Account>;
  accountId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type AccountRole = Auditable & {
  __typename?: 'AccountRole';
  account?: Maybe<Account>;
  accountId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type AccountSortInput = {
  field: AccountSortableField;
  order: SortOrder;
};

export enum AccountSortableField {
  CreatedAt = 'createdAt',
  Type = 'type',
  UpdatedAt = 'updatedAt',
}

export type AccountTag = Auditable & {
  __typename?: 'AccountTag';
  account?: Maybe<Account>;
  accountId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export enum AccountType {
  Organization = 'organization',
  Personal = 'personal',
}

export type AddAccountProjectApiKeyInput = {
  accountId: Scalars['ID']['input'];
  accountRoleId: Scalars['ID']['input'];
  apiKeyId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddAccountProjectInput = {
  accountId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddAccountProjectTagInput = {
  accountId: Scalars['ID']['input'];
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddAccountRoleInput = {
  accountId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type AddAccountTagInput = {
  accountId: Scalars['ID']['input'];
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  tagId: Scalars['ID']['input'];
};

export type AddGroupPermissionInput = {
  groupId: Scalars['ID']['input'];
  permissionId: Scalars['ID']['input'];
};

export type AddGroupTagInput = {
  groupId: Scalars['ID']['input'];
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  tagId: Scalars['ID']['input'];
};

export type AddOrganizationGroupInput = {
  groupId: Scalars['ID']['input'];
  organizationId: Scalars['ID']['input'];
};

export type AddOrganizationPermissionInput = {
  organizationId: Scalars['ID']['input'];
  permissionId: Scalars['ID']['input'];
};

export type AddOrganizationProjectApiKeyInput = {
  apiKeyId: Scalars['ID']['input'];
  organizationId: Scalars['ID']['input'];
  organizationRoleId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddOrganizationProjectInput = {
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddOrganizationProjectTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddOrganizationRoleInput = {
  organizationId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type AddOrganizationTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  organizationId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddOrganizationUserInput = {
  organizationId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddPermissionTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  permissionId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddProjectAppTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  projectAppId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddProjectGroupInput = {
  groupId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddProjectPermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type AddProjectResourceInput = {
  projectId: Scalars['ID']['input'];
  resourceId: Scalars['ID']['input'];
};

export type AddProjectRoleInput = {
  projectId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type AddProjectRolePermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type AddProjectTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddProjectUserApiKeyInput = {
  apiKeyId: Scalars['ID']['input'];
  /** Optional pivot metadata (e.g. CDM `cdmImport` / `cdmSource`); omit for normal API creates. */
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddProjectUserGroupInput = {
  groupId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddProjectUserInput = {
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddProjectUserPermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddResourceTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  resourceId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddRoleGroupInput = {
  groupId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type AddRoleTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  roleId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type AddUserGroupInput = {
  groupId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddUserRoleInput = {
  roleId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type AddUserTagInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  tagId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type ApiKey = Auditable & {
  __typename?: 'ApiKey';
  clientId: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  createdBy: Scalars['ID']['output'];
  createdByUser?: Maybe<User>;
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  expiresAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isRevoked: Scalars['Boolean']['output'];
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  name?: Maybe<Scalars['String']['output']>;
  /** Permissions this API key carries instead of a role (project-level keys only). Null for user-scoped keys and for role keys. */
  permissions?: Maybe<Array<Permission>>;
  revokedAt?: Maybe<Scalars['Date']['output']>;
  revokedBy?: Maybe<Scalars['ID']['output']>;
  revokedByUser?: Maybe<User>;
  /** Standard role bound to this API key (project-level keys only). Null for user-scoped keys and for keys that carry permissions. */
  role?: Maybe<Role>;
  updatedAt: Scalars['Date']['output'];
};

export type ApiKeyAttachableGrants = {
  __typename?: 'ApiKeyAttachableGrants';
  permissions: Array<ApiKeyAttachablePermission>;
  roles: Array<Role>;
};

export type ApiKeyAttachablePermission = {
  __typename?: 'ApiKeyAttachablePermission';
  /** True for a permission meant for credentials only (such as ProjectUser:ExportCredentials): it can be given to a key by a holder of its gate permission, without holding it. */
  machineOnly: Scalars['Boolean']['output'];
  permission: Permission;
};

export type ApiKeyPage = PaginatedResults & {
  __typename?: 'ApiKeyPage';
  apiKeys: Array<ApiKey>;
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
};

export enum ApiKeySearchableField {
  ClientId = 'clientId',
  Description = 'description',
  Name = 'name',
}

export type ApiKeySortInput = {
  field: ApiKeySortableField;
  order: SortOrder;
};

export enum ApiKeySortableField {
  CreatedAt = 'createdAt',
  ExpiresAt = 'expiresAt',
  LastUsedAt = 'lastUsedAt',
  Name = 'name',
}

export type AssignRolePermissionInput = {
  permissionId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
  scope: Scope;
};

export type AssignUserPermissionInput = {
  permissionId: Scalars['ID']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type Auditable = {
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

/** Public flags the unauthenticated UI uses to hide or show platform registration. */
export type AuthSignupPolicy = {
  __typename?: 'AuthSignupPolicy';
  /** True when no human user exists yet (first-operator bootstrap). */
  bootstrapOpen: Scalars['Boolean']['output'];
  /** True when AUTH_PUBLIC_SIGNUP_ENABLED is on (open SaaS). */
  publicSignupEnabled: Scalars['Boolean']['output'];
};

export type AuthenticationMethodExportData = {
  __typename?: 'AuthenticationMethodExportData';
  createdAt: Scalars['Date']['output'];
  isPrimary: Scalars['Boolean']['output'];
  isVerified: Scalars['Boolean']['output'];
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  provider: Scalars['String']['output'];
  providerId: Scalars['String']['output'];
};

export enum AuthorizationReason {
  InvalidAuthenticationState = 'INVALID_AUTHENTICATION_STATE',
  InvalidScope = 'INVALID_SCOPE',
  NotAuthenticated = 'NOT_AUTHENTICATED',
  NoMatchingPermissionFound = 'NO_MATCHING_PERMISSION_FOUND',
  PermissionFoundConditionNotMet = 'PERMISSION_FOUND_CONDITION_NOT_MET',
  PermissionGrantedConditionMet = 'PERMISSION_GRANTED_CONDITION_MET',
  PermissionGrantedNoCondition = 'PERMISSION_GRANTED_NO_CONDITION',
  ScopeNotGranted = 'SCOPE_NOT_GRANTED',
}

export type AuthorizationResult = {
  __typename?: 'AuthorizationResult';
  authorized: Scalars['Boolean']['output'];
  evaluatedContext?: Maybe<Scalars['JSON']['output']>;
  matchedCondition?: Maybe<Scalars['JSON']['output']>;
  matchedPermission?: Maybe<Permission>;
  reason?: Maybe<AuthorizationReason>;
};

export enum CdmFindBy {
  Email = 'email',
  Id = 'id',
  Key = 'key',
  Name = 'name',
  Slug = 'slug',
}

export enum CdmIfMissing {
  CreateNew = 'createNew',
  Fail = 'fail',
  Skip = 'skip',
}

export type CdmKeyResolverInput = {
  /**
   * `id` references an existing Grant user id. `email` resolves or creates a
   * global email authentication method, passwordless on the platform; a `password`
   * becomes a credential of the importing project only. Other values are treated as CDM-local external keys for project
   * import/export.
   */
  findBy?: InputMaybe<CdmFindBy>;
  /**
   * Only with `findBy: key`: an existing, live Grant user this key is, reused instead of creating one and marked
   * with the key for this project. Refused for a missing, deleted or already-imported-under-another-key user.
   */
  grantUserId?: InputMaybe<Scalars['ID']['input']>;
  ifMissing?: InputMaybe<CdmIfMissing>;
  /**
   * Identifier value. For `findBy: email`, Grant normalizes this to lowercase
   * and resolves it against the global email authentication method catalog.
   * Imported email authentication methods start unverified until a later inbox
   * proof flow, such as project OAuth email magic link, verifies them.
   */
  value: Scalars['String']['input'];
};

export type CdmModeInput = {
  confirmDestructive?: InputMaybe<Scalars['Boolean']['input']>;
  onConflict?: InputMaybe<CdmOnConflict>;
  strategy: CdmModeStrategy;
};

export enum CdmModeStrategy {
  Merge = 'merge',
  Replace = 'replace',
}

/**
 * What a merge does with a role, group, tag, custom resource or custom permission whose key
 * already names a row of the project. `update` (the default) rewrites the row in place, `skip`
 * leaves it as it is, `fail` refuses the import. A replace import ignores it: it rebuilds
 * every row the document names.
 */
export enum CdmOnConflict {
  Fail = 'fail',
  Skip = 'skip',
  Update = 'update',
}

/**
 * Password hash algorithms a CDM import can carry. Only `bcrypt` is accepted; the
 * enum leaves room for further algorithms without changing the input shape.
 */
export enum CdmPasswordAlgorithm {
  Bcrypt = 'bcrypt',
}

/**
 * A password hash the importer already holds, to be stored as the importing project's
 * password credential (ADR 0011). Never the plaintext password.
 */
export type CdmPasswordInput = {
  algorithm: CdmPasswordAlgorithm;
  /**
   * A bcrypt hash in the modular-crypt form `$2a$`, `$2b$` or `$2y$`, a two-digit
   * cost and 53 salt-and-hash characters (60 in all), such as the output of Go's
   * `bcrypt.GenerateFromPassword`. The cost must be within the range the deployment
   * accepts (4 to 15). It is written only to the credential store: it is not kept in
   * metadata, searchable tokens, audit values, events or the stored job payload once
   * the job finishes, and an invalid hash is refused without being echoed.
   */
  hash: Scalars['String']['input'];
};

export type ChangeMyPasswordInput = {
  confirmPassword: Scalars['String']['input'];
  /** Required when a password already exists; omit when setting the first password. */
  currentPassword?: InputMaybe<Scalars['String']['input']>;
  newPassword: Scalars['String']['input'];
};

export type ChangeMyPasswordResult = {
  __typename?: 'ChangeMyPasswordResult';
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type ClearProjectAppPictureInput = {
  projectAppId: Scalars['ID']['input'];
  scope: Scope;
};

export type ClearProjectOAuthConnectionInput = {
  provider: ProjectOAuthConnectionProvider;
  scope: Scope;
};

export type ClearProjectPictureInput = {
  projectId: Scalars['ID']['input'];
  scope: Scope;
};

export type ConfirmMyProjectMembershipPictureUploadInput = {
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
};

/**
 * `filename` is repeated from the request step rather than carried in a token: the
 * storage path is re-derived server-side from the caller's identity both times, so
 * nothing the client sends can point the confirmation at another user's object.
 */
export type ConfirmMyUserPictureUploadInput = {
  filename: Scalars['String']['input'];
};

/**
 * `filename` is repeated from the request step rather than carried in a token: the
 * storage path is re-derived server-side from the organization id both times.
 */
export type ConfirmOrganizationPictureUploadInput = {
  filename: Scalars['String']['input'];
  organizationId: Scalars['ID']['input'];
  scope: Scope;
};

/**
 * `filename` is repeated from the request step rather than carried in a token: the
 * storage path is re-derived server-side from the project-app id both times.
 */
export type ConfirmProjectAppPictureUploadInput = {
  filename: Scalars['String']['input'];
  projectAppId: Scalars['ID']['input'];
  scope: Scope;
};

/**
 * `filename` is repeated from the request step rather than carried in a token: the
 * storage path is re-derived server-side from the project id both times.
 */
export type ConfirmProjectPictureUploadInput = {
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
  scope: Scope;
};

export type ConfirmUserPictureUploadInput = {
  filename: Scalars['String']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type CreateAccountInput = {
  ownerId: Scalars['String']['input'];
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['input'];
  providerId: Scalars['String']['input'];
  type: AccountType;
};

export type CreateAccountResult = {
  __typename?: 'CreateAccountResult';
  accessToken: Scalars['String']['output'];
  account: Account;
  email?: Maybe<Scalars['String']['output']>;
  refreshToken: Scalars['String']['output'];
  requiresEmailVerification?: Maybe<Scalars['Boolean']['output']>;
  verificationExpiry?: Maybe<Scalars['Date']['output']>;
};

export type CreateApiKeyInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  expiresAt?: InputMaybe<Scalars['Date']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  /** For a project key: the permissions the key carries instead of a role. Give exactly one of `roleId` or `permissionIds`. Each must be covered by what you can do in this scope, except machine-only permissions, which a holder of their gate permission may attach. Not allowed for other scopes. */
  permissionIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  /** For a project key (scope.tenant is accountProject or organizationProject): the standard role the key carries. Give exactly one of `roleId` or `permissionIds`. An account project key with neither carries the creator's account role. The role's permissions must be covered by what you can do in this scope. */
  roleId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
};

export type CreateApiKeyResult = {
  __typename?: 'CreateApiKeyResult';
  clientId: Scalars['String']['output'];
  clientSecret: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  description?: Maybe<Scalars['String']['output']>;
  expiresAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
};

export type CreateGroupInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  permissionIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateMySecondaryAccountResult = {
  __typename?: 'CreateMySecondaryAccountResult';
  account: Account;
  accounts: Array<Account>;
};

export type CreateMyUserAuthenticationMethodInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  isVerified?: InputMaybe<Scalars['Boolean']['input']>;
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['input'];
  providerId: Scalars['String']['input'];
};

export type CreateOrganizationInput = {
  name: Scalars['String']['input'];
  scope: Scope;
};

export type CreateOrganizationInvitationInput = {
  email: Scalars['String']['input'];
  emailVerificationProofTokenHash?: InputMaybe<Scalars['String']['input']>;
  expiresAt: Scalars['Date']['input'];
  invitedAt?: InputMaybe<Scalars['Date']['input']>;
  invitedBy: Scalars['ID']['input'];
  organizationId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
  status?: InputMaybe<OrganizationInvitationStatus>;
  token: Scalars['String']['input'];
};

export type CreatePermissionInput = {
  action: Scalars['String']['input'];
  condition?: InputMaybe<Scalars['JSON']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  resourceId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateProjectAppInput = {
  /** Allow new users to sign up when authenticating via this app. Default true. */
  allowSignUp?: InputMaybe<Scalars['Boolean']['input']>;
  /** Auth providers enabled for this app: `email` (magic link), `github`, `google` and `password` (email and password, checked against the project's own credential). Empty/null = every provider except `password`, which is opt-in and is on only when named here. */
  enabledProviders?: InputMaybe<Array<Scalars['String']['input']>>;
  name?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  /** Allowed redirect URIs for OAuth callback. At least one required. */
  redirectUris: Array<Scalars['String']['input']>;
  scope: Scope;
  /** Optional OAuth scopes the app may request. */
  scopes?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Role to assign to users who sign up via this app. Required when allowSignUp is true; must be a role in the project. */
  signUpRoleId?: InputMaybe<Scalars['ID']['input']>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateProjectAppResult = {
  __typename?: 'CreateProjectAppResult';
  /** Whether new users can sign up when authenticating via this app. */
  allowSignUp?: Maybe<Scalars['Boolean']['output']>;
  clientId: Scalars['String']['output'];
  /** Shown only once at creation. Null for public clients. */
  clientSecret?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Date']['output'];
  /** Auth providers enabled for this app: `email` (magic link), `github`, `google` and `password` (email and password, checked against the project's own credential). Empty/null = every provider except `password`, which is opt-in and is on only when named here. */
  enabledProviders?: Maybe<Array<Scalars['String']['output']>>;
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
  redirectUris: Array<Scalars['String']['output']>;
  /** Role assigned to users who sign up via this app. */
  signUpRoleId?: Maybe<Scalars['ID']['output']>;
};

export type CreateProjectInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  name: Scalars['String']['input'];
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateResourceInput = {
  actions?: InputMaybe<Array<Scalars['String']['input']>>;
  createPermissions?: InputMaybe<Scalars['Boolean']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  slug: Scalars['String']['input'];
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateRoleInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  groupIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  permissionIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateTagInput = {
  color: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  scope: Scope;
};

export type CreateUserAuthenticationMethodInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  isVerified?: InputMaybe<Scalars['Boolean']['input']>;
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['input'];
  providerId: Scalars['String']['input'];
  userId: Scalars['String']['input'];
};

export type CreateUserInput = {
  /**
   * Optional. Project-scope create only. Stores an unverified Email authentication method.
   * A provider can only be linked to one user account (no sharing), and a user can only have one method per provider (no duplicates).
   */
  email?: InputMaybe<Scalars['String']['input']>;
  groupIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  /**
   * Optional. Project-scope create only. Sets the new member's project password, as written, in the
   * same transaction as the create: if the password cannot be stored, the user is not created.
   * Must meet the password policy. Never returned, logged or echoed in an error. Requires
   * `ProjectUser:SetPassword` in addition to `User:Create`.
   */
  password?: InputMaybe<Scalars['String']['input']>;
  permissionIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  pictureUrl?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  roleIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type CreateUserSessionInput = {
  expiresAt: Scalars['Date']['input'];
  ipAddress?: InputMaybe<Scalars['String']['input']>;
  lastUsedAt: Scalars['Date']['input'];
  token: Scalars['String']['input'];
  userAgent?: InputMaybe<Scalars['String']['input']>;
  userAuthenticationMethodId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type CreateWebhookSubscriptionMutationInput = {
  active?: InputMaybe<Scalars['Boolean']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  /** Domain event type filters (must be known catalog types). */
  eventTypes: Array<Scalars['String']['input']>;
  scope: Scope;
  url: Scalars['String']['input'];
};

/**
 * A password credential the user holds, per scope. Existence, scope, source and dates only:
 * the hash is never exported.
 */
export type CredentialExportData = {
  __typename?: 'CredentialExportData';
  createdAt: Scalars['Date']['output'];
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  /** Set for a project credential */
  projectId?: Maybe<Scalars['ID']['output']>;
  /** platform (the Grant console) or project (that project's apps) */
  scope: Scalars['String']['output'];
  source: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
};

/**
 * A kind of credential that can be exported. Extensible: a later kind is added here,
 * not as a second export.
 */
export enum CredentialKind {
  /**
   * The API keys of the project user, with the plaintext secret of each key the project keeps an
   * exportable copy of (a project that opted in to exportable API-key secrets).
   */
  ApiKeySecret = 'API_KEY_SECRET',
  /** The project password credential (bcrypt hash). */
  Password = 'PASSWORD',
}

export type DeleteApiKeyInput = {
  hardDelete?: InputMaybe<Scalars['Boolean']['input']>;
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type DeleteMyAccountsInput = {
  hardDelete?: InputMaybe<Scalars['Boolean']['input']>;
};

export type DeleteUserAuthenticationMethodInput = {
  id: Scalars['ID']['input'];
};

export type DeleteUserSessionInput = {
  id: Scalars['ID']['input'];
};

export type DeleteWebhookSubscriptionInput = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type EmailVerificationProofInput = {
  emailProofToken: Scalars['String']['input'];
  token: Scalars['String']['input'];
  type: EmailVerificationProofType;
};

export enum EmailVerificationProofType {
  OrganizationInvitation = 'ORGANIZATION_INVITATION',
}

export type ExchangeApiKeyInput = {
  clientId: Scalars['String']['input'];
  clientSecret: Scalars['String']['input'];
  scope: Scope;
};

export type ExchangeApiKeyResult = {
  __typename?: 'ExchangeApiKeyResult';
  accessToken: Scalars['String']['output'];
  expiresIn: Scalars['Int']['output'];
};

export type ExportProjectUserCredentialsInput = {
  /** Credential kinds to export. Defaults to `[PASSWORD]`. */
  kinds?: InputMaybe<Array<CredentialKind>>;
  /** Project scope the members belong to. */
  scope: Scope;
  /** Project members to export. Every id must be a member of the project, otherwise the whole call fails with not found (no partial export). */
  userIds: Array<Scalars['ID']['input']>;
};

/** One API key of a project user in an export. `secret` is a credential: handle it like one. */
export type ExportedApiKeySecret = {
  __typename?: 'ExportedApiKeySecret';
  apiKeyId: Scalars['ID']['output'];
  /** The key's public client id. */
  clientId: Scalars['String']['output'];
  /**
   * Lowercase hex SHA-256 of the secret string as issued, to compare with `sha256(secret)` of the
   * value a receiver holds. `null` for a key created before the fingerprint existed and not rotated
   * since.
   */
  fingerprint?: Maybe<Scalars['String']['output']>;
  /**
   * The plaintext secret: 88 characters, standard base64 of 64 random bytes. `null` for a key the
   * project holds no copy of (created before the project opted in, created by a CDM import, or
   * rotated by a CDM replace): Grant cannot recover it.
   */
  secret?: Maybe<Scalars['String']['output']>;
};

/** A stored password hash in CDM shape. Secret-equivalent: handle like a credential. */
export type ExportedPasswordCredential = {
  __typename?: 'ExportedPasswordCredential';
  /** Hash algorithm, for example `bcrypt`. */
  algorithm: Scalars['String']['output'];
  /** The stored hash string. */
  hash: Scalars['String']['output'];
};

export type ExportedProjectUserCredential = {
  __typename?: 'ExportedProjectUserCredential';
  /**
   * The member's live (not revoked, not deleted) project-user API keys, oldest first. `null` when the
   * `API_KEY_SECRET` kind was not requested; `[]` for a member with no key.
   */
  apiKeySecrets?: Maybe<Array<ExportedApiKeySecret>>;
  /** `null` when the member has no project password credential, and when the `PASSWORD` kind was not requested. */
  password?: Maybe<ExportedPasswordCredential>;
  userId: Scalars['ID']['output'];
};

export type GenerateMyMfaRecoveryCodesInput = {
  factorId?: InputMaybe<Scalars['ID']['input']>;
};

export type GetUserAuthenticationMethodsInput = {
  provider?: InputMaybe<UserAuthenticationMethodProvider>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type GetUserSessionsInput = {
  audience?: InputMaybe<Scalars['String']['input']>;
  expiresAtMin?: InputMaybe<Scalars['Date']['input']>;
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  ipAddress?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  requestedFields?: InputMaybe<Array<Scalars['String']['input']>>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<UserSessionSortInput>;
  userAgent?: InputMaybe<Scalars['String']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type Group = Auditable & {
  __typename?: 'Group';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  permissionCount: Scalars['Int']['output'];
  permissions?: Maybe<Array<Permission>>;
  primaryTag?: Maybe<Tag>;
  /**
   * Roles of the request's scope that include the group. With `search`, only those the roles
   * list's search matches; a searched count requires `Role:Query`, like the `roles` field.
   */
  roleCount: Scalars['Int']['output'];
  /**
   * Roles of the request's scope that include the group, sorted by name unless `sort` says
   * otherwise. `page`, `limit`, `search` and `sort` work as in the roles list (by default the
   * lists' page size). Requires `Role:Query`, the roles list's own permission; without it the
   * field is an authorization error.
   */
  roles?: Maybe<Array<Role>>;
  tagCount: Scalars['Int']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  /**
   * Users the group is assigned to directly in the request's scope, not through a role. With
   * `search`, only those the users list's search matches; a searched count requires
   * `User:Query`, like the `users` field.
   */
  userCount: Scalars['Int']['output'];
  /**
   * Users the group is assigned to directly in the request's scope, not through a role, sorted
   * by name unless `sort` says otherwise. `page`, `limit`, `search` and `sort` work as in the
   * users list (by default the lists' page size). Requires `User:Query`, the users list's own
   * permission; without it the field is an authorization error.
   */
  users?: Maybe<Array<User>>;
};

export type GroupRoleCountArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type GroupRolesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<RoleSortInput>;
};

export type GroupUserCountArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type GroupUsersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<UserSortInput>;
};

export type GroupCdmInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  permissions?: InputMaybe<Array<Scalars['String']['input']>>;
  primaryTag?: InputMaybe<Scalars['String']['input']>;
  /**
   * Denormalized search tokens for list views (email, legacy ids, etc.).
   * Also persisted under metadata.cdmSource.searchable on import.
   */
  searchable?: InputMaybe<Scalars['JSON']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type GroupPage = PaginatedResults & {
  __typename?: 'GroupPage';
  groups: Array<Group>;
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
};

export type GroupPermission = Auditable & {
  __typename?: 'GroupPermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type GroupPermissionGroupArgs = {
  scope: Scope;
};

export type GroupPermissionPermissionArgs = {
  scope: Scope;
};

export enum GroupSearchableField {
  Description = 'description',
  Name = 'name',
  SearchDocument = 'searchDocument',
}

export type GroupSortInput = {
  field: GroupSortableField;
  order: SortOrder;
};

export enum GroupSortableField {
  Name = 'name',
}

export type GroupTag = Auditable & {
  __typename?: 'GroupTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type GroupTagGroupArgs = {
  scope: Scope;
};

export type GroupTagTagArgs = {
  scope: Scope;
};

export type InviteMemberInput = {
  email: Scalars['String']['input'];
  roleId: Scalars['ID']['input'];
  scope: Scope;
};

export type IsAuthorizedContextInput = {
  resource?: InputMaybe<Scalars['JSON']['input']>;
};

/**
 * Check whether the authenticated principal may perform an action on a resource.
 *
 * Unions Role → Group → Permission, User → Group → Permission, Role → Permission,
 * and User → Permission before matching the requested resource and action.
 * Conditional permissions are evaluated against role/group/user execution context.
 */
export type IsAuthorizedInput = {
  context: IsAuthorizedContextInput;
  permission: IsAuthorizedPermissionInput;
};

export type IsAuthorizedPermissionInput = {
  action: Scalars['String']['input'];
  resource: Scalars['String']['input'];
};

export type LinkProjectUserIdentityInput = {
  /** The address held by the existing identity. That identity must belong to the project's organization and must not already be a member of the project. */
  email: Scalars['String']['input'];
  /** OrganizationProject scope only. */
  scope: Scope;
  /** The project member to replace: an identity with no way to sign in (no authentication method, platform password, MFA factor or session). */
  userId: Scalars['ID']['input'];
};

export type LoginInput = {
  emailVerificationProof?: InputMaybe<EmailVerificationProofInput>;
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['input'];
  providerId: Scalars['String']['input'];
};

export type LoginResponse = {
  __typename?: 'LoginResponse';
  accessToken: Scalars['String']['output'];
  accounts: Array<Account>;
  email?: Maybe<Scalars['String']['output']>;
  mfaVerified?: Maybe<Scalars['Boolean']['output']>;
  refreshToken: Scalars['String']['output'];
  requiresEmailVerification?: Maybe<Scalars['Boolean']['output']>;
  /** When true, the client should complete MFA before expecting full API access (see AUTH_MIN_AAL_AT_LOGIN). */
  requiresMfaStepUp?: Maybe<Scalars['Boolean']['output']>;
  verificationExpiry?: Maybe<Scalars['Date']['output']>;
};

export type LogoutMyUserResponse = {
  __typename?: 'LogoutMyUserResponse';
  message: Scalars['String']['output'];
};

export type MarkAllNotificationsReadResult = {
  __typename?: 'MarkAllNotificationsReadResult';
  updated: Scalars['Int']['output'];
};

export type MeResponse = {
  __typename?: 'MeResponse';
  accounts: Array<Account>;
  email?: Maybe<Scalars['String']['output']>;
  /**
   * Whether the user belongs to at least one organization. A user with no accounts and no
   * organization membership has no workspace on this installation.
   */
  hasOrganizationMembership: Scalars['Boolean']['output'];
  mfaVerified?: Maybe<Scalars['Boolean']['output']>;
  requiresEmailVerification?: Maybe<Scalars['Boolean']['output']>;
  verificationExpiry?: Maybe<Scalars['Date']['output']>;
};

export enum MemberType {
  Invitation = 'invitation',
  Member = 'member',
}

export type MfaDevice = {
  __typename?: 'MfaDevice';
  createdAt: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  isPrimary: Scalars['Boolean']['output'];
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  name: Scalars['String']['output'];
};

export type MfaEnrollment = {
  __typename?: 'MfaEnrollment';
  factorId: Scalars['ID']['output'];
  otpAuthUrl: Scalars['String']['output'];
  secret: Scalars['String']['output'];
};

export type MfaRecoveryCodeStatus = {
  __typename?: 'MfaRecoveryCodeStatus';
  activeCount: Scalars['Int']['output'];
  lastGeneratedAt?: Maybe<Scalars['Date']['output']>;
};

export type MfaSetupResponse = {
  __typename?: 'MfaSetupResponse';
  factorId: Scalars['ID']['output'];
  otpAuthUrl: Scalars['String']['output'];
  secret: Scalars['String']['output'];
};

export type MfaVerifyResponse = {
  __typename?: 'MfaVerifyResponse';
  accessToken: Scalars['String']['output'];
  mfaVerified: Scalars['Boolean']['output'];
  refreshToken: Scalars['String']['output'];
};

export type MfaVerifyResult = {
  __typename?: 'MfaVerifyResult';
  success: Scalars['Boolean']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  _empty?: Maybe<Scalars['String']['output']>;
  acceptInvitation: AcceptInvitationResult;
  assignRolePermission: RolePermission;
  assignUserPermission: UserPermission;
  /**
   * Cancel a pending or running project CDM sync job. Cancellation is
   * immediate when the job is still PENDING; if the job is already RUNNING, the
   * cancellation is recorded and the worker stops at the next checkpoint
   * (best-effort).
   */
  cancelProjectSync: ProjectSyncJob;
  changeMyPassword: ChangeMyPasswordResult;
  /** Clear the project-app logo. Does not delete the stored object. */
  clearProjectAppPicture: ProjectApp;
  /**
   * Remove the project's GitHub or Google OAuth connection.
   * Ciphertext is wiped; the secret is never returned.
   * Requires Project Update on the scoped project.
   */
  clearProjectOAuthConnection: Scalars['Boolean']['output'];
  /** Clear the project logo. Does not delete the stored object. */
  clearProjectPicture: Project;
  /**
   * Record a direct upload of a project-membership picture that has completed.
   * Re-checks membership and reads the object back from storage before anything is
   * written to the membership.
   */
  confirmMyProjectMembershipPictureUpload: UploadUserPictureResult;
  /**
   * Record a direct upload that has completed. Reads the object back from storage
   * to confirm it exists and is within the size policy — what the client claimed
   * when it asked for the URL is not evidence — then points the user's picture at
   * it.
   */
  confirmMyUserPictureUpload: UploadUserPictureResult;
  /**
   * Record a direct organization-logo upload that has completed. Reads the object
   * back from storage to confirm it exists and is within the size policy, then
   * stores the object key on the organization (`picture_path`).
   */
  confirmOrganizationPictureUpload: UploadOrganizationPictureResult;
  /**
   * Record a direct project-app-logo upload that has completed. Reads the object
   * back from storage to confirm it exists and is within the size policy, then
   * stores the object key on the app (`picture_path`).
   */
  confirmProjectAppPictureUpload: UploadProjectAppPictureResult;
  /**
   * Record a direct project-logo upload that has completed. Reads the object
   * back from storage to confirm it exists and is within the size policy, then
   * stores the object key on the project (`picture_path`).
   */
  confirmProjectPictureUpload: UploadProjectPictureResult;
  /**
   * Record a completed direct upload of another user's picture. Re-runs the scope
   * and permission checks, then reads the object back from storage before writing
   * the picture to the user or to their project membership, as scope dictates.
   */
  confirmUserPictureUpload: UploadUserPictureResult;
  createApiKey: CreateApiKeyResult;
  createGroup: Group;
  createMyMfaEnrollment: MfaEnrollment;
  createMySecondaryAccount: CreateMySecondaryAccountResult;
  createMyUserAuthenticationMethod: UserAuthenticationMethod;
  createOrganization: Organization;
  createPermission: Permission;
  createProject: Project;
  /** Create an OAuth app for a project. Allows project users to sign in with providers (e.g. GitHub) and receive tokens scoped to the project. */
  createProjectApp: CreateProjectAppResult;
  createResource: Resource;
  createRole: Role;
  createTag: Tag;
  createUser: User;
  /** Create a project webhook subscription. The signing secret is returned once. */
  createWebhookSubscription: WebhookSubscriptionWithSecret;
  deleteApiKey: ApiKey;
  deleteGroup: Group;
  deleteMyAccounts: User;
  deleteMyUserAuthenticationMethod: UserAuthenticationMethod;
  deleteOrganization: Organization;
  deletePermission: Permission;
  deleteProject: Project;
  deleteProjectApp: ProjectApp;
  deleteResource: Resource;
  deleteRole: Role;
  deleteTag: Tag;
  deleteUser: User;
  /** Soft-delete a webhook subscription. */
  deleteWebhookSubscription: Scalars['Boolean']['output'];
  exchangeApiKey: ExchangeApiKeyResult;
  generateMyMfaRecoveryCodes: Array<Scalars['String']['output']>;
  inviteMember: OrganizationInvitation;
  /**
   * Link a project member to the existing identity that holds an email address: that identity takes over the member's membership of this project (roles, groups, permissions, API keys and the project password), and the member is retired.
   * Only this project changes. No removal or deletion event is published; `project.user_identity_linked` carries ids only, never the address.
   */
  linkProjectUserIdentity: User;
  login: LoginResponse;
  logoutMyUser: LogoutMyUserResponse;
  markAllMyNotificationsRead: MarkAllNotificationsReadResult;
  markMyNotificationRead: Scalars['Boolean']['output'];
  refreshSession: RefreshSessionResponse;
  register: CreateAccountResult;
  removeMyMfaDevice: MfaVerifyResult;
  removeOrganizationMember: OrganizationMember;
  renewInvitation: OrganizationInvitation;
  /** Re-queue a delivery attempt for another POST. */
  replayWebhookDelivery: WebhookDeliveryAttempt;
  /**
   * Ask for a URL to upload the signed-in user's picture for one project
   * membership, directly to storage.
   *
   * Membership is checked before a URL exists, not only when the upload is
   * recorded: a URL is a write capability, so issuing one for a project you do not
   * belong to is the thing to prevent, not to detect afterwards.
   */
  requestMyProjectMembershipPictureUploadUrl: UploadUrl;
  /**
   * Ask for a URL to upload the signed-in user's picture directly to storage,
   * without the bytes passing through this API.
   *
   * Validates content type, extension and size **before** issuing the URL, and
   * binds the URL to a path derived from the caller's own identity. Call
   * `confirmMyUserPictureUpload` once the PUT succeeds; until then nothing is
   * recorded against the user.
   */
  requestMyUserPictureUploadUrl: UploadUrl;
  /**
   * Ask for a URL to upload an organization logo directly to storage, without the
   * bytes passing through this API.
   *
   * Validates content type, extension and size **before** issuing the URL, and
   * binds the URL to a path derived from the organization id. Call
   * `confirmOrganizationPictureUpload` once the PUT succeeds; until then nothing
   * is recorded against the organization.
   */
  requestOrganizationPictureUploadUrl: UploadUrl;
  requestPasswordReset: RequestPasswordResetResponse;
  /**
   * Ask for a URL to upload a project-app logo directly to storage, without the
   * bytes passing through this API.
   *
   * Validates content type, extension and size **before** issuing the URL, and
   * binds the URL to a path derived from the project-app id. Call
   * `confirmProjectAppPictureUpload` once the PUT succeeds; until then nothing
   * is recorded against the app.
   */
  requestProjectAppPictureUploadUrl: UploadUrl;
  /**
   * Ask for a URL to upload a project logo directly to storage, without the
   * bytes passing through this API.
   *
   * Validates content type, extension and size **before** issuing the URL, and
   * binds the URL to a path derived from the project id. Call
   * `confirmProjectPictureUpload` once the PUT succeeds; until then nothing
   * is recorded against the project.
   */
  requestProjectPictureUploadUrl: UploadUrl;
  /**
   * Ask for a URL to upload a CDM import document directly to storage, so it can be
   * imported without passing through this API's request body (and its size limit).
   *
   * Requires Project sync job update permission in the given project scope, like
   * `startProjectSync`. The server derives the storage key from the project and a
   * server-minted `uploadId`; the client never supplies a path. The URL commits to exactly
   * `input.contentLength` bytes of `application/json`, up to `CDM_UPLOAD_MAX_BYTES`.
   *
   * PUT the file, then call `startProjectSync` with `input.source.uploadId`. An upload
   * that is never started is expired by the storage lifecycle rule.
   */
  requestProjectSyncUploadUrl: ProjectSyncUploadUrl;
  /**
   * Ask for a URL to upload another user's picture directly to storage.
   *
   * Unlike the `me` variants, the storage path here is derived from the **target**
   * user rather than the caller, so the permission check is the only thing standing
   * between a caller and another user's picture. It therefore runs before a URL is
   * issued — the same scope and self-managed-identity rules `uploadUserPicture`
   * applies — and again when the upload is confirmed.
   */
  requestUserPictureUploadUrl: UploadUrl;
  resendInvitationEmail: OrganizationInvitation;
  resendVerification: ResendVerificationResponse;
  resetPassword: ResetPasswordResponse;
  revokeApiKey: ApiKey;
  revokeInvitation: OrganizationInvitation;
  revokeMyUserSession: RevokeMyUserSessionResult;
  revokeRolePermission: RolePermission;
  revokeUserPermission: UserPermission;
  /**
   * Rotate an API key secret in place. Returns the new plaintext secret once.
   * Keeps the same key id and clientId; rejects revoked keys.
   */
  rotateApiKey: CreateApiKeyResult;
  /**
   * Rotate the signing key for the given scope: create a new active key and mark the previous one as rotated.
   * Allowed scopes: accountProject, organizationProject only.
   * Returns the new signing key (public info).
   */
  rotateSigningKey: SigningKey;
  /** Rotate the signing secret. The new secret is returned once. */
  rotateWebhookSubscriptionSecret: WebhookSubscriptionWithSecret;
  /** Replace the permissions a project API key carries. Applied to a role key it converts the key to permissions; the conversion is one way. The key keeps its id, clientId and secret, and the change applies to its next request. Refuses a revoked key. */
  setApiKeyPermissions: ApiKey;
  setMyNotificationPreference: NotificationPreference;
  setMyPrimaryAuthenticationMethod: UserAuthenticationMethod;
  setMyPrimaryMfaDevice: MfaDevice;
  /**
   * Opt a project in or out of keeping an exportable, encrypted copy of a project user's API-key
   * secret. Project scopes only. Requires `Project:SetExportableApiKeySecrets`, held by the Owner and
   * Admin roles and not by Dev. Enabling fails with a configuration error while
   * `API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY` is not set; disabling never needs it. Each change is
   * audited on the project with the old and new value; the same value is a no-op. Nothing is
   * back-filled: keys that exist before the opt-in keep only their hash.
   */
  setProjectExportableApiKeySecrets: Project;
  /**
   * Set or replace a project member's Email authentication method as unverified.
   * `project.user_email_changed` carries ids only, never the address.
   */
  setProjectUserEmail: User;
  /**
   * Set or replace a project member's password. Project scopes only: the operator supplies the
   * password, and the password policy is enforced server-side. Writes the project credential with
   * source `admin-set` (a later CDM import never overwrites it) and revokes the user's project-app grants.
   * The password is never returned, logged or carried by any event; `project.user_password_set`
   * carries ids and the credential source only.
   */
  setProjectUserPassword: User;
  setupMfa: MfaSetupResponse;
  /**
   * Enqueue an asynchronous CDM **export** job for the given project. The worker
   * snapshots current permission state into a replay-ready `SyncProjectInput` and
   * stores it on the job row (`snapshot`); poll `projectSyncJob` for status.
   *
   * Requires Project:update in the given project scope (same as starting import jobs).
   *
   * Pass optional `input.jobName` for idempotency with the same rules as import `input.id`.
   */
  startProjectExport: ProjectSyncJob;
  /**
   * Enqueue an asynchronous project CDM import job for the given project.
   * Applies a canonical data model document: roles, groups, resources, permissions,
   * tags, project pivots, and user assignments scoped to the project.
   * Requires Project:update in the given project scope.
   *
   * Returns immediately with a job descriptor in the PENDING status; the actual
   * import runs in the background. Poll `projectSyncJob` for status.
   * Pass optional `input.id` as a stable **job name** for idempotency: if an active job
   * already exists for the same `(project, operation=IMPORT, jobName)`, that job is
   * returned instead of creating a new one.
   */
  startProjectSync: ProjectSyncJob;
  /**
   * Transfers ownership of an organization. Only the current owner (a signed-in user, not an API key)
   * can call it, and requires `Organization:TransferOwnership`. The new owner must be an active member
   * with a verified email. Emits `organization.ownership_transferred`.
   */
  transferOrganizationOwnership: OrganizationOwnershipTransfer;
  updateGroup: Group;
  /** Update the authenticated user's project membership profile (display name / picture). */
  updateMyProjectMembership: MyProjectMembership;
  updateMyUser: User;
  updateOrganization: Organization;
  updateOrganizationMember: OrganizationMember;
  updatePermission: Permission;
  updateProject: Project;
  /** Update an existing project app (name, redirect URIs, scopes). */
  updateProjectApp: ProjectApp;
  updateResource: Resource;
  updateRole: Role;
  updateTag: Tag;
  updateUser: User;
  /** Update a webhook subscription URL, event filters, description, or active flag. */
  updateWebhookSubscription: WebhookSubscription;
  uploadMyProjectMembershipPicture: UploadUserPictureResult;
  uploadMyUserPicture: UploadUserPictureResult;
  /** Upload an organization logo and persist its public URL. */
  uploadOrganizationPicture: UploadOrganizationPictureResult;
  /** Upload a project-app logo and persist its public URL. */
  uploadProjectAppPicture: UploadProjectAppPictureResult;
  /** Upload a project logo and persist its public URL. */
  uploadProjectPicture: UploadProjectPictureResult;
  uploadUserPicture: UploadUserPictureResult;
  /**
   * Create or replace the project's GitHub or Google OAuth connection.
   * The client secret is write-only and is never returned.
   * Requires Project Update on the scoped project.
   */
  upsertProjectOAuthConnection: ProjectOAuthConnection;
  verifyEmail: VerifyEmailResponse;
  verifyMfa: MfaVerifyResponse;
  verifyMfaRecoveryCode: MfaVerifyResponse;
  verifyMyMfaEnrollment: MfaVerifyResult;
};

export type MutationAcceptInvitationArgs = {
  input: AcceptInvitationInput;
};

export type MutationAssignRolePermissionArgs = {
  input: AssignRolePermissionInput;
};

export type MutationAssignUserPermissionArgs = {
  input: AssignUserPermissionInput;
};

export type MutationCancelProjectSyncArgs = {
  id: Scalars['ID']['input'];
  jobId: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationChangeMyPasswordArgs = {
  input: ChangeMyPasswordInput;
};

export type MutationClearProjectAppPictureArgs = {
  input: ClearProjectAppPictureInput;
};

export type MutationClearProjectOAuthConnectionArgs = {
  input: ClearProjectOAuthConnectionInput;
};

export type MutationClearProjectPictureArgs = {
  input: ClearProjectPictureInput;
};

export type MutationConfirmMyProjectMembershipPictureUploadArgs = {
  input: ConfirmMyProjectMembershipPictureUploadInput;
};

export type MutationConfirmMyUserPictureUploadArgs = {
  input: ConfirmMyUserPictureUploadInput;
};

export type MutationConfirmOrganizationPictureUploadArgs = {
  input: ConfirmOrganizationPictureUploadInput;
};

export type MutationConfirmProjectAppPictureUploadArgs = {
  input: ConfirmProjectAppPictureUploadInput;
};

export type MutationConfirmProjectPictureUploadArgs = {
  input: ConfirmProjectPictureUploadInput;
};

export type MutationConfirmUserPictureUploadArgs = {
  input: ConfirmUserPictureUploadInput;
};

export type MutationCreateApiKeyArgs = {
  input: CreateApiKeyInput;
};

export type MutationCreateGroupArgs = {
  input: CreateGroupInput;
};

export type MutationCreateMyUserAuthenticationMethodArgs = {
  input: CreateMyUserAuthenticationMethodInput;
};

export type MutationCreateOrganizationArgs = {
  input: CreateOrganizationInput;
};

export type MutationCreatePermissionArgs = {
  input: CreatePermissionInput;
};

export type MutationCreateProjectArgs = {
  input: CreateProjectInput;
};

export type MutationCreateProjectAppArgs = {
  input: CreateProjectAppInput;
};

export type MutationCreateResourceArgs = {
  input: CreateResourceInput;
};

export type MutationCreateRoleArgs = {
  input: CreateRoleInput;
};

export type MutationCreateTagArgs = {
  input: CreateTagInput;
};

export type MutationCreateUserArgs = {
  input: CreateUserInput;
};

export type MutationCreateWebhookSubscriptionArgs = {
  input: CreateWebhookSubscriptionMutationInput;
};

export type MutationDeleteApiKeyArgs = {
  input: DeleteApiKeyInput;
};

export type MutationDeleteGroupArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteMyAccountsArgs = {
  input: DeleteMyAccountsInput;
};

export type MutationDeleteMyUserAuthenticationMethodArgs = {
  id: Scalars['ID']['input'];
};

export type MutationDeleteOrganizationArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeletePermissionArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteProjectArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteProjectAppArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteResourceArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteRoleArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteTagArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteUserArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationDeleteWebhookSubscriptionArgs = {
  input: DeleteWebhookSubscriptionInput;
};

export type MutationExchangeApiKeyArgs = {
  input: ExchangeApiKeyInput;
};

export type MutationGenerateMyMfaRecoveryCodesArgs = {
  input?: InputMaybe<GenerateMyMfaRecoveryCodesInput>;
};

export type MutationInviteMemberArgs = {
  input: InviteMemberInput;
};

export type MutationLinkProjectUserIdentityArgs = {
  input: LinkProjectUserIdentityInput;
};

export type MutationLoginArgs = {
  input: LoginInput;
};

export type MutationMarkMyNotificationReadArgs = {
  id: Scalars['ID']['input'];
};

export type MutationRegisterArgs = {
  input: RegisterInput;
};

export type MutationRemoveMyMfaDeviceArgs = {
  input: RemoveMyMfaDeviceInput;
};

export type MutationRemoveOrganizationMemberArgs = {
  input: RemoveOrganizationMemberInput;
  userId: Scalars['ID']['input'];
};

export type MutationRenewInvitationArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationReplayWebhookDeliveryArgs = {
  input: ReplayWebhookDeliveryInput;
};

export type MutationRequestMyProjectMembershipPictureUploadUrlArgs = {
  input: RequestMyProjectMembershipPictureUploadUrlInput;
};

export type MutationRequestMyUserPictureUploadUrlArgs = {
  input: RequestMyUserPictureUploadUrlInput;
};

export type MutationRequestOrganizationPictureUploadUrlArgs = {
  input: RequestOrganizationPictureUploadUrlInput;
};

export type MutationRequestPasswordResetArgs = {
  input: RequestPasswordResetInput;
};

export type MutationRequestProjectAppPictureUploadUrlArgs = {
  input: RequestProjectAppPictureUploadUrlInput;
};

export type MutationRequestProjectPictureUploadUrlArgs = {
  input: RequestProjectPictureUploadUrlInput;
};

export type MutationRequestProjectSyncUploadUrlArgs = {
  id: Scalars['ID']['input'];
  input: RequestProjectSyncUploadUrlInput;
  scope: Scope;
};

export type MutationRequestUserPictureUploadUrlArgs = {
  input: RequestUserPictureUploadUrlInput;
};

export type MutationResendInvitationEmailArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationResendVerificationArgs = {
  input: ResendVerificationInput;
};

export type MutationResetPasswordArgs = {
  input: ResetPasswordInput;
};

export type MutationRevokeApiKeyArgs = {
  input: RevokeApiKeyInput;
};

export type MutationRevokeInvitationArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type MutationRevokeMyUserSessionArgs = {
  id: Scalars['ID']['input'];
};

export type MutationRevokeRolePermissionArgs = {
  input: RevokeRolePermissionInput;
};

export type MutationRevokeUserPermissionArgs = {
  input: RevokeUserPermissionInput;
};

export type MutationRotateApiKeyArgs = {
  input: RotateApiKeyInput;
};

export type MutationRotateSigningKeyArgs = {
  scope: Scope;
};

export type MutationRotateWebhookSubscriptionSecretArgs = {
  input: RotateWebhookSubscriptionSecretInput;
};

export type MutationSetApiKeyPermissionsArgs = {
  input: SetApiKeyPermissionsInput;
};

export type MutationSetMyNotificationPreferenceArgs = {
  input: SetMyNotificationPreferenceInput;
};

export type MutationSetMyPrimaryAuthenticationMethodArgs = {
  id: Scalars['ID']['input'];
};

export type MutationSetMyPrimaryMfaDeviceArgs = {
  input: SetMyPrimaryMfaDeviceInput;
};

export type MutationSetProjectExportableApiKeySecretsArgs = {
  input: SetProjectExportableApiKeySecretsInput;
};

export type MutationSetProjectUserEmailArgs = {
  input: SetProjectUserEmailInput;
};

export type MutationSetProjectUserPasswordArgs = {
  input: SetProjectUserPasswordInput;
};

export type MutationStartProjectExportArgs = {
  id: Scalars['ID']['input'];
  input: StartProjectExportInput;
  scope: Scope;
};

export type MutationStartProjectSyncArgs = {
  id: Scalars['ID']['input'];
  input: SyncProjectInput;
  scope: Scope;
};

export type MutationTransferOrganizationOwnershipArgs = {
  input: TransferOrganizationOwnershipInput;
};

export type MutationUpdateGroupArgs = {
  id: Scalars['ID']['input'];
  input: UpdateGroupInput;
};

export type MutationUpdateMyProjectMembershipArgs = {
  input: UpdateMyProjectMembershipInput;
};

export type MutationUpdateMyUserArgs = {
  input: UpdateMyUserInput;
};

export type MutationUpdateOrganizationArgs = {
  id: Scalars['ID']['input'];
  input: UpdateOrganizationInput;
};

export type MutationUpdateOrganizationMemberArgs = {
  input: UpdateOrganizationMemberInput;
  userId: Scalars['ID']['input'];
};

export type MutationUpdatePermissionArgs = {
  id: Scalars['ID']['input'];
  input: UpdatePermissionInput;
};

export type MutationUpdateProjectArgs = {
  id: Scalars['ID']['input'];
  input: UpdateProjectInput;
};

export type MutationUpdateProjectAppArgs = {
  id: Scalars['ID']['input'];
  input: UpdateProjectAppInput;
};

export type MutationUpdateResourceArgs = {
  id: Scalars['ID']['input'];
  input: UpdateResourceInput;
};

export type MutationUpdateRoleArgs = {
  id: Scalars['ID']['input'];
  input: UpdateRoleInput;
};

export type MutationUpdateTagArgs = {
  id: Scalars['ID']['input'];
  input: UpdateTagInput;
};

export type MutationUpdateUserArgs = {
  id: Scalars['ID']['input'];
  input: UpdateUserInput;
};

export type MutationUpdateWebhookSubscriptionArgs = {
  id: Scalars['ID']['input'];
  input: UpdateWebhookSubscriptionMutationInput;
};

export type MutationUploadMyProjectMembershipPictureArgs = {
  input: UploadMyProjectMembershipPictureInput;
};

export type MutationUploadMyUserPictureArgs = {
  input: UploadMyUserPictureInput;
};

export type MutationUploadOrganizationPictureArgs = {
  input: UploadOrganizationPictureInput;
};

export type MutationUploadProjectAppPictureArgs = {
  input: UploadProjectAppPictureInput;
};

export type MutationUploadProjectPictureArgs = {
  input: UploadProjectPictureInput;
};

export type MutationUploadUserPictureArgs = {
  input: UploadUserPictureInput;
};

export type MutationUpsertProjectOAuthConnectionArgs = {
  input: UpsertProjectOAuthConnectionInput;
};

export type MutationVerifyEmailArgs = {
  input: VerifyEmailInput;
};

export type MutationVerifyMfaArgs = {
  input: VerifyMfaInput;
};

export type MutationVerifyMfaRecoveryCodeArgs = {
  input: VerifyMfaRecoveryCodeInput;
};

export type MutationVerifyMyMfaEnrollmentArgs = {
  input: VerifyMyMfaEnrollmentInput;
};

export type MyNotificationsInput = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  unreadOnly?: InputMaybe<Scalars['Boolean']['input']>;
};

export type MyProjectMembership = {
  __typename?: 'MyProjectMembership';
  accountId?: Maybe<Scalars['ID']['output']>;
  displayName?: Maybe<Scalars['String']['output']>;
  joinedAt: Scalars['Date']['output'];
  metadata: Scalars['JSON']['output'];
  organizationId?: Maybe<Scalars['ID']['output']>;
  organizationName?: Maybe<Scalars['String']['output']>;
  pictureUrl?: Maybe<Scalars['String']['output']>;
  projectId: Scalars['ID']['output'];
  projectName: Scalars['String']['output'];
  role?: Maybe<Scalars['String']['output']>;
};

export type MyUserSessionsInput = {
  audience?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type Notification = {
  __typename?: 'Notification';
  body?: Maybe<Scalars['String']['output']>;
  category: Scalars['String']['output'];
  channel: NotificationChannel;
  createdAt: Scalars['Date']['output'];
  eventId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  readAt?: Maybe<Scalars['Date']['output']>;
  refEntity?: Maybe<Scalars['String']['output']>;
  refId?: Maybe<Scalars['ID']['output']>;
  scope?: Maybe<NotificationEventScope>;
  seenAt?: Maybe<Scalars['Date']['output']>;
  status: NotificationStatus;
  title: Scalars['String']['output'];
  type: Scalars['String']['output'];
};

export enum NotificationChannel {
  Email = 'email',
  InApp = 'in_app',
}

export type NotificationEventScope = {
  __typename?: 'NotificationEventScope';
  id: Scalars['ID']['output'];
  tenant: Scalars['String']['output'];
};

export type NotificationPage = {
  __typename?: 'NotificationPage';
  hasNextPage: Scalars['Boolean']['output'];
  notifications: Array<Notification>;
  totalCount: Scalars['Int']['output'];
  unreadCount: Scalars['Int']['output'];
};

export type NotificationPreference = {
  __typename?: 'NotificationPreference';
  category: Scalars['String']['output'];
  channel: NotificationChannel;
  enabled: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  scopeId: Scalars['String']['output'];
  scopeTenant: Scalars['String']['output'];
  source: NotificationPreferenceSource;
};

export enum NotificationPreferenceSource {
  OrgEnforced = 'org_enforced',
  User = 'user',
}

export enum NotificationStatus {
  Dead = 'dead',
  Delivered = 'delivered',
  Failed = 'failed',
  Pending = 'pending',
}

export type Organization = Auditable & {
  __typename?: 'Organization';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  groups?: Maybe<Array<Group>>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  permissions?: Maybe<Array<Permission>>;
  pictureUrl?: Maybe<Scalars['String']['output']>;
  projects?: Maybe<Array<Project>>;
  requireMfaForSensitiveActions: Scalars['Boolean']['output'];
  roles?: Maybe<Array<Role>>;
  slug: Scalars['String']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  users?: Maybe<Array<User>>;
};

export type OrganizationGroup = Auditable & {
  __typename?: 'OrganizationGroup';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationInvitation = Auditable & {
  __typename?: 'OrganizationInvitation';
  acceptedAt?: Maybe<Scalars['Date']['output']>;
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  email: Scalars['String']['output'];
  expiresAt: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  invitedAt: Scalars['Date']['output'];
  invitedBy: Scalars['ID']['output'];
  inviter: User;
  organization: Organization;
  organizationId: Scalars['ID']['output'];
  role: Role;
  roleId: Scalars['ID']['output'];
  status: OrganizationInvitationStatus;
  token: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationInvitationPage = {
  __typename?: 'OrganizationInvitationPage';
  hasNextPage: Scalars['Boolean']['output'];
  invitations: Array<OrganizationInvitation>;
  totalCount: Scalars['Int']['output'];
};

export enum OrganizationInvitationSearchableField {
  Email = 'email',
}

export type OrganizationInvitationSortInput = {
  field: OrganizationInvitationSortableField;
  order: SortOrder;
};

export enum OrganizationInvitationSortableField {
  CreatedAt = 'createdAt',
  Email = 'email',
  ExpiresAt = 'expiresAt',
  Status = 'status',
}

export enum OrganizationInvitationStatus {
  Accepted = 'accepted',
  Expired = 'expired',
  Pending = 'pending',
  Revoked = 'revoked',
}

export type OrganizationMember = {
  __typename?: 'OrganizationMember';
  createdAt: Scalars['Date']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  invitation?: Maybe<OrganizationInvitation>;
  name: Scalars['String']['output'];
  role: Role;
  status?: Maybe<OrganizationInvitationStatus>;
  type: MemberType;
  user?: Maybe<User>;
};

export type OrganizationMemberPage = {
  __typename?: 'OrganizationMemberPage';
  hasNextPage: Scalars['Boolean']['output'];
  members: Array<OrganizationMember>;
  totalCount: Scalars['Int']['output'];
};

export type OrganizationMemberSortInput = {
  field: OrganizationMemberSortableField;
  order: SortOrder;
};

export enum OrganizationMemberSortableField {
  CreatedAt = 'createdAt',
  Email = 'email',
  Name = 'name',
  Role = 'role',
}

export type OrganizationMembershipExportData = {
  __typename?: 'OrganizationMembershipExportData';
  joinedAt: Scalars['Date']['output'];
  organizationId: Scalars['ID']['output'];
  organizationName: Scalars['String']['output'];
  role: Scalars['String']['output'];
};

/** Result of an ownership transfer: the organization and the members' state after the change. */
export type OrganizationOwnershipTransfer = {
  __typename?: 'OrganizationOwnershipTransfer';
  newOwner: OrganizationMember;
  organization: Organization;
  /** The previous owner's membership after the transfer; null when they left the organization. */
  previousOwner?: Maybe<OrganizationMember>;
};

export type OrganizationPage = PaginatedResults & {
  __typename?: 'OrganizationPage';
  hasNextPage: Scalars['Boolean']['output'];
  organizations: Array<Organization>;
  totalCount: Scalars['Int']['output'];
};

export type OrganizationPermission = Auditable & {
  __typename?: 'OrganizationPermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationProject = Auditable & {
  __typename?: 'OrganizationProject';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationProjectApiKey = Auditable & {
  __typename?: 'OrganizationProjectApiKey';
  apiKey?: Maybe<ApiKey>;
  apiKeyId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  organizationRoleId: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  role?: Maybe<Role>;
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationProjectTag = Auditable & {
  __typename?: 'OrganizationProjectTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationRole = Auditable & {
  __typename?: 'OrganizationRole';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export enum OrganizationSearchableField {
  Name = 'name',
  Slug = 'slug',
}

export type OrganizationSortInput = {
  field: OrganizationSortableField;
  order: SortOrder;
};

export enum OrganizationSortableField {
  CreatedAt = 'createdAt',
  Name = 'name',
  UpdatedAt = 'updatedAt',
}

export type OrganizationTag = Auditable & {
  __typename?: 'OrganizationTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type OrganizationUser = Auditable & {
  __typename?: 'OrganizationUser';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  organization?: Maybe<Organization>;
  organizationId: Scalars['ID']['output'];
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type PaginatedResults = {
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
};

export type Permission = Auditable & {
  __typename?: 'Permission';
  action: Scalars['String']['output'];
  condition?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  /**
   * Groups of the request's scope that hold the permission. With `search`, only those the groups
   * list's search matches; a searched count requires `Group:Query`, like the `groups` field.
   */
  groupCount: Scalars['Int']['output'];
  /**
   * Groups of the request's scope that hold the permission, sorted by name unless `sort` says
   * otherwise. `page`, `limit`, `search` and `sort` work as in the groups list (by default the
   * lists' page size). Requires `Group:Query`, the groups list's own permission; without it the
   * field is an authorization error.
   */
  groups?: Maybe<Array<Group>>;
  id: Scalars['ID']['output'];
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  primaryTag?: Maybe<Tag>;
  resource?: Maybe<Resource>;
  resourceId?: Maybe<Scalars['ID']['output']>;
  tagCount: Scalars['Int']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  /**
   * Users holding the permission directly in the request's scope, not through a group or role.
   * With `search`, only those the users list's search matches; a searched count requires
   * `User:Query`, like the `users` field.
   */
  userCount: Scalars['Int']['output'];
  /**
   * Users holding the permission directly in the request's scope, not through a group or role,
   * sorted by name unless `sort` says otherwise. `page`, `limit`, `search` and `sort` work as in
   * the users list (by default the lists' page size). Requires `User:Query`, the users list's
   * own permission; without it the field is an authorization error.
   */
  users?: Maybe<Array<User>>;
};

export type PermissionGroupCountArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type PermissionGroupsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<GroupSortInput>;
};

export type PermissionUserCountArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type PermissionUsersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<UserSortInput>;
};

/** Custom permission for this project; `resource` is an opaque key in the same document. */
export type PermissionCdmInput = {
  action: Scalars['String']['input'];
  condition?: InputMaybe<Scalars['JSON']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  groups?: InputMaybe<Array<Scalars['String']['input']>>;
  key: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  primaryTag?: InputMaybe<Scalars['String']['input']>;
  resource: Scalars['String']['input'];
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type PermissionPage = PaginatedResults & {
  __typename?: 'PermissionPage';
  hasNextPage: Scalars['Boolean']['output'];
  permissions: Array<Permission>;
  totalCount: Scalars['Int']['output'];
};

export enum PermissionSearchableField {
  Action = 'action',
  Description = 'description',
  Name = 'name',
}

export type PermissionSortInput = {
  field: PermissionSortableField;
  order: SortOrder;
};

export enum PermissionSortableField {
  Action = 'action',
  Name = 'name',
}

export type PermissionTag = Auditable & {
  __typename?: 'PermissionTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type PermissionTagPermissionArgs = {
  scope: Scope;
};

export type PermissionTagTagArgs = {
  scope: Scope;
};

export type Project = Auditable & {
  __typename?: 'Project';
  accountTags?: Maybe<Array<Tag>>;
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  /**
   * Whether this project keeps an exportable, encrypted copy of a project user's API-key secret at
   * create and rotate. Off by default; set with `setProjectExportableApiKeySecrets`. A plain
   * configuration flag: it says nothing about any key, and nothing is back-filled for keys that
   * already exist.
   */
  exportableApiKeySecrets: Scalars['Boolean']['output'];
  groups?: Maybe<Array<Group>>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  organizationTags?: Maybe<Array<Tag>>;
  permissions?: Maybe<Array<Permission>>;
  pictureUrl?: Maybe<Scalars['String']['output']>;
  /** Brand hex (`#RRGGBB`). Null uses Grant's default OAuth theme. */
  primaryColor?: Maybe<Scalars['String']['output']>;
  resources?: Maybe<Array<Resource>>;
  roles?: Maybe<Array<Role>>;
  /** Whether the OAuth help panel is shown. Null uses Grant's default (shown). */
  showHelpPanel?: Maybe<Scalars['Boolean']['output']>;
  slug: Scalars['String']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  users?: Maybe<Array<User>>;
};

export type ProjectApp = Auditable & {
  __typename?: 'ProjectApp';
  /** Whether new users can sign up when authenticating via this app. Default true. */
  allowSignUp?: Maybe<Scalars['Boolean']['output']>;
  clientId: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  /** Auth providers enabled for this app: `email` (magic link), `github`, `google` and `password` (email and password, checked against the project's own credential). Empty/null = every provider except `password`, which is opt-in and is on only when named here. */
  enabledProviders?: Maybe<Array<Scalars['String']['output']>>;
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
  pictureUrl?: Maybe<Scalars['String']['output']>;
  /** Brand hex (`#RRGGBB`). Null inherits the project color. */
  primaryColor?: Maybe<Scalars['String']['output']>;
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  redirectUris: Array<Scalars['String']['output']>;
  scopes?: Maybe<Array<Scalars['String']['output']>>;
  /** Whether the OAuth help panel is shown. Null inherits the project setting. */
  showHelpPanel?: Maybe<Scalars['Boolean']['output']>;
  /** Resolved role for signUpRoleId (for display). */
  signUpRole?: Maybe<Role>;
  /** Role assigned to users who sign up via this app. Required when allowSignUp is true. */
  signUpRoleId?: Maybe<Scalars['ID']['output']>;
  tags?: Maybe<Array<Tag>>;
  /** Forced OAuth appearance (`light`, `dark`, `system`). Null keeps the visitor's Grant theme. */
  themeMode?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Date']['output'];
};

export type ProjectAppPage = PaginatedResults & {
  __typename?: 'ProjectAppPage';
  hasNextPage: Scalars['Boolean']['output'];
  projectApps: Array<ProjectApp>;
  totalCount: Scalars['Int']['output'];
};

export enum ProjectAppSearchableField {
  Name = 'name',
}

export type ProjectAppSortInput = {
  field: ProjectAppSortableField;
  order: SortOrder;
};

export enum ProjectAppSortableField {
  CreatedAt = 'createdAt',
  Name = 'name',
}

export type ProjectAppTag = Auditable & {
  __typename?: 'ProjectAppTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  projectAppId: Scalars['ID']['output'];
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectGroup = Auditable & {
  __typename?: 'ProjectGroup';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectGroupProjectArgs = {
  organizationId: Scalars['ID']['input'];
};

export type ProjectMembershipExportData = {
  __typename?: 'ProjectMembershipExportData';
  joinedAt: Scalars['Date']['output'];
  projectId: Scalars['ID']['output'];
  projectName: Scalars['String']['output'];
  role: Scalars['String']['output'];
};

/**
 * Per-project GitHub or Google OAuth app (Auth0-style connection).
 * The client secret is write-only and is never returned.
 */
export type ProjectOAuthConnection = Auditable & {
  __typename?: 'ProjectOAuthConnection';
  /** Public OAuth client id of the customer's GitHub or Google app. Not a secret. */
  clientId: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  /** True when a BYO client secret is stored for this provider. The secret itself is never returned. */
  isConfigured: Scalars['Boolean']['output'];
  projectId: Scalars['ID']['output'];
  provider: ProjectOAuthConnectionProvider;
  updatedAt: Scalars['Date']['output'];
};

/**
 * Social identity providers that can have a per-project OAuth connection.
 * Email magic-link is not a connection.
 */
export enum ProjectOAuthConnectionProvider {
  Github = 'github',
  Google = 'google',
}

export type ProjectPage = PaginatedResults & {
  __typename?: 'ProjectPage';
  hasNextPage: Scalars['Boolean']['output'];
  projects: Array<Project>;
  totalCount: Scalars['Int']['output'];
};

export type ProjectPermission = Auditable & {
  __typename?: 'ProjectPermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectPermissionProjectArgs = {
  organizationId: Scalars['ID']['input'];
};

export type ProjectResource = Auditable & {
  __typename?: 'ProjectResource';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  resource?: Maybe<Resource>;
  resourceId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectRole = Auditable & {
  __typename?: 'ProjectRole';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectRoleProjectArgs = {
  organizationId: Scalars['ID']['input'];
};

export type ProjectRolePermission = Auditable & {
  __typename?: 'ProjectRolePermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  permissionId: Scalars['ID']['output'];
  projectId: Scalars['ID']['output'];
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export enum ProjectSearchableField {
  Description = 'description',
  Name = 'name',
  Slug = 'slug',
}

export type ProjectSortInput = {
  field: ProjectSortableField;
  order: SortOrder;
};

export enum ProjectSortableField {
  CreatedAt = 'createdAt',
  Name = 'name',
  UpdatedAt = 'updatedAt',
}

/** Asynchronous project CDM import or export job. */
export type ProjectSyncJob = {
  __typename?: 'ProjectSyncJob';
  cancelledAt?: Maybe<Scalars['Date']['output']>;
  cdmVersion: Scalars['Int']['output'];
  completedAt?: Maybe<Scalars['Date']['output']>;
  enqueuedAt: Scalars['Date']['output'];
  errorMessage?: Maybe<Scalars['String']['output']>;
  /** Rollback snapshot (import) or exported CDM (export); REST `.../snapshot`. */
  hasSnapshot: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  /** Client idempotency key from `SyncProjectInput.id` on import. */
  jobName?: Maybe<Scalars['String']['output']>;
  /** Import merge/replace; null for export. */
  modeStrategy?: Maybe<CdmModeStrategy>;
  operation: ProjectSyncJobOperation;
  projectId: Scalars['ID']['output'];
  /** Import counters when completed; null for export (CDM in snapshot download). */
  result?: Maybe<SyncProjectResult>;
  snapshotSizeBytes?: Maybe<Scalars['Int']['output']>;
  snapshotTakenAt?: Maybe<Scalars['Date']['output']>;
  startedAt?: Maybe<Scalars['Date']['output']>;
  status: ProjectSyncJobStatus;
  warnings: Array<Scalars['String']['output']>;
};

/** CDM import or export work for a project (`project_sync_jobs`). */
export enum ProjectSyncJobOperation {
  Export = 'EXPORT',
  Import = 'IMPORT',
}

/** Paginated list of project CDM sync jobs. */
export type ProjectSyncJobPage = PaginatedResults & {
  __typename?: 'ProjectSyncJobPage';
  hasNextPage: Scalars['Boolean']['output'];
  jobs: Array<ProjectSyncJob>;
  totalCount: Scalars['Int']['output'];
};

export type ProjectSyncJobSortInput = {
  field: ProjectSyncJobSortableField;
  order: SortOrder;
};

export enum ProjectSyncJobSortableField {
  CompletedAt = 'completedAt',
  EnqueuedAt = 'enqueuedAt',
  JobName = 'jobName',
  StartedAt = 'startedAt',
  Status = 'status',
}

/** Lifecycle status of an asynchronous project CDM sync job. */
export enum ProjectSyncJobStatus {
  Cancelled = 'CANCELLED',
  Completed = 'COMPLETED',
  Failed = 'FAILED',
  Pending = 'PENDING',
  Running = 'RUNNING',
}

/**
 * A bounded, time-limited URL to PUT a CDM import document to, and the id to start the
 * import from. Same commitments as `UploadUrl`: exactly `contentLength` bytes of exactly
 * `contentType`, at a path derived on the server from the project, until `expiresAt`.
 */
export type ProjectSyncUploadUrl = {
  __typename?: 'ProjectSyncUploadUrl';
  /** Instant after which the store refuses the URL. */
  expiresAt: Scalars['Date']['output'];
  /** Headers the client must set verbatim. `Content-Length` is deliberately absent. */
  headers: Array<UploadUrlHeader>;
  /** HTTP method the client must use. Always PUT today. */
  method: Scalars['String']['output'];
  /** Pass as `source.uploadId` to `startProjectSync`. */
  uploadId: Scalars['ID']['output'];
  /**
   * Absolute for object stores; application-relative for targets this API serves
   * itself. Resolve it against the API origin before using it.
   */
  url: Scalars['String']['output'];
};

export type ProjectTag = Auditable & {
  __typename?: 'ProjectTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ProjectTagProjectArgs = {
  organizationId: Scalars['ID']['input'];
};

export type ProjectUser = Auditable & {
  __typename?: 'ProjectUser';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  displayName?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  metadata: Scalars['JSON']['output'];
  pictureUrl?: Maybe<Scalars['String']['output']>;
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type ProjectUserProjectArgs = {
  organizationId: Scalars['ID']['input'];
};

export type ProjectUserApiKey = Auditable & {
  __typename?: 'ProjectUserApiKey';
  apiKey?: Maybe<ApiKey>;
  apiKeyId: Scalars['ID']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  project?: Maybe<Project>;
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

/**
 * Non-secret facts about one of a project user's API keys. Never contains the secret, the hash or the
 * encrypted copy.
 */
export type ProjectUserApiKeyCredential = {
  __typename?: 'ProjectUserApiKeyCredential';
  apiKeyId: Scalars['ID']['output'];
  /** The key's public client id. */
  clientId: Scalars['String']['output'];
  /** An encrypted copy of the key's current secret exists (only in a project that opted in). */
  exportable: Scalars['Boolean']['output'];
  /**
   * Lowercase hex SHA-256 of the secret string as issued (the text the client received, never the
   * stored hash): a change detector a holder of the secret can compare against. `null` for a key
   * created before this field existed and not rotated since. Grant issues secrets of 32 or 64 random
   * bytes, so the digest cannot be guessed offline; a secret chosen by an importer is only as strong
   * as the importer made it.
   */
  fingerprint?: Maybe<Scalars['String']['output']>;
  /** When the key last changed (created, rotated or edited). */
  updatedAt: Scalars['Date']['output'];
};

/**
 * Result of `exportProjectUserCredentials`. This is the one place a credential hash, and the plaintext
 * secret of an exportable API key, leaves Grant.
 */
export type ProjectUserCredentialExport = {
  __typename?: 'ProjectUserCredentialExport';
  users: Array<ExportedProjectUserCredential>;
};

export type ProjectUserGroup = Auditable & {
  __typename?: 'ProjectUserGroup';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  userId: Scalars['ID']['output'];
};

/** Non-secret facts about a user's project password credential. Never contains the hash or the password. */
export type ProjectUserPasswordCredential = {
  __typename?: 'ProjectUserPasswordCredential';
  /**
   * Lowercase hex SHA-256 of the stored hash string. A change detector, not a secret: it lets a
   * caller see that the password changed without learning anything usable from it.
   */
  fingerprint: Scalars['String']['output'];
  /** How the credential was written (for example `reset`, `cdm-import` or `admin-set`). A plain string: the schema has no credential-source enum. */
  source: Scalars['String']['output'];
  /** When the stored credential last changed. */
  updatedAt: Scalars['Date']['output'];
};

export type ProjectUserPermission = Auditable & {
  __typename?: 'ProjectUserPermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  permissionId: Scalars['ID']['output'];
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  userId: Scalars['ID']['output'];
};

export type Query = {
  __typename?: 'Query';
  _empty?: Maybe<Scalars['String']['output']>;
  /** What the caller may give a new project API key in this scope: the permissions (machine-only ones flagged) and the standard roles whose permissions the caller covers. Project scopes only. */
  apiKeyAttachableGrants: ApiKeyAttachableGrants;
  apiKeys: ApiKeyPage;
  /** Public signup policy. No authentication required. */
  authSignupPolicy: AuthSignupPolicy;
  /**
   * Export project members' credentials for a downstream identity mirror: password hashes in CDM
   * shape (`PASSWORD`) and the plaintext secrets of their API keys (`API_KEY_SECRET`, only for keys
   * of a project that opted in to exportable API-key secrets). This is the one audited exception to
   * "APIs expose only whether a password exists" and to "an API-key secret is shown once": it
   * requires `ProjectUser:ExportCredentials` (held by no standard group), every call is audited
   * (one summary row, plus one row per exported API-key secret), and it returns credentials. Any
   * non-member in `userIds` fails the whole call; members without a project credential are listed
   * with `password: null`, and a key without a copy with `secret: null`.
   */
  exportProjectUserCredentials: ProjectUserCredentialExport;
  groups: GroupPage;
  invitation?: Maybe<OrganizationInvitation>;
  /** Evaluate authorization for the current session or API key token. */
  isAuthorized: AuthorizationResult;
  me: MeResponse;
  myMfaDevices: Array<MfaDevice>;
  myMfaRecoveryCodeStatus: MfaRecoveryCodeStatus;
  myNotificationPreferences: Array<NotificationPreference>;
  myNotifications: NotificationPage;
  /** A single project membership for the authenticated user. */
  myProjectMembership?: Maybe<MyProjectMembership>;
  /** Project memberships for the authenticated user (project_users pivots). */
  myProjectMemberships: Array<MyProjectMembership>;
  myUnreadNotificationCount: UnreadNotificationCount;
  myUserAuthenticationMethods: Array<UserAuthenticationMethod>;
  myUserDataExport: UserDataExport;
  myUserSessions: UserSessionPage;
  organizationInvitations: OrganizationInvitationPage;
  organizationMembers: OrganizationMemberPage;
  organizations: OrganizationPage;
  permissions: PermissionPage;
  /** List OAuth apps for the given project scope. Allowed scopes: accountProject, organizationProject. */
  projectApps: ProjectAppPage;
  /**
   * List GitHub/Google OAuth connections for the project in `scope`.
   * Secrets and ciphertext are never returned.
   * Allowed scopes: accountProject, organizationProject.
   */
  projectOAuthConnections: Array<ProjectOAuthConnection>;
  /**
   * Read the current state of a project CDM sync job. Use this to poll
   * the lifecycle of a job started via `startProjectSync`.
   */
  projectSyncJob: ProjectSyncJob;
  /**
   * List project CDM sync jobs for a project, with optional pagination,
   * search (matches jobName), status filter, and sort. Use this to populate the
   * job history view. Use `projectSyncJob` to read a single job's
   * current state for polling.
   */
  projectSyncJobs: ProjectSyncJobPage;
  projects: ProjectPage;
  resources: ResourcePage;
  roles: RolePage;
  /**
   * List signing keys for the given scope (current + rotated).
   * Allowed scopes: accountProject, organizationProject only.
   */
  signingKeys: Array<SigningKey>;
  tags: TagPage;
  users: UserPage;
  /** List delivery attempts for a project (optionally filtered by subscription or status). */
  webhookDeliveries: WebhookDeliveryPage;
  /** Get a single webhook subscription by id. */
  webhookSubscription: WebhookSubscription;
  /** List webhook subscriptions for a project scope. */
  webhookSubscriptions: Array<WebhookSubscription>;
};

export type QueryApiKeyAttachableGrantsArgs = {
  scope: Scope;
};

export type QueryApiKeysArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<ApiKeySortInput>;
};

export type QueryExportProjectUserCredentialsArgs = {
  input: ExportProjectUserCredentialsInput;
};

export type QueryGroupsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<GroupSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryInvitationArgs = {
  token: Scalars['String']['input'];
};

export type QueryIsAuthorizedArgs = {
  input: IsAuthorizedInput;
};

export type QueryMyNotificationPreferencesArgs = {
  scopeTenant: Scalars['String']['input'];
};

export type QueryMyNotificationsArgs = {
  input?: InputMaybe<MyNotificationsInput>;
};

export type QueryMyProjectMembershipArgs = {
  projectId: Scalars['ID']['input'];
};

export type QueryMyUserSessionsArgs = {
  input: MyUserSessionsInput;
};

export type QueryOrganizationInvitationsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<OrganizationInvitationSortInput>;
  status?: InputMaybe<OrganizationInvitationStatus>;
};

export type QueryOrganizationMembersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<OrganizationMemberSortInput>;
  status?: InputMaybe<OrganizationInvitationStatus>;
};

export type QueryOrganizationsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<OrganizationSortInput>;
};

export type QueryPermissionsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<PermissionSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryProjectAppsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<ProjectAppSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryProjectOAuthConnectionsArgs = {
  scope: Scope;
};

export type QueryProjectSyncJobArgs = {
  id: Scalars['ID']['input'];
  jobId: Scalars['ID']['input'];
  scope: Scope;
};

export type QueryProjectSyncJobsArgs = {
  id: Scalars['ID']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<ProjectSyncJobSortInput>;
  status?: InputMaybe<ProjectSyncJobStatus>;
};

export type QueryProjectsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<ProjectSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryResourcesArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<ResourceSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryRolesArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<RoleSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QuerySigningKeysArgs = {
  scope: Scope;
};

export type QueryTagsArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<TagSortInput>;
};

export type QueryUsersArgs = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<UserSortInput>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type QueryWebhookDeliveriesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  scope: Scope;
  status?: InputMaybe<WebhookDeliveryStatus>;
  subscriptionId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryWebhookSubscriptionArgs = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type QueryWebhookSubscriptionsArgs = {
  scope: Scope;
};

export type QueryAccountProjectApiKeysInput = {
  accountId?: InputMaybe<Scalars['ID']['input']>;
  apiKeyId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryAccountProjectInput = {
  projectId: Scalars['ID']['input'];
};

export type QueryAccountProjectTagInput = {
  accountId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryAccountProjectsInput = {
  accountId: Scalars['ID']['input'];
};

export type QueryAccountRolesInput = {
  accountId: Scalars['ID']['input'];
};

export type QueryAccountTagsInput = {
  accountId: Scalars['ID']['input'];
};

export type QueryAccountsInput = {
  ids?: InputMaybe<Array<Scalars['ID']['input']>>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<AccountSortInput>;
};

export type QueryGroupPermissionsInput = {
  groupId?: InputMaybe<Scalars['ID']['input']>;
  permissionId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryGroupTagsInput = {
  groupId?: InputMaybe<Scalars['ID']['input']>;
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryOrganizationGroupsInput = {
  organizationId: Scalars['ID']['input'];
};

export type QueryOrganizationPermissionsInput = {
  organizationId?: InputMaybe<Scalars['ID']['input']>;
  permissionId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryOrganizationProjectApiKeysInput = {
  apiKeyId?: InputMaybe<Scalars['ID']['input']>;
  organizationId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryOrganizationProjectTagInput = {
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryOrganizationProjectsInput = {
  organizationId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryOrganizationRolesInput = {
  organizationId: Scalars['ID']['input'];
};

export type QueryOrganizationTagsInput = {
  organizationId: Scalars['ID']['input'];
};

export type QueryOrganizationUsersInput = {
  organizationId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryPermissionTagsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectAppTagsInput = {
  projectAppId?: InputMaybe<Scalars['ID']['input']>;
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectGroupsInput = {
  projectId: Scalars['ID']['input'];
};

export type QueryProjectPermissionsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectResourcesInput = {
  projectId?: InputMaybe<Scalars['ID']['input']>;
  resourceId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectRolePermissionsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  roleId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectRolesInput = {
  projectId: Scalars['ID']['input'];
};

export type QueryProjectTagsInput = {
  projectId: Scalars['ID']['input'];
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectUserApiKeysInput = {
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type QueryProjectUserGroupsInput = {
  groupId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectUserPermissionsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  projectId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryProjectUsersInput = {
  projectId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryResourceTagsInput = {
  resourceId?: InputMaybe<Scalars['ID']['input']>;
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryRoleGroupsInput = {
  groupId?: InputMaybe<Scalars['ID']['input']>;
  roleId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryRolePermissionsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  roleId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryRoleTagsInput = {
  roleId?: InputMaybe<Scalars['ID']['input']>;
  tagId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryUserGroupsInput = {
  groupId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryUserPermissionsInput = {
  permissionId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryUserRolesInput = {
  roleId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type QueryUserTagsInput = {
  tagId?: InputMaybe<Scalars['ID']['input']>;
  userId?: InputMaybe<Scalars['ID']['input']>;
};

export type RefreshSessionResponse = {
  __typename?: 'RefreshSessionResponse';
  accessToken: Scalars['String']['output'];
  refreshToken: Scalars['String']['output'];
};

export type RegisterInput = {
  emailVerificationProof?: InputMaybe<EmailVerificationProofInput>;
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['input'];
  providerId: Scalars['String']['input'];
  type: AccountType;
};

export type RemoveAccountProjectInput = {
  accountId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type RemoveAccountProjectTagInput = {
  accountId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveAccountRoleInput = {
  accountId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type RemoveAccountTagInput = {
  accountId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveGroupPermissionInput = {
  groupId: Scalars['ID']['input'];
  permissionId: Scalars['ID']['input'];
};

export type RemoveGroupTagInput = {
  groupId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveMyMfaDeviceInput = {
  factorId: Scalars['ID']['input'];
};

export type RemoveOrganizationGroupInput = {
  groupId: Scalars['ID']['input'];
  organizationId: Scalars['ID']['input'];
};

export type RemoveOrganizationMemberInput = {
  scope: Scope;
};

export type RemoveOrganizationPermissionInput = {
  organizationId: Scalars['ID']['input'];
  permissionId: Scalars['ID']['input'];
};

export type RemoveOrganizationProjectInput = {
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type RemoveOrganizationProjectTagInput = {
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveOrganizationRoleInput = {
  organizationId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type RemoveOrganizationTagInput = {
  organizationId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveOrganizationUserInput = {
  organizationId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemovePermissionTagInput = {
  permissionId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveProjectAppTagInput = {
  projectAppId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveProjectGroupInput = {
  groupId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type RemoveProjectPermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
};

export type RemoveProjectResourceInput = {
  projectId: Scalars['ID']['input'];
  resourceId: Scalars['ID']['input'];
};

export type RemoveProjectRoleInput = {
  projectId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type RemoveProjectRolePermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type RemoveProjectTagInput = {
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveProjectUserApiKeyInput = {
  apiKeyId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveProjectUserGroupInput = {
  groupId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveProjectUserInput = {
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveProjectUserPermissionInput = {
  permissionId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveResourceTagInput = {
  resourceId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveRoleGroupInput = {
  groupId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
};

export type RemoveRoleTagInput = {
  roleId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type RemoveUserGroupInput = {
  groupId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveUserRoleInput = {
  roleId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type RemoveUserTagInput = {
  tagId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type ReplayWebhookDeliveryInput = {
  deliveryId: Scalars['ID']['input'];
  scope: Scope;
};

export type RequestMyProjectMembershipPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
};

export type RequestMyUserPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself — a body of any
   * other length is refused by the store.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
};

export type RequestOrganizationPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  organizationId: Scalars['ID']['input'];
  scope: Scope;
};

export type RequestPasswordResetInput = {
  email: Scalars['String']['input'];
};

export type RequestPasswordResetResponse = {
  __typename?: 'RequestPasswordResetResponse';
  message: Scalars['String']['output'];
  messageKey: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type RequestProjectAppPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectAppId: Scalars['ID']['input'];
  scope: Scope;
};

export type RequestProjectPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
  scope: Scope;
};

export type RequestProjectSyncUploadUrlInput = {
  /**
   * Exact byte length of the CDM JSON file the client will PUT. The URL commits to it,
   * and it may not exceed `CDM_UPLOAD_MAX_BYTES` (default 64 MiB).
   */
  contentLength: Scalars['Int']['input'];
  /** Defaults to `application/json`, the only type accepted. */
  contentType?: InputMaybe<Scalars['String']['input']>;
};

export type RequestUserPictureUploadUrlInput = {
  /**
   * Exact byte length the client will send. Validated against the upload policy
   * before a URL is issued, and committed to by the URL itself.
   */
  contentLength: Scalars['Int']['input'];
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type ResendVerificationInput = {
  email: Scalars['String']['input'];
};

export type ResendVerificationResponse = {
  __typename?: 'ResendVerificationResponse';
  message: Scalars['String']['output'];
  messageKey?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type ResetPasswordInput = {
  newPassword: Scalars['String']['input'];
  token: Scalars['String']['input'];
};

export type ResetPasswordResponse = {
  __typename?: 'ResetPasswordResponse';
  message: Scalars['String']['output'];
  messageKey: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type Resource = Auditable & {
  __typename?: 'Resource';
  actions: Array<Scalars['String']['output']>;
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  permissions?: Maybe<Array<Permission>>;
  slug: Scalars['String']['output'];
  tags: Array<Tag>;
  updatedAt: Scalars['Date']['output'];
};

/** Project resource row for CDM import/export. */
export type ResourceCdmInput = {
  actions: Array<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  primaryTag?: InputMaybe<Scalars['String']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type ResourcePage = PaginatedResults & {
  __typename?: 'ResourcePage';
  hasNextPage: Scalars['Boolean']['output'];
  resources: Array<Resource>;
  totalCount: Scalars['Int']['output'];
};

export enum ResourceSearchableField {
  Description = 'description',
  Name = 'name',
  Slug = 'slug',
}

export type ResourceSortInput = {
  field: ResourceSortableField;
  order: SortOrder;
};

export enum ResourceSortableField {
  CreatedAt = 'createdAt',
  Name = 'name',
  Slug = 'slug',
  UpdatedAt = 'updatedAt',
}

export type ResourceTag = Auditable & {
  __typename?: 'ResourceTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  resource?: Maybe<Resource>;
  resourceId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type ResourceTagResourceArgs = {
  scope: Scope;
};

export type ResourceTagTagArgs = {
  scope: Scope;
};

export type RevokeApiKeyInput = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type RevokeMyUserSessionResult = {
  __typename?: 'RevokeMyUserSessionResult';
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type RevokeRolePermissionInput = {
  hardDelete?: InputMaybe<Scalars['Boolean']['input']>;
  permissionId: Scalars['ID']['input'];
  roleId: Scalars['ID']['input'];
  scope: Scope;
};

export type RevokeUserPermissionInput = {
  hardDelete?: InputMaybe<Scalars['Boolean']['input']>;
  permissionId: Scalars['ID']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type Role = Auditable & {
  __typename?: 'Role';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  groupCount: Scalars['Int']['output'];
  groups?: Maybe<Array<Group>>;
  id: Scalars['ID']['output'];
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  permissionCount: Scalars['Int']['output'];
  primaryTag?: Maybe<Tag>;
  rolePermissions?: Maybe<Array<RolePermission>>;
  tagCount: Scalars['Int']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  /**
   * Users the role is assigned to directly in the request's scope. With `search`, only those the
   * users list's search matches; a searched count requires `User:Query`, like the `users` field.
   */
  userCount: Scalars['Int']['output'];
  /**
   * Users the role is assigned to directly in the request's scope, sorted by name unless `sort`
   * says otherwise. `page`, `limit`, `search` and `sort` work as in the users list (by default
   * the lists' page size). Requires `User:Query`, the users list's own permission; without it
   * the field is an authorization error.
   */
  users?: Maybe<Array<User>>;
};

export type RoleUserCountArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

export type RoleUsersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<UserSortInput>;
};

export type RoleCdmInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  /**
   * Group keys from the `groups` section. When set, permissions are linked via
   * Role → Group → Permission. Omit to use direct `permissions` on the role.
   */
  groups?: InputMaybe<Array<Scalars['String']['input']>>;
  key: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  /**
   * Permission document keys or catalog refs (`resourceSlug:action`, with a trailing
   * `?condition={JSON object}` for a permission that has a condition). Used for
   * direct Role → Permission when `groups` is empty.
   */
  permissions?: InputMaybe<Array<Scalars['String']['input']>>;
  primaryTag?: InputMaybe<Scalars['String']['input']>;
  searchable?: InputMaybe<Scalars['JSON']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type RoleGroup = Auditable & {
  __typename?: 'RoleGroup';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type RoleGroupGroupArgs = {
  scope: Scope;
};

export type RoleGroupRoleArgs = {
  scope: Scope;
};

export type RolePage = PaginatedResults & {
  __typename?: 'RolePage';
  hasNextPage: Scalars['Boolean']['output'];
  roles: Array<Role>;
  totalCount: Scalars['Int']['output'];
};

export type RolePermission = Auditable & {
  __typename?: 'RolePermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type RolePermissionPermissionArgs = {
  scope: Scope;
};

export type RolePermissionRoleArgs = {
  scope: Scope;
};

export enum RoleSearchableField {
  Description = 'description',
  Name = 'name',
  SearchDocument = 'searchDocument',
}

export type RoleSortInput = {
  field: RoleSortableField;
  order: SortOrder;
};

export enum RoleSortableField {
  Name = 'name',
}

export type RoleTag = Auditable & {
  __typename?: 'RoleTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type RoleTagRoleArgs = {
  scope: Scope;
};

export type RoleTagTagArgs = {
  scope: Scope;
};

export type RotateApiKeyInput = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type RotateWebhookSubscriptionSecretInput = {
  id: Scalars['ID']['input'];
  scope: Scope;
};

export type Scope = {
  id: Scalars['ID']['input'];
  tenant: Tenant;
};

export type Searchable = {
  ids?: Maybe<Array<Scalars['ID']['output']>>;
  limit?: Maybe<Scalars['Int']['output']>;
  page?: Maybe<Scalars['Int']['output']>;
  search?: Maybe<Scalars['String']['output']>;
};

export type SessionExportData = {
  __typename?: 'SessionExportData';
  createdAt: Scalars['Date']['output'];
  expiresAt: Scalars['Date']['output'];
  ipAddress?: Maybe<Scalars['String']['output']>;
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  userAgent?: Maybe<Scalars['String']['output']>;
};

export type SetApiKeyPermissionsInput = {
  id: Scalars['ID']['input'];
  /** The complete set of permissions the key carries afterwards; it may not be empty. Permissions you add must be covered by what you can do in this scope (machine-only permissions: see `apiKeyAttachableGrants`); permissions you leave out are removed. */
  permissionIds: Array<Scalars['ID']['input']>;
  scope: Scope;
};

export type SetMyNotificationPreferenceInput = {
  /** Notification preference category (security, iam, membership, integrations). */
  category: Scalars['String']['input'];
  channel: NotificationChannel;
  enabled: Scalars['Boolean']['input'];
  scopeId?: InputMaybe<Scalars['String']['input']>;
  scopeTenant: Scalars['String']['input'];
};

export type SetMyPrimaryMfaDeviceInput = {
  factorId: Scalars['ID']['input'];
};

export type SetProjectExportableApiKeySecretsInput = {
  /**
   * `true` opts the project in; `false` opts it out and deletes every exportable copy the project
   * holds. Setting the value the project already has changes nothing and is not audited.
   */
  enabled: Scalars['Boolean']['input'];
  /**
   * The project to change, as the scope the request is authorized in: `accountProject` or
   * `organizationProject` only.
   */
  scope: Scope;
};

export type SetProjectUserEmailInput = {
  /**
   * Unverified Email authentication method. Project-scope only.
   * A provider can only be linked to one user account (no sharing), and a user can only have one method per provider (no duplicates).
   */
  email: Scalars['String']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type SetProjectUserPasswordInput = {
  /**
   * The new password, chosen by the operator. Project-scope only. The password policy is enforced
   * server-side; the value is never returned, logged or carried by any event.
   */
  password: Scalars['String']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

/**
 * Signing key for a scope (e.g. project). Used for RS256 API key tokens; public key is exposed in JWKS.
 * Only project scopes (accountProject, organizationProject) have manageable keys; system key is internal.
 */
export type SigningKey = Auditable & {
  __typename?: 'SigningKey';
  /** Whether this key is currently used for signing new tokens. */
  active: Scalars['Boolean']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  /** Key ID used in JWT header and JWKS. */
  kid: Scalars['String']['output'];
  /** Public key PEM for JWKS / verification (optional in response for display or copy). */
  publicKeyPem?: Maybe<Scalars['String']['output']>;
  /** Set when the key was rotated (replaced by a new key); key remains in JWKS until existing tokens expire. */
  rotatedAt?: Maybe<Scalars['Date']['output']>;
  updatedAt: Scalars['Date']['output'];
};

export enum SortOrder {
  Asc = 'ASC',
  Desc = 'DESC',
}

/**
 * Parameters for enqueueing an asynchronous CDM **export** job. The worker
 * materialises a `SyncProjectInput` document and stores it in the job `snapshot`
 * column; this input is persisted as the job `payload` (export options only).
 */
export type StartProjectExportInput = {
  /**
   * Opt-in, default false; requires `includeUserEmails`. Writes the project password hash of each
   * exported email user as `password: { algorithm, hash }`, the shape an import accepts. The file
   * then contains secrets-equivalent hashes: treat it like a credential export. Requires the
   * `ProjectUser:ExportCredentials` permission (refused with a Forbidden error otherwise; nothing
   * is dropped silently), writes an audit row with counts only, and the finished job's snapshot can
   * only be downloaded by a caller who holds that permission.
   */
  includePasswordHashes?: InputMaybe<Scalars['Boolean']['input']>;
  /**
   * When `users` are exported, whether to emit CDM-managed project user API key rows
   * (identity only). Omit = default true (full export behaviour).
   */
  includeUserApiKeys?: InputMaybe<Scalars['Boolean']['input']>;
  /**
   * Opt-in, default false. When `users` are exported, a user who has an Email sign-in method is
   * written as `key: { value: <address>, findBy: email }`, so an import on another instance can
   * rebuild the identity. The file then contains personal data (email addresses): treat it like
   * a credential export. Needs no permission beyond the export itself.
   */
  includeUserEmails?: InputMaybe<Scalars['Boolean']['input']>;
  /**
   * Optional stable idempotency / display name (same column as import `SyncProjectInput.id`).
   * When set, an active job for the same `(project, operation=EXPORT, jobName)` is returned
   * instead of creating a new one.
   */
  jobName?: InputMaybe<Scalars['String']['input']>;
  /**
   * Embedded in the exported CDM document `mode` block for re-import.
   * Does not change export execution (snapshot is always read-only).
   */
  mode?: InputMaybe<CdmModeInput>;
  /**
   * Subset of CDM slices to export; omit or empty for a full project export. A subset is
   * self-contained: it also carries the entries the selected slices reference (a `roles` export
   * lists the permissions, resources, groups and tags its roles use), so it imports into an empty
   * project.
   */
  sections?: InputMaybe<Array<Scalars['String']['input']>>;
  /** CDM document version (only `1` is supported). */
  version: Scalars['Int']['input'];
};

/**
 * Versioned canonical project document (CDM) for export/import: roles, users,
 * resources, permissions, groups, and tags scoped to one project.
 *
 * Two shapes. **Inline**: `version`, `roles` and `users` are required and the document is
 * the input. **By reference**: `source` is set, `mode` still says how to apply it, and
 * `version` is optional and the entity arrays (`roles`, `users`, `resources`,
 * `permissions`, `groups`, `tags`) must be absent: the document is the file uploaded
 * through `requestProjectSyncUploadUrl`, and the worker validates it, so a schema error or
 * an over-limit entity count surfaces as a `FAILED` job, not as an error on the mutation.
 */
export type SyncProjectInput = {
  groups?: InputMaybe<Array<GroupCdmInput>>;
  id?: InputMaybe<Scalars['String']['input']>;
  mode: CdmModeInput;
  permissions?: InputMaybe<Array<PermissionCdmInput>>;
  resources?: InputMaybe<Array<ResourceCdmInput>>;
  /** Required inline; must be absent with `source`. */
  roles?: InputMaybe<Array<RoleCdmInput>>;
  /**
   * Import the document uploaded through `requestProjectSyncUploadUrl` instead of sending
   * it inline. The entity arrays must then be absent, and `mode` (and `version`, if
   * given) must match the uploaded document.
   */
  source?: InputMaybe<SyncProjectSourceInput>;
  tags?: InputMaybe<Array<TagCdmInput>>;
  /** Required inline; must be absent with `source`. */
  users?: InputMaybe<Array<UserCdmInput>>;
  /** Required inline; optional with `source`, where the uploaded document carries it. */
  version?: InputMaybe<Scalars['Int']['input']>;
};

/** Counters and warnings from a completed CDM import. */
export type SyncProjectResult = {
  __typename?: 'SyncProjectResult';
  /**
   * Catalog snapshot rows (resources and permissions an export lists as `cdmExportCatalogSnapshot`)
   * bound by slug instead of by Grant id: the id names nothing on this instance, as when the
   * document comes from another one, so the catalog row with the same slug (and action and
   * condition, for a permission) was linked to the project. Nothing is created for them.
   */
  catalogRowsBoundBySlug: Scalars['Int']['output'];
  groupPermissionsLinked: Scalars['Int']['output'];
  groupTagsLinked: Scalars['Int']['output'];
  groupsCreated: Scalars['Int']['output'];
  /** Groups matched by key and updated in place. Counted like `rolesUpdated`. */
  groupsUpdated: Scalars['Int']['output'];
  importId?: Maybe<Scalars['String']['output']>;
  /**
   * Users whose `password` hash was stored as the importing project's credential for the
   * first time.
   */
  passwordsImported: Scalars['Int']['output'];
  /**
   * Users whose project credential was not written because the person owns it: it was set or
   * reset in Grant, not imported.
   */
  passwordsSkippedExisting: Scalars['Int']['output'];
  /**
   * Users whose project credential, stored by an earlier import of this project, already
   * equalled the hash in the document.
   */
  passwordsUnchanged: Scalars['Int']['output'];
  /**
   * Users whose project credential was replaced because an earlier import of this project had
   * stored a different hash.
   */
  passwordsUpdated: Scalars['Int']['output'];
  permissionsCreated: Scalars['Int']['output'];
  /** Custom permissions matched by key and updated in place. Counted like `rolesUpdated`. */
  permissionsUpdated: Scalars['Int']['output'];
  /**
   * Project memberships whose display name (this project's name for the person) was set to the
   * document's `name` because it differed from the stored one. Counted for every provisioned
   * user, created, reused or matched; the global user name is not touched.
   */
  projectDisplayNamesUpdated: Scalars['Int']['output'];
  projectGroupsLinked: Scalars['Int']['output'];
  projectId: Scalars['ID']['output'];
  projectPermissionsLinked: Scalars['Int']['output'];
  projectResourcesLinked: Scalars['Int']['output'];
  projectRolesLinked: Scalars['Int']['output'];
  projectTagsLinked: Scalars['Int']['output'];
  projectUserApiKeysCreated: Scalars['Int']['output'];
  /**
   * CDM-managed project-user API keys present before replace and missing from the document
   * (or lacking an importer `externalKey`).
   */
  projectUserApiKeysDeleted: Scalars['Int']['output'];
  /**
   * Existing CDM-managed project-user API keys whose secret changed (or had no fingerprint
   * yet). The stored bcrypt hash is replaced; `api_keys.id` and `clientId` stay.
   */
  projectUserApiKeysRotated: Scalars['Int']['output'];
  /**
   * Document API keys without a `clientSecret` (an export never carries one) that matched no key
   * of the importing project by `key` or `clientId`, so none was created. A matched key is left as
   * it is and counted in `projectUserApiKeysUnchanged`.
   */
  projectUserApiKeysSkippedNoSecret: Scalars['Int']['output'];
  /**
   * CDM-managed project-user API keys whose `externalKey` and secret fingerprint already
   * matched on replace. Creates only increment `projectUserApiKeysCreated`.
   */
  projectUserApiKeysUnchanged: Scalars['Int']['output'];
  /**
   * Project-user API keys matched by `externalKey` in a merge whose import metadata was
   * rewritten. The secret, name, description and expiry are not changed by this (see
   * `projectUserApiKeysRotated` for a secret).
   */
  projectUserApiKeysUpdated: Scalars['Int']['output'];
  projectUsersEnsured: Scalars['Int']['output'];
  resourcesCreated: Scalars['Int']['output'];
  /** Custom resources matched by key and updated in place. Counted like `rolesUpdated`. */
  resourcesUpdated: Scalars['Int']['output'];
  roleGroupsLinked: Scalars['Int']['output'];
  roleTagsLinked: Scalars['Int']['output'];
  rolesCreated: Scalars['Int']['output'];
  /**
   * Roles an import matched by key in a merge (or adopted from a row made outside CDM) and
   * rewrote in place instead of creating a second one. Only a row whose name, description or
   * metadata differed is counted and written.
   */
  rolesUpdated: Scalars['Int']['output'];
  tagsCreated: Scalars['Int']['output'];
  /** Tags matched by key and updated in place. Counted like `rolesUpdated`. */
  tagsUpdated: Scalars['Int']['output'];
  userRolesAssigned: Scalars['Int']['output'];
  userTagsLinked: Scalars['Int']['output'];
  usersCreated: Scalars['Int']['output'];
  /**
   * Document users that named a Grant user id (`findBy: id`) no user on this instance has, imported
   * instead as keyed users under the same value: created by the first import, reused by later ones.
   */
  usersKeyedFromUnknownId: Scalars['Int']['output'];
  /**
   * Always 0. An import no longer changes a user's global name: it seeds the name only when it
   * creates the user, and the document's name goes to the project display name
   * (`projectDisplayNamesUpdated`).
   * @deprecated Always 0: an import never renames a user. See projectDisplayNamesUpdated.
   */
  usersRenamed: Scalars['Int']['output'];
  /**
   * Document users skipped because they are bare duplicate entries written by Grant 1.32.0 and
   * earlier: a generated `cdm-user-` key, the source user's id in `metadata.grantUserId`, and no
   * roles, groups, permissions, API keys or password. No user, marker or membership is written.
   */
  usersSkippedLegacyExportEntry: Scalars['Int']['output'];
  /**
   * Document users not created because the person deleted this imported identity; their
   * membership, credential and API keys were not written either.
   */
  usersSkippedTombstoned: Scalars['Int']['output'];
  warnings: Array<Scalars['String']['output']>;
};

/**
 * Where the CDM document of a by-reference import is: an upload made through
 * `requestProjectSyncUploadUrl`. See `SyncProjectInput.source`.
 */
export type SyncProjectSourceInput = {
  /**
   * How many entities (roles, users, resources, permissions, groups and tags) the
   * uploaded document holds. A hint, recorded for the job list and never trusted: the
   * worker counts the document itself.
   */
  entityCount?: InputMaybe<Scalars['Int']['input']>;
  /**
   * The `uploadId` returned by `requestProjectSyncUploadUrl`. The server derives the
   * storage key from the project and this id; the client never supplies a path.
   */
  uploadId: Scalars['ID']['input'];
};

export type Tag = Auditable & {
  __typename?: 'Tag';
  color: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary?: Maybe<Scalars['Boolean']['output']>;
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type TagCdmInput = {
  color: Scalars['String']['input'];
  key: Scalars['String']['input'];
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
};

export type TagPage = PaginatedResults & {
  __typename?: 'TagPage';
  hasNextPage: Scalars['Boolean']['output'];
  tags: Array<Tag>;
  totalCount: Scalars['Int']['output'];
};

export enum TagSearchableField {
  Name = 'name',
}

export enum TagSortField {
  Color = 'color',
  CreatedAt = 'createdAt',
  Name = 'name',
  UpdatedAt = 'updatedAt',
}

export type TagSortInput = {
  field: TagSortField;
  order: SortOrder;
};

export enum Tenant {
  Account = 'account',
  AccountProject = 'accountProject',
  AccountProjectUser = 'accountProjectUser',
  Organization = 'organization',
  OrganizationProject = 'organizationProject',
  OrganizationProjectUser = 'organizationProjectUser',
  ProjectUser = 'projectUser',
  System = 'system',
}

export enum TokenType {
  ApiKey = 'apiKey',
  ProjectApp = 'projectApp',
  Session = 'session',
  System = 'system',
}

/**
 * Moves the owner role of an organization to another member. Exactly one of `previousOwnerRoleId` and
 * `leaveOrganization` must be set.
 */
export type TransferOrganizationOwnershipInput = {
  /** When true, the previous owner's membership is removed instead of re-assigned a role. */
  leaveOrganization?: InputMaybe<Scalars['Boolean']['input']>;
  /** User id of the current member who becomes the owner. */
  newOwnerId: Scalars['ID']['input'];
  /** Role the previous owner keeps: one of the organization's roles below Owner (Admin, Dev, Viewer). */
  previousOwnerRoleId?: InputMaybe<Scalars['ID']['input']>;
  /** Organization scope: `tenant: organization`, `id` the organization id. */
  scope: Scope;
};

export type UnreadNotificationCount = {
  __typename?: 'UnreadNotificationCount';
  unreadCount: Scalars['Int']['output'];
};

export type UpdateAccountProjectTagInput = {
  accountId: Scalars['ID']['input'];
  isPrimary: Scalars['Boolean']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateAccountTagInput = {
  accountId: Scalars['ID']['input'];
  isPrimary: Scalars['Boolean']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateGroupInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  permissionIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdateGroupTagInput = {
  groupId: Scalars['ID']['input'];
  isPrimary: Scalars['Boolean']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateMyProjectMembershipInput = {
  displayName?: InputMaybe<Scalars['String']['input']>;
  pictureUrl?: InputMaybe<Scalars['String']['input']>;
  projectId: Scalars['ID']['input'];
};

export type UpdateMyUserInput = {
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateOrganizationInput = {
  name?: InputMaybe<Scalars['String']['input']>;
  requireMfaForSensitiveActions?: InputMaybe<Scalars['Boolean']['input']>;
  scope: Scope;
};

export type UpdateOrganizationInvitationInput = {
  acceptedAt?: InputMaybe<Scalars['Date']['input']>;
  emailVerificationProofTokenHash?: InputMaybe<Scalars['String']['input']>;
  expiresAt?: InputMaybe<Scalars['Date']['input']>;
  invitedAt?: InputMaybe<Scalars['Date']['input']>;
  status?: InputMaybe<OrganizationInvitationStatus>;
  token?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateOrganizationMemberInput = {
  roleId: Scalars['ID']['input'];
  scope: Scope;
};

export type UpdateOrganizationProjectTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  organizationId: Scalars['ID']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateOrganizationTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  organizationId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdatePermissionInput = {
  action?: InputMaybe<Scalars['String']['input']>;
  condition?: InputMaybe<Scalars['JSON']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  resourceId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdatePermissionTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  permissionId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateProjectAppInput = {
  /** Allow new users to sign up when authenticating via this app. */
  allowSignUp?: InputMaybe<Scalars['Boolean']['input']>;
  /** Auth providers enabled for this app: `email` (magic link), `github`, `google` and `password` (email and password, checked against the project's own credential). Empty/null = every provider except `password`, which is opt-in and is on only when named here. */
  enabledProviders?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Display name for the app. */
  name?: InputMaybe<Scalars['String']['input']>;
  /** Brand hex (`#RRGGBB`). Null inherits the project color. */
  primaryColor?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  /** Allowed redirect URIs for OAuth callback. If provided, at least one required. */
  redirectUris?: InputMaybe<Array<Scalars['String']['input']>>;
  scope: Scope;
  /** Optional OAuth scopes the app may request. */
  scopes?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Whether the OAuth help panel is shown. Null inherits the project setting. */
  showHelpPanel?: InputMaybe<Scalars['Boolean']['input']>;
  /** Role to assign to users who sign up via this app. Required when allowSignUp is true; must be a role in the project. */
  signUpRoleId?: InputMaybe<Scalars['ID']['input']>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  /** Forced OAuth appearance (`light`, `dark`, `system`). Null keeps the visitor's Grant theme. */
  themeMode?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateProjectAppTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  projectAppId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateProjectInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  /** Brand hex (`#RRGGBB`). Null resets to Grant's default. */
  primaryColor?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  /** Whether the OAuth help panel is shown. Null resets to Grant's default (shown). */
  showHelpPanel?: InputMaybe<Scalars['Boolean']['input']>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdateProjectTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  projectId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateResourceInput = {
  actions?: InputMaybe<Array<Scalars['String']['input']>>;
  description?: InputMaybe<Scalars['String']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  slug?: InputMaybe<Scalars['String']['input']>;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdateResourceTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  resourceId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateRoleInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  groupIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdateRoleTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  roleId: Scalars['ID']['input'];
  tagId: Scalars['ID']['input'];
};

export type UpdateTagInput = {
  color?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  scope: Scope;
};

export type UpdateUserAuthenticationMethodInput = {
  isPrimary?: InputMaybe<Scalars['Boolean']['input']>;
  isVerified?: InputMaybe<Scalars['Boolean']['input']>;
  provider?: InputMaybe<UserAuthenticationMethodProvider>;
  providerData?: InputMaybe<Scalars['JSON']['input']>;
  providerId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateUserInput = {
  groupIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  pictureUrl?: InputMaybe<Scalars['String']['input']>;
  primaryTagId?: InputMaybe<Scalars['ID']['input']>;
  roleIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  scope: Scope;
  tagIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type UpdateUserSessionInput = {
  id: Scalars['ID']['input'];
  ipAddress?: InputMaybe<Scalars['String']['input']>;
  lastUsedAt?: InputMaybe<Scalars['Date']['input']>;
  userAgent?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateUserTagInput = {
  isPrimary: Scalars['Boolean']['input'];
  tagId: Scalars['ID']['input'];
  userId: Scalars['ID']['input'];
};

export type UpdateWebhookSubscriptionMutationInput = {
  active?: InputMaybe<Scalars['Boolean']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  eventTypes?: InputMaybe<Array<Scalars['String']['input']>>;
  scope: Scope;
  url?: InputMaybe<Scalars['String']['input']>;
};

export type UploadMyProjectMembershipPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
};

export type UploadMyUserPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
};

export type UploadOrganizationPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  organizationId: Scalars['ID']['input'];
  scope: Scope;
};

export type UploadOrganizationPictureResult = {
  __typename?: 'UploadOrganizationPictureResult';
  path: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type UploadProjectAppPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectAppId: Scalars['ID']['input'];
  scope: Scope;
};

export type UploadProjectAppPictureResult = {
  __typename?: 'UploadProjectAppPictureResult';
  path: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type UploadProjectPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  projectId: Scalars['ID']['input'];
  scope: Scope;
};

export type UploadProjectPictureResult = {
  __typename?: 'UploadProjectPictureResult';
  path: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

/**
 * A bounded, time-limited URL the client writes bytes to directly.
 *
 * The URL is a bearer capability: it permits exactly `contentLength` bytes of
 * exactly `contentType` at exactly one server-derived path, until `expiresAt`.
 * It is not single-use and cannot be revoked, so it is short-lived by design.
 */
export type UploadUrl = {
  __typename?: 'UploadUrl';
  /** Instant after which the store refuses the URL. */
  expiresAt: Scalars['Date']['output'];
  /**
   * Headers the client must set verbatim. `Content-Length` is deliberately absent:
   * browsers set it from the body and forbid setting it by hand, even though the
   * URL commits to the value.
   */
  headers: Array<UploadUrlHeader>;
  /** HTTP method the client must use. Always PUT today. */
  method: Scalars['String']['output'];
  /**
   * Absolute for object stores; application-relative for targets this API serves
   * itself. Resolve it against the API origin before using it.
   */
  url: Scalars['String']['output'];
};

/** A header the client must send with the direct upload. */
export type UploadUrlHeader = {
  __typename?: 'UploadUrlHeader';
  name: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type UploadUserPictureInput = {
  contentType: Scalars['String']['input'];
  file: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  scope: Scope;
  userId: Scalars['ID']['input'];
};

export type UploadUserPictureResult = {
  __typename?: 'UploadUserPictureResult';
  path: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type UpsertProjectOAuthConnectionInput = {
  /** Public OAuth client id of the customer's GitHub or Google app. */
  clientId: Scalars['String']['input'];
  /** OAuth client secret. Write-only; never returned on the connection type or in logs. */
  clientSecret: Scalars['String']['input'];
  provider: ProjectOAuthConnectionProvider;
  scope: Scope;
};

export type User = Auditable & {
  __typename?: 'User';
  accounts?: Maybe<Array<Account>>;
  /**
   * Non-secret facts about the user's live (not revoked, not deleted) project-user API keys in the
   * request's project scope, oldest first. `null` outside a project scope or when the caller lacks
   * `ProjectUser:ExportCredentials` (never an error); `[]` for a member with no key. The secret, the
   * hash and the encrypted copy are never returned here.
   */
  apiKeyCredentials?: Maybe<Array<ProjectUserApiKeyCredential>>;
  authenticationMethods?: Maybe<Array<UserAuthenticationMethod>>;
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  /** The user's direct groups in the request's scope, not those a role brings. */
  groupCount: Scalars['Int']['output'];
  /**
   * The user's direct groups in the request's scope, not those a role brings, sorted by name.
   * `page` and `limit` page them as in the groups list (by default the lists' page size). Requires
   * `Group:Query`, the groups list's own permission; without it the field is an authorization error.
   */
  groups?: Maybe<Array<Group>>;
  id: Scalars['ID']['output'];
  metadata: Scalars['JSON']['output'];
  name: Scalars['String']['output'];
  /**
   * Non-secret facts about the user's password credential in the request's project scope. `null` outside a
   * project scope, when the user has no project credential there, or when the caller lacks
   * `ProjectUser:ExportCredentials` (never an error). `fingerprint` is the lowercase hex SHA-256 of the
   * stored hash string: a change detector, not a secret. The password and the hash are never returned here.
   */
  passwordCredential?: Maybe<ProjectUserPasswordCredential>;
  permissionCount: Scalars['Int']['output'];
  /**
   * The user's direct permissions in the request's scope, not those a group or role brings, sorted
   * by name. `page` and `limit` page them as in the permissions list. Requires `Permission:Query`,
   * the permissions list's own permission; without it the field is an authorization error.
   */
  permissions?: Maybe<Array<Permission>>;
  pictureUrl?: Maybe<Scalars['String']['output']>;
  primaryTag?: Maybe<Tag>;
  projectUserApiKeyCount: Scalars['Int']['output'];
  roleCount: Scalars['Int']['output'];
  roles?: Maybe<Array<Role>>;
  tagCount: Scalars['Int']['output'];
  tags?: Maybe<Array<Tag>>;
  updatedAt: Scalars['Date']['output'];
  userGroups?: Maybe<Array<UserGroup>>;
  userPermissions?: Maybe<Array<UserPermission>>;
};

export type UserGroupsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
};

export type UserPermissionsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
};

export type UserApiKeyCdmInput = {
  clientId?: InputMaybe<Scalars['String']['input']>;
  /**
   * Plaintext secret to store for the key (at least 32 characters). An export writes `null`.
   * Without a secret the import keeps the importing project's key that matches by `key` or
   * `clientId`, and creates none otherwise (`projectUserApiKeysSkippedNoSecret`).
   */
  clientSecret?: InputMaybe<Scalars['String']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  expiresAt?: InputMaybe<Scalars['Date']['input']>;
  key?: InputMaybe<Scalars['String']['input']>;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export enum UserAuthenticationEmailProviderAction {
  Connect = 'connect',
  Login = 'login',
  Register = 'register',
}

export type UserAuthenticationMethod = Auditable & {
  __typename?: 'UserAuthenticationMethod';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  /** True when this Email method has a password. Always false for social providers. */
  hasPassword: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  isVerified: Scalars['Boolean']['output'];
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  provider: UserAuthenticationMethodProvider;
  providerData: Scalars['JSON']['output'];
  providerId: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export enum UserAuthenticationMethodProvider {
  Email = 'email',
  Github = 'github',
  Google = 'google',
}

export type UserCdmInput = {
  apiKeys?: InputMaybe<Array<UserApiKeyCdmInput>>;
  /** Direct group assignment. Each key must appear in the document `groups` section. */
  groups?: InputMaybe<Array<Scalars['String']['input']>>;
  key: CdmKeyResolverInput;
  metadata?: InputMaybe<Scalars['JSON']['input']>;
  name: Scalars['String']['input'];
  /**
   * Existing password credential to import for this user as a credential of the importing
   * project only. Only valid with `key.findBy: email`, because the person is resolved by
   * address; any other resolver is a validation error.
   *
   * The person must be a member of the project after the import: assigned in the same
   * document (`roles`, `groups` or `permissions`) or already a member. A password for anyone
   * else is a validation error raised when the import is applied, which rolls the import back
   * and names the position in `users`.
   *
   * Ownership is forward-only. An imported credential is marked as imported and stays owned
   * by the importing system until the person resets or changes it: a later import of this
   * project with a different hash replaces it, an identical one changes nothing. Once it is
   * set, changed or reset in Grant, Grant owns it and imports never touch it again. Verified
   * and GitHub or Google linked identities are not excluded: the credential opens this
   * project's apps only. An absent `password` never removes a stored credential. See
   * `SyncProjectResult` for the counters.
   */
  password?: InputMaybe<CdmPasswordInput>;
  /**
   * Direct user → permission grants (document keys or catalog `resourceSlug:action` refs, with a
   * trailing `?condition={JSON object}` for a permission that has a condition).
   */
  permissions?: InputMaybe<Array<Scalars['String']['input']>>;
  primaryTag?: InputMaybe<Scalars['String']['input']>;
  /** Role template keys from the `roles` section. */
  roles?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Denormalized search tokens for project-scoped user list views. */
  searchable?: InputMaybe<Scalars['JSON']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type UserDataExport = {
  __typename?: 'UserDataExport';
  accounts: Array<AccountExportData>;
  authenticationMethods: Array<AuthenticationMethodExportData>;
  credentials: Array<CredentialExportData>;
  exportedAt: Scalars['Date']['output'];
  organizationMemberships: Array<OrganizationMembershipExportData>;
  projectMemberships: Array<ProjectMembershipExportData>;
  sessions: Array<SessionExportData>;
  user: UserExportData;
};

export type UserExportData = {
  __typename?: 'UserExportData';
  createdAt: Scalars['Date']['output'];
  email?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type UserGroup = Auditable & {
  __typename?: 'UserGroup';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  group?: Maybe<Group>;
  groupId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type UserGroupGroupArgs = {
  scope: Scope;
};

export type UserGroupUserArgs = {
  scope: Scope;
};

export type UserPage = PaginatedResults & {
  __typename?: 'UserPage';
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
  users: Array<User>;
};

export type UserPermission = Auditable & {
  __typename?: 'UserPermission';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  permission?: Maybe<Permission>;
  permissionId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type UserPermissionPermissionArgs = {
  scope: Scope;
};

export type UserPermissionUserArgs = {
  scope: Scope;
};

export type UserRegistrationData = {
  name: Scalars['String']['input'];
  password: Scalars['String']['input'];
  username: Scalars['String']['input'];
};

export type UserRole = Auditable & {
  __typename?: 'UserRole';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  role?: Maybe<Role>;
  roleId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type UserRoleRoleArgs = {
  scope: Scope;
};

export type UserRoleUserArgs = {
  scope: Scope;
};

export enum UserSearchableField {
  Name = 'name',
}

export type UserSession = Auditable & {
  __typename?: 'UserSession';
  audience: Scalars['String']['output'];
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  expiresAt: Scalars['Date']['output'];
  id: Scalars['ID']['output'];
  ipAddress?: Maybe<Scalars['String']['output']>;
  lastUsedAt?: Maybe<Scalars['Date']['output']>;
  token: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userAgent?: Maybe<Scalars['String']['output']>;
  userAuthenticationMethod?: Maybe<UserAuthenticationMethod>;
  userAuthenticationMethodId: Scalars['ID']['output'];
  userId: Scalars['ID']['output'];
};

export type UserSessionPage = PaginatedResults & {
  __typename?: 'UserSessionPage';
  hasNextPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
  userSessions: Array<UserSession>;
};

export enum UserSessionSearchableField {
  Audience = 'audience',
  IpAddress = 'ipAddress',
  Token = 'token',
  UserAgent = 'userAgent',
}

export type UserSessionSortInput = {
  field: UserSessionSortableField;
  order: SortOrder;
};

export enum UserSessionSortableField {
  LastUsedAt = 'lastUsedAt',
}

export type UserSortInput = {
  field: UserSortableField;
  order: SortOrder;
};

export enum UserSortableField {
  Name = 'name',
}

export type UserTag = Auditable & {
  __typename?: 'UserTag';
  createdAt: Scalars['Date']['output'];
  deletedAt?: Maybe<Scalars['Date']['output']>;
  id: Scalars['ID']['output'];
  isPrimary: Scalars['Boolean']['output'];
  tag?: Maybe<Tag>;
  tagId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  user?: Maybe<User>;
  userId: Scalars['ID']['output'];
};

export type UserTagTagArgs = {
  scope: Scope;
};

export type UserTagUserArgs = {
  scope: Scope;
};

export type VerifyEmailInput = {
  token: Scalars['String']['input'];
};

export type VerifyEmailResponse = {
  __typename?: 'VerifyEmailResponse';
  message: Scalars['String']['output'];
  messageKey?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type VerifyMfaInput = {
  code: Scalars['String']['input'];
};

export type VerifyMfaRecoveryCodeInput = {
  code: Scalars['String']['input'];
};

export type VerifyMyMfaEnrollmentInput = {
  code: Scalars['String']['input'];
};

export type WebhookDeliveryAttempt = {
  __typename?: 'WebhookDeliveryAttempt';
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Date']['output'];
  deliveredAt?: Maybe<Scalars['Date']['output']>;
  errorDetails?: Maybe<Scalars['JSON']['output']>;
  eventId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  lastResponseStatus?: Maybe<Scalars['Int']['output']>;
  nextRetryAt?: Maybe<Scalars['Date']['output']>;
  status: WebhookDeliveryStatus;
  subscriptionId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
};

export type WebhookDeliveryPage = {
  __typename?: 'WebhookDeliveryPage';
  hasNextPage: Scalars['Boolean']['output'];
  items: Array<WebhookDeliveryAttempt>;
  totalCount: Scalars['Int']['output'];
};

export enum WebhookDeliveryStatus {
  Dead = 'dead',
  Delivered = 'delivered',
  Failed = 'failed',
  Pending = 'pending',
  Running = 'running',
}

export type WebhookSubscription = {
  __typename?: 'WebhookSubscription';
  active: Scalars['Boolean']['output'];
  createdAt: Scalars['Date']['output'];
  createdById?: Maybe<Scalars['ID']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  eventTypes: Array<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  projectId: Scalars['ID']['output'];
  updatedAt: Scalars['Date']['output'];
  url: Scalars['String']['output'];
};

/** Returned only at creation or secret rotation. Store the secret immediately. */
export type WebhookSubscriptionWithSecret = {
  __typename?: 'WebhookSubscriptionWithSecret';
  active: Scalars['Boolean']['output'];
  createdAt: Scalars['Date']['output'];
  createdById?: Maybe<Scalars['ID']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  eventTypes: Array<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  projectId: Scalars['ID']['output'];
  /** Plaintext signing secret. Shown once; never returned by list/get/update. */
  secret: Scalars['String']['output'];
  updatedAt: Scalars['Date']['output'];
  url: Scalars['String']['output'];
};
