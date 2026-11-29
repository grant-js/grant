import type {
  CdmApplyContext,
  CdmPermissionRefSpec,
  CdmProducedRefs,
  IApiKeyService,
  ICdmEntityHandler,
  ICdmImportTombstoneRepository,
  ICredentialService,
  IGroupPermissionService,
  IGroupService,
  IGroupTagService,
  IPermissionService,
  IPermissionTagService,
  IProjectGroupService,
  IProjectImportService,
  IProjectPermissionService,
  IProjectResourceService,
  IProjectRolePermissionService,
  IProjectRoleService,
  IProjectTagService,
  IProjectUserApiKeyService,
  IProjectUserGroupService,
  IProjectUserPermissionService,
  IProjectUserService,
  IResourceService,
  IResourceTagService,
  IRoleGroupService,
  IRolePermissionService,
  IRoleService,
  IRoleTagService,
  ITagService,
  IUserAuthenticationMethodService,
  IUserGroupService,
  IUserPermissionService,
  IUserRepository,
  IUserRoleService,
  IUserService,
  IUserTagService,
} from '@grantjs/core';
import {
  CdmFindBy,
  CdmModeStrategy,
  PermissionCdmInput,
  ResourceCdmInput,
  Scope,
  SyncProjectResult,
  Tenant,
} from '@grantjs/schema';

import { AUTH_RESULT_CACHE_KEY_PREFIX } from '@/constants/cache.constants';
import type { IEntityCacheAdapter } from '@/lib/cache';
import {
  createDefaultCdmRegistry,
  expandCdmSyncInput,
  refDedupKey,
  resolveAllPermissionRefs,
  validateCdmJsonFields,
} from '@/lib/cdm';
import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import type { CdmEntityBuilder } from '@/lib/cdm/cdm-entity-builder';
import { type CdmTagPivotPort, syncTagPivots } from '@/lib/cdm/cdm-key-match.lib';
import type { ExpandedCdmSyncPayload } from '@/lib/cdm/expand-cdm-sync-input.lib';
import { isLegacyExportUserEntry } from '@/lib/cdm/legacy-user-entry.lib';
import { ConfigurationError, ValidationError } from '@/lib/errors';
import { runWithEventSuppression } from '@/lib/events';
import { Transaction } from '@/lib/transaction-manager.lib';
import { ProjectExportRepository } from '@/repositories/project-export.repository';
import {
  ProjectImportRepository,
  ResolvedCdmPermission,
} from '@/repositories/project-import.repository';

export class ProjectImportService implements IProjectImportService {
  private readonly importRepo: ProjectImportRepository;
  private readonly cache: IEntityCacheAdapter;
  private readonly handlers: ReadonlyArray<ICdmEntityHandler>;
  private readonly entityBuilder: CdmEntityBuilder | undefined;
  private readonly resourceTags: IResourceTagService;
  private readonly permissionTags: IPermissionTagService;
  private readonly projectUsers: IProjectUserService;

  constructor(
    importRepo: ProjectImportRepository,
    roles: IRoleService,
    groups: IGroupService,
    roleGroups: IRoleGroupService,
    rolePermissions: IRolePermissionService,
    groupPermissions: IGroupPermissionService,
    userPermissions: IUserPermissionService,
    userGroups: IUserGroupService,
    projectRoles: IProjectRoleService,
    projectGroups: IProjectGroupService,
    projectPermissions: IProjectPermissionService,
    projectRolePermissions: IProjectRolePermissionService,
    projectUserPermissions: IProjectUserPermissionService,
    projectUserGroups: IProjectUserGroupService,
    projectResources: IProjectResourceService,
    projectUsers: IProjectUserService,
    userRoles: IUserRoleService,
    apiKeys: IApiKeyService,
    projectUserApiKeys: IProjectUserApiKeyService,
    cache: IEntityCacheAdapter,
    tags: ITagService,
    projectTags: IProjectTagService,
    roleTags: IRoleTagService,
    groupTags: IGroupTagService,
    userTags: IUserTagService,
    resources: IResourceService,
    permissions: IPermissionService,
    users: IUserService,
    userAuthenticationMethods: IUserAuthenticationMethodService,
    userRepository: IUserRepository,
    resourceTags: IResourceTagService,
    permissionTags: IPermissionTagService,
    credentials: ICredentialService,
    cdmImportTombstones: ICdmImportTombstoneRepository,
    /**
     * Read-side repo used by handlers' `export(...)` to enumerate prior
     * project state. Optional because the sync flow itself only needs the
     * registry's `apply`/`teardown`; if omitted, calls into `handler.export`
     * will fail with a missing-dependency error at use-time.
     *
     * Tests that exercise sync only (e.g. metadata round-trip) can omit this
     * argument and pass a stub via {@link handlers} to avoid wiring it.
     */
    exportRepo?: ProjectExportRepository,
    /**
     * Optional explicit handler registry. When provided, all CDM concerns are
     * delegated to this list; otherwise the default registry is built from the
     * injected services. Useful to add new handlers in tests or to swap a
     * single handler with a mock.
     */
    handlers?: ReadonlyArray<ICdmEntityHandler>
  ) {
    this.importRepo = importRepo;
    this.cache = cache;
    this.resourceTags = resourceTags;
    this.permissionTags = permissionTags;
    this.projectUsers = projectUsers;
    if (handlers) {
      this.handlers = handlers;
      this.entityBuilder = undefined;
    } else {
      const registry = createDefaultCdmRegistry({
        importRepo,
        exportRepo: exportRepo ?? createUnboundExportRepo(),
        roles,
        groups,
        roleGroups,
        rolePermissions,
        groupPermissions,
        userPermissions,
        userGroups,
        projectRoles,
        projectGroups,
        projectPermissions,
        projectRolePermissions,
        projectUserPermissions,
        projectUserGroups,
        projectResources,
        projectUsers,
        userRoles,
        apiKeys,
        projectUserApiKeys,
        tags,
        projectTags,
        roleTags,
        groupTags,
        userTags,
        resources,
        permissions,
        users,
        userAuthenticationMethods,
        userRepository,
        credentials,
        cdmImportTombstones,
      });
      this.handlers = registry.handlers;
      this.entityBuilder = registry.builder;
    }
  }

  /**
   * Post-commit cache invalidation for a successful sync. Mirrors what the
   * legacy synchronous handler used to do; lives on the service so the async
   * worker can call it without depending on transport-layer handlers.
   */
  public async invalidateCachesForImportResult(params: {
    scope: Scope;
    userIds: string[];
  }): Promise<void> {
    const cacheKey = `${params.scope.tenant}:${params.scope.id}`;
    await this.invalidateEntityCachesForScopeKey(cacheKey);

    const projectId = this.projectIdFromAccountOrOrgProjectScope(params.scope);
    const memberUserIds =
      projectId != null && projectId !== ''
        ? (await this.projectUsers.getProjectUsers({ projectId })).map((m) => m.userId)
        : [];
    const userIdsForCompositeCaches = new Set([...params.userIds, ...memberUserIds]);

    for (const userId of userIdsForCompositeCaches) {
      for (const relatedKey of this.projectUserRelatedScopeCacheKeys(params.scope, userId)) {
        await this.invalidateEntityCachesForScopeKey(relatedKey);
      }
    }

    for (const userId of params.userIds) {
      const pattern = `${AUTH_RESULT_CACHE_KEY_PREFIX}${userId}:*`;
      const keys = await this.cache.permissions.keys(pattern);
      for (const key of keys) {
        await this.cache.permissions.delete(key);
      }
    }
  }

  private projectIdFromAccountOrOrgProjectScope(scope: Scope): string | null {
    if (scope.tenant !== Tenant.AccountProject && scope.tenant !== Tenant.OrganizationProject) {
      return null;
    }
    const parts = scope.id.split(':');
    return parts[1] ?? null;
  }

  /**
   * {@link CacheHandler.createCacheKey} is `${tenant}:${scope.id}`. CDM jobs
   * run under {@link Tenant.AccountProject} / {@link Tenant.OrganizationProject},
   * but list/detail UIs often query under {@link Tenant.AccountProjectUser} /
   * {@link Tenant.OrganizationProjectUser} or {@link Tenant.ProjectUser}. Those
   * caches must be cleared too or `getScopedApiKeyIds` keeps stale api key ids.
   */
  private projectUserRelatedScopeCacheKeys(scope: Scope, userId: string): string[] {
    const keys: string[] = [];
    const parts = scope.id.split(':');
    if (scope.tenant === Tenant.AccountProject) {
      const accountId = parts[0];
      const projectIdPart = parts[1];
      if (accountId && projectIdPart && userId) {
        keys.push(`${Tenant.AccountProjectUser}:${accountId}:${projectIdPart}:${userId}`);
        keys.push(`${Tenant.ProjectUser}:${projectIdPart}:${userId}`);
      }
    } else if (scope.tenant === Tenant.OrganizationProject) {
      const organizationId = parts[0];
      const projectIdPart = parts[1];
      if (organizationId && projectIdPart && userId) {
        keys.push(`${Tenant.OrganizationProjectUser}:${organizationId}:${projectIdPart}:${userId}`);
        keys.push(`${Tenant.ProjectUser}:${projectIdPart}:${userId}`);
      }
    }
    return keys;
  }

  private async invalidateEntityCachesForScopeKey(cacheKey: string): Promise<void> {
    await Promise.all([
      this.cache.permissions.delete(cacheKey),
      this.cache.roles.delete(cacheKey),
      this.cache.groups.delete(cacheKey),
      this.cache.users.delete(cacheKey),
      this.cache.resources.delete(cacheKey),
      this.cache.tags.delete(cacheKey),
      this.cache.apiKeys.delete(cacheKey),
    ]);
  }

  public async importProjectCdm(
    params: {
      projectId: string;
      scope: Scope;
      input: CdmDocumentInput;
    },
    transaction: unknown
  ): Promise<SyncProjectResult> {
    return runWithEventSuppression(() => this.applyProjectCdmImport(params, transaction));
  }

  public listCdmProjectUserApiKeysForReplace(projectId: string, transaction?: unknown) {
    return this.importRepo.listCdmProjectUserApiKeysForReplace(
      projectId,
      transaction as Transaction | undefined
    );
  }

  private async applyProjectCdmImport(
    params: {
      projectId: string;
      scope: Scope;
      input: CdmDocumentInput;
    },
    transaction: unknown
  ): Promise<SyncProjectResult> {
    const tx = transaction as Transaction;
    const { projectId, scope, input } = params;
    this.entityBuilder?.resetPivotMemo();
    this.assertProjectScope(scope);
    const scopeProjectId = this.projectIdFromScope(scope);
    if (scopeProjectId !== projectId) {
      throw new ValidationError(
        'scope id must contain the same projectId as the projectId argument'
      );
    }
    // Legacy entries are picked from the original input and removed after the id pre-pass:
    // that pre-pass reports positions, which must keep pointing at the document the caller sent.
    // It only touches `findBy: id` entries and a legacy entry is `findBy: key`, so the two
    // never act on the same entry.
    const legacyIndices = new Set(
      input.users.flatMap((u, index) => (isLegacyExportUserEntry(u) ? [index] : []))
    );
    const { input: keyedInput, usersKeyedFromUnknownId } = await this.keyUnknownUserIds(input, tx);
    const usersSkippedLegacyExportEntry = legacyIndices.size;
    const resolvedInput: CdmDocumentInput =
      legacyIndices.size === 0
        ? keyedInput
        : { ...keyedInput, users: keyedInput.users.filter((_, i) => !legacyIndices.has(i)) };
    const expanded = expandCdmSyncInput(resolvedInput);
    if (expanded.version !== 1) {
      throw new ValidationError('Unsupported version; only 1 is allowed');
    }

    // Before the per-entity handlers: they read `condition`/`metadata` through
    // `as Record<string, unknown>`, which only holds once this has run.
    validateCdmJsonFields(expanded);

    for (const handler of this.handlers) {
      const slice = this.sliceForHandler(expanded, handler);
      handler.validateInput(slice);
    }

    this.validateCdmUserReferences(expanded);

    if (expanded.mode?.strategy === CdmModeStrategy.Replace) {
      const existingCdmProjectUserApiKeyIds =
        await this.importRepo.listCdmProjectUserApiKeyIdsForProject(projectId, tx);
      const incomingProjectUserApiKeyCount = expanded.projectUserApiKeys?.length ?? 0;
      if (existingCdmProjectUserApiKeyIds.length > 0 && incomingProjectUserApiKeyCount === 0) {
        throw new ValidationError(
          'Replace CDM sync would delete all CDM-managed project user API keys without creating replacements. ' +
            'The document has no users[].apiKeys entries with a BYOK clientSecret (exported JSON omits secrets). ' +
            'Merge each key’s clientSecret into the document before importing, or remove existing keys first if you intend to clear them.'
        );
      }
    }

    const allRefs: CdmPermissionRefSpec[] = [];
    for (const handler of this.handlers) {
      const slice = this.sliceForHandler(expanded, handler);
      const refs = handler.collectPermissionRefs(slice);
      for (const r of refs) allRefs.push(r);
    }
    const resolvedByKey = await resolveAllPermissionRefs(this.importRepo, allRefs, projectId, tx);

    const result: SyncProjectResult = {
      projectId,
      importId: expanded.id ?? null,
      rolesCreated: 0,
      groupsCreated: 0,
      roleGroupsLinked: 0,
      groupPermissionsLinked: 0,
      projectRolesLinked: 0,
      projectGroupsLinked: 0,
      projectPermissionsLinked: 0,
      projectResourcesLinked: 0,
      projectUsersEnsured: 0,
      usersCreated: 0,
      userRolesAssigned: 0,
      projectUserApiKeysCreated: 0,
      projectUserApiKeysUnchanged: 0,
      projectUserApiKeysRotated: 0,
      projectUserApiKeysDeleted: 0,
      projectUserApiKeysSkippedNoSecret: 0,
      passwordsImported: 0,
      passwordsUpdated: 0,
      passwordsUnchanged: 0,
      passwordsSkippedExisting: 0,
      usersSkippedTombstoned: 0,
      usersKeyedFromUnknownId,
      usersSkippedLegacyExportEntry,
      catalogRowsBoundBySlug: 0,
      usersRenamed: 0,
      projectDisplayNamesUpdated: 0,
      tagsCreated: 0,
      rolesUpdated: 0,
      groupsUpdated: 0,
      tagsUpdated: 0,
      resourcesUpdated: 0,
      permissionsUpdated: 0,
      projectUserApiKeysUpdated: 0,
      projectTagsLinked: 0,
      roleTagsLinked: 0,
      groupTagsLinked: 0,
      userTagsLinked: 0,
      resourcesCreated: 0,
      permissionsCreated: 0,
      warnings: [...expanded.warnings],
    };
    if (usersKeyedFromUnknownId > 0) {
      result.warnings.push(
        `users: ${usersKeyedFromUnknownId} findBy id reference(s) name no user on this instance; imported as keyed users under the same value`
      );
    }

    if (usersSkippedLegacyExportEntry > 0) {
      result.warnings.push(
        `users: ${usersSkippedLegacyExportEntry} entries from an older export (generated key, no assignments) were skipped`
      );
    }

    const produced: CdmProducedRefs = {
      roleIdsByKey: new Map<string, string>(),
      tagIds: new Map<string, string>(),
      resourceIds: new Map<string, string>(),
      permissionIds: new Map<string, string>(),
      userIds: new Map<string, string>(),
      userNamesByKey: new Map<string, string>(),
      groupIdsByKey: new Map<string, string>(),
    };

    const documentGroupsByKey = new Map(
      (expanded.groups ?? [])
        .filter((g) => typeof g.key === 'string' && g.key.trim() !== '')
        .map((g) => [g.key.trim(), g])
    );

    if (expanded.mode?.strategy === CdmModeStrategy.Replace) {
      if (expanded.mode.confirmDestructive !== true) {
        throw new ValidationError(
          'mode.confirmDestructive must be true when mode.strategy is replace'
        );
      }
      this.importRepo.resetStaggerSoftDeleteEpoch();
      for (const handler of this.handlers) {
        await handler.teardown({ projectId, scope, tx });
      }
    }

    const assignmentUserIds = new Set<string>();
    for (const ua of expanded.userAssignments ?? []) {
      if (ua.userId != null && ua.userId !== '') {
        assignmentUserIds.add(ua.userId);
      }
    }

    const applyCtx: CdmApplyContext = {
      projectId,
      scope,
      tx,
      lookupResolvedRef: (ref) => this.lookupRef(ref, resolvedByKey, produced),
      result,
      produced,
      documentGroupsByKey,
      assignmentUserIds,
      skippedUserKeys: new Set<string>(),
      modeStrategy: expanded.mode?.strategy ?? CdmModeStrategy.Merge,
      onConflict: expanded.mode?.onConflict ?? null,
      skippedRowIds: new Set<string>(),
    };

    for (const handler of this.handlers) {
      const slice = this.sliceForHandler(expanded, handler);
      await handler.apply(applyCtx, slice);
    }

    // After every handler's `apply`: work that needs what the others produced (a password
    // needs the project membership the assignment step creates). Same transaction.
    for (const handler of this.handlers) {
      if (handler.postApply) {
        await handler.postApply(applyCtx, this.sliceForHandler(expanded, handler));
      }
    }

    await this.linkResourceAndPermissionTagPivots(expanded, applyCtx, tx);

    return result;
  }

  /**
   * An export names a user without this project's import marker by id. On another instance
   * that id exists nowhere, and the import would fail deep in apply with a bare "User not
   * found". So one batched lookup sorts the `findBy: id` entries: a live id is left alone
   * (the same instance imports as before), an id with no row is rewritten to a keyed user
   * under the same value on a copy (the keyed path creates it once and reuses it through its
   * import marker), and a soft-deleted id is refused before anything is written. Messages
   * name the position, never the id.
   */
  private async keyUnknownUserIds(
    input: CdmDocumentInput,
    tx: Transaction
  ): Promise<{ input: CdmDocumentInput; usersKeyedFromUnknownId: number }> {
    const idEntries = input.users
      .map((u, index) => ({ u, index }))
      .filter(({ u }) => u.key.findBy === CdmFindBy.Id);
    if (idEntries.length === 0) {
      return { input, usersKeyedFromUnknownId: 0 };
    }

    const { live, softDeleted } = await this.importRepo.classifyUserIds(
      idEntries.map(({ u }) => u.key.value),
      tx
    );
    const unknown: number[] = [];
    for (const { u, index } of idEntries) {
      const id = u.key.value.toLowerCase();
      if (softDeleted.has(id)) {
        throw new ValidationError(`users[${index}]: findBy id names a deleted user`);
      }
      if (!live.has(id)) {
        unknown.push(index);
      }
    }
    if (unknown.length === 0) {
      return { input, usersKeyedFromUnknownId: 0 };
    }

    // A keyed entry with the same value would merge with the rewritten one: refuse instead.
    const keyedValues = new Set(
      input.users
        .filter((u) => u.key.findBy == null || u.key.findBy === CdmFindBy.Key)
        .map((u) => u.key.value)
    );
    for (const index of unknown) {
      if (keyedValues.has(input.users[index].key.value)) {
        throw new ValidationError(
          `users[${index}]: findBy id names no user on this instance and another entry already uses the same value as its key`
        );
      }
    }

    const rewritten = new Set(unknown);
    return {
      input: {
        ...input,
        users: input.users.map((u, index) =>
          rewritten.has(index) ? { ...u, key: { ...u.key, findBy: CdmFindBy.Key } } : u
        ),
      },
      usersKeyedFromUnknownId: unknown.length,
    };
  }

  /**
   * Links the tags a document names on its resources and permissions, additively and through
   * {@link syncTagPivots}: a pivot the row lacks is added, a primary flag that differs is set, a
   * tag the document does not list stays. A row a merge skipped (`onConflict: skip`) is left alone.
   */
  private async linkResourceAndPermissionTagPivots(
    expanded: ExpandedCdmSyncPayload,
    ctx: CdmApplyContext,
    tx: Transaction
  ): Promise<void> {
    const { produced } = ctx;
    const resourcePort: CdmTagPivotPort = {
      add: async (resourceId, tagId, isPrimary) => {
        await this.resourceTags.addResourceTag({ resourceId, tagId, isPrimary }, tx);
      },
      setPrimary: async (resourceId, tagId, isPrimary) => {
        await this.resourceTags.updateResourceTag({ resourceId, tagId, isPrimary }, tx);
      },
    };
    const permissionPort: CdmTagPivotPort = {
      add: async (permissionId, tagId, isPrimary) => {
        await this.permissionTags.addPermissionTag({ permissionId, tagId, isPrimary }, tx);
      },
      setPrimary: async (permissionId, tagId, isPrimary) => {
        await this.permissionTags.updatePermissionTag({ permissionId, tagId, isPrimary }, tx);
      },
    };
    const desiredTags = (
      owner: string,
      tags: readonly string[] | null | undefined,
      primaryTag: string | null | undefined
    ) =>
      (tags ?? [])
        .filter((t): t is string => typeof t === 'string' && t.trim() !== '')
        .map((t) => t.trim())
        .map((tk) => {
          const tagId = produced.tagIds.get(tk);
          if (!tagId) {
            throw new ValidationError(`${owner}: unknown tagKey '${tk}'`);
          }
          return { tagId, isPrimary: tk === (primaryTag?.trim() ?? '') };
        });

    // Owners with tags in the document, and what they carry already, in one query per kind.
    const resourceWork: Array<{ id: string; desired: ReturnType<typeof desiredTags> }> = [];
    for (const row of expanded.resources) {
      const r = row as ResourceCdmInput;
      const key = r.key?.trim() ?? '';
      const resourceId = produced.resourceIds.get(key);
      if (!resourceId || ctx.skippedRowIds?.has(resourceId)) continue;
      const desired = desiredTags(`resources[${key}]`, r.tags, r.primaryTag);
      if (desired.length > 0) resourceWork.push({ id: resourceId, desired });
    }
    if (resourceWork.length > 0) {
      const existing = await this.resourceTags.getResourceTagsByResourceIds(
        resourceWork.map((w) => w.id),
        tx
      );
      for (const w of resourceWork) {
        await syncTagPivots(
          resourcePort,
          w.id,
          w.desired,
          existing.filter((e) => e.resourceId === w.id)
        );
      }
    }
    const permissionWork: Array<{ id: string; desired: ReturnType<typeof desiredTags> }> = [];
    for (const row of expanded.permissions) {
      const p = row as PermissionCdmInput;
      const key = p.key?.trim() ?? '';
      const permissionId = produced.permissionIds.get(key);
      if (!permissionId || ctx.skippedRowIds?.has(permissionId)) continue;
      const desired = desiredTags(`permissions[${key}]`, p.tags, p.primaryTag);
      if (desired.length > 0) permissionWork.push({ id: permissionId, desired });
    }
    if (permissionWork.length > 0) {
      const existing = await this.permissionTags.getPermissionTagsByPermissionIds(
        permissionWork.map((w) => w.id),
        tx
      );
      for (const w of permissionWork) {
        await syncTagPivots(
          permissionPort,
          w.id,
          w.desired,
          existing.filter((e) => e.permissionId === w.id)
        );
      }
    }
  }

  private sliceForHandler(
    expanded: ExpandedCdmSyncPayload,
    handler: ICdmEntityHandler
  ): readonly unknown[] {
    const value = (expanded as unknown as Record<string, unknown>)[handler.inputKey];
    return Array.isArray(value) ? (value as readonly unknown[]) : [];
  }

  private lookupRef(
    ref: CdmPermissionRefSpec,
    resolved: Map<string, ResolvedCdmPermission>,
    produced: CdmProducedRefs
  ): ResolvedCdmPermission {
    if (ref.permissionKey != null && ref.permissionKey !== '') {
      const id = produced.permissionIds.get(ref.permissionKey);
      if (id) {
        return { id, resourceId: null };
      }
      throw new ValidationError(
        `permissionKey "${ref.permissionKey}" did not match any permission in the CDM document`
      );
    }
    const key = refDedupKey(ref);
    const v = resolved.get(key);
    if (!v) {
      throw new ValidationError('Internal: missing resolved permission for ref');
    }
    return v;
  }

  private assertProjectScope(scope: Scope): void {
    if (scope.tenant !== Tenant.AccountProject && scope.tenant !== Tenant.OrganizationProject) {
      throw new ValidationError(
        'importProjectCdm requires accountProject or organizationProject scope'
      );
    }
  }

  private projectIdFromScope(scope: Scope): string {
    const parts = scope.id.split(':');
    return parts[1] ?? '';
  }

  /**
   * Cross-field validation for expanded user assignments and API keys vs provisioned users.
   */
  private validateCdmUserReferences(expanded: ExpandedCdmSyncPayload): void {
    const provisionKeys = new Set(expanded.provisionedUsers.map((p) => p.externalKey));
    const assignmentSeen = new Set<string>();
    for (const ua of expanded.userAssignments ?? []) {
      const hasUid = ua.userId != null && ua.userId !== '';
      const hasKey = ua.userKey != null && ua.userKey !== '';
      if (hasUid === hasKey) {
        throw new ValidationError(
          'Each user entry requires exactly one of key.findBy id or a provision key'
        );
      }
      if (hasKey && !provisionKeys.has(ua.userKey!)) {
        throw new ValidationError(
          `users: unknown provision key '${ua.userKey}'; must match another user's key when not using id lookup`
        );
      }
      const dedupe = hasUid ? ua.userId! : `key:${ua.userKey}`;
      if (assignmentSeen.has(dedupe)) {
        throw new ValidationError(`Duplicate user entry for ${dedupe}`);
      }
      assignmentSeen.add(dedupe);
      if (ua.primaryUserTagKey != null && ua.primaryUserTagKey !== '') {
        const tags = ua.tagKeys ?? [];
        if (!tags.includes(ua.primaryUserTagKey)) {
          throw new ValidationError(
            `users: primaryTag '${ua.primaryUserTagKey}' must appear in tags`
          );
        }
      }
    }

    for (const row of expanded.projectUserApiKeys ?? []) {
      const hasUid = row.userId != null && row.userId !== '';
      const hasKey = row.userKey != null && row.userKey !== '';
      if (hasUid === hasKey) {
        throw new ValidationError(
          'Each apiKeys entry requires exactly one of userId or userKey on the parent user'
        );
      }
      if (hasKey && !provisionKeys.has(row.userKey!)) {
        throw new ValidationError(
          `apiKeys: unknown userKey '${row.userKey}'; parent user must be provisioned in the same document`
        );
      }
    }
  }
}

/**
 * Sentinel export repository used when callers construct the sync service
 * without wiring the read-side join repo. Every method throws — handlers'
 * `export(...)` paths surface a clear missing-dependency error instead of
 * silently using `undefined.db`.
 */
function createUnboundExportRepo(): ProjectExportRepository {
  const fail = () => {
    throw new ConfigurationError(
      'ProjectExportRepository was not provided to ProjectImportService; export(...) is unavailable in this configuration.'
    );
  };
  return new Proxy(Object.create(null) as ProjectExportRepository, {
    get: () => fail,
  });
}
