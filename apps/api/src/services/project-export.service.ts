import type {
  CdmExportContext,
  IApiKeyService,
  ICdmEntityHandler,
  ICdmImportTombstoneRepository,
  ICredentialService,
  IGroupPermissionService,
  IGroupService,
  IGroupTagService,
  IPermissionService,
  IProjectExportService,
  IProjectGroupService,
  IProjectPermissionService,
  IProjectResourceService,
  IProjectRolePermissionService,
  IProjectRoleService,
  IProjectTagService,
  IProjectUserApiKeyService,
  IProjectUserCredentialExportService,
  IProjectUserGroupService,
  IProjectUserPermissionService,
  IProjectUserService,
  IResourceService,
  IRoleGroupService,
  IRolePermissionService,
  IRoleService,
  IRoleTagService,
  ITagService,
  IUserAuthenticationMethodRepository,
  IUserAuthenticationMethodService,
  IUserGroupService,
  IUserPermissionService,
  IUserRepository,
  IUserRoleService,
  IUserService,
  IUserTagService,
} from '@grantjs/core';
import {
  CDM_EXPORT_SECTIONS,
  type CdmExportSection,
  type CdmHandlerInputKey,
  CdmModeStrategy,
  CdmOnConflict,
  CredentialKind,
  Scope,
  SyncProjectInput,
  Tenant,
} from '@grantjs/schema';

import { assembleExportedSyncProjectInput, createDefaultCdmEntities } from '@/lib/cdm';
import type { CdmExportedUserIdentity } from '@/lib/cdm/cdm-export-assemble.lib';
import {
  type CdmExportHandlerKey,
  exportHandlersForSections,
  restrictCdmExportToSections,
} from '@/lib/cdm/cdm-export-closure.lib';
import type {
  CdmProjectUserApiKeyInternal,
  CdmRoleTemplateInternal,
  CdmUserAssignmentInternal,
  CdmUserProvisionInternal,
} from '@/lib/cdm/cdm-internal.types';
import { ValidationError } from '@/lib/errors';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type { ProjectImportRepository } from '@/repositories/project-import.repository';

/** Users per address read: far below the bind-parameter limit. */
const EMAIL_READ_CHUNK = 5000;

/**
 * Whether a handler's export runs. A partial export reads the slices of every handler its
 * sections can reference (see {@link exportHandlersForSections}), then narrows the assembled
 * document to the sections asked for plus what they reference, so the result is self-contained.
 */
function exportHandlerIncluded(
  includeAll: boolean,
  needed: ReadonlySet<CdmExportHandlerKey>,
  include: Set<string>,
  key: CdmHandlerInputKey,
  includeUserApiKeys: boolean
): boolean {
  if (key === 'projectUserApiKeys') {
    if (includeAll) return includeUserApiKeys;
    return include.has('users') && includeUserApiKeys;
  }
  if (includeAll) return true;
  return needed.has(key as CdmExportHandlerKey);
}

export class ProjectExportService implements IProjectExportService {
  private readonly handlers: ReadonlyArray<ICdmEntityHandler>;
  private readonly exportRepo: ProjectExportRepository;

  constructor(
    importRepo: ProjectImportRepository,
    exportRepo: ProjectExportRepository,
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
    credentials: ICredentialService,
    cdmImportTombstones: ICdmImportTombstoneRepository,
    private readonly credentialExports: IProjectUserCredentialExportService,
    private readonly userAuthenticationMethodRepository: IUserAuthenticationMethodRepository,
    handlers?: ReadonlyArray<ICdmEntityHandler>
  ) {
    this.exportRepo = exportRepo;
    this.handlers =
      handlers ??
      createDefaultCdmEntities({
        importRepo,
        exportRepo,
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
  }

  public async exportProjectCdm(
    params: {
      projectId: string;
      scope: Scope;
      version?: number;
      cdmVersion?: number;
      sections?: readonly CdmExportSection[];
      /** Default true when omitted (sync rollback snapshot). */
      includeUserApiKeys?: boolean;
      /** Opt-in, default false. See {@link IProjectExportService}. */
      includeUserEmails?: boolean;
      /** Opt-in, default false; needs `includeUserEmails`. Audited, counts only. */
      includePasswordHashes?: boolean;
      syncJobId?: string;
      mode?: {
        strategy: 'merge' | 'replace';
        onConflict?: 'fail' | 'skip' | 'update' | null;
        confirmDestructive?: boolean;
      };
    },
    transaction?: unknown
  ): Promise<SyncProjectInput> {
    this.assertProjectScope(params.scope);
    const scopeProjectId = this.projectIdFromScope(params.scope);
    if (scopeProjectId !== params.projectId) {
      throw new ValidationError(
        'scope id must contain the same projectId as the projectId argument'
      );
    }
    const version = params.version ?? params.cdmVersion ?? 1;
    if (version !== 1) {
      throw new ValidationError('Unsupported version; only 1 is allowed');
    }
    // A hash is only ever importable for a person resolved by address, so it never travels alone.
    if (params.includePasswordHashes === true && params.includeUserEmails !== true) {
      throw new ValidationError('includePasswordHashes requires includeUserEmails');
    }

    const tx = transaction as Transaction | undefined;

    const documentId = await this.exportRepo.getProjectNameForCdmDocument(params.projectId, tx);

    const exportCtx: CdmExportContext = {
      projectId: params.projectId,
      scope: params.scope,
      tx,
    };

    const modeStrategy =
      params.mode?.strategy === 'replace' ? CdmModeStrategy.Replace : CdmModeStrategy.Merge;
    const onConflict = this.resolveExportOnConflict(params.mode?.onConflict);

    const result: SyncProjectInput = {
      version,
      id: documentId,
      mode: {
        strategy: modeStrategy,
        onConflict,
        confirmDestructive: params.mode?.confirmDestructive ?? false,
      },
      roles: [],
      users: [],
      groups: [],
      tags: [],
      resources: [],
      permissions: [],
    };

    const includeAll = params.sections == null || params.sections.length === 0;
    const include = includeAll
      ? new Set<string>(CDM_EXPORT_SECTIONS)
      : new Set<string>(params.sections);

    const includeUserApiKeys = params.includeUserApiKeys ?? true;
    const needed = exportHandlersForSections(include as Set<CdmExportSection>);

    const slices: Partial<Record<CdmHandlerInputKey, readonly unknown[]>> = {};

    for (const handler of this.handlers) {
      if (
        !exportHandlerIncluded(includeAll, needed, include, handler.inputKey, includeUserApiKeys)
      ) {
        continue;
      }
      slices[handler.inputKey] = await handler.export(exportCtx);
    }

    const roleTemplates = (slices.roleTemplates ?? []) as readonly CdmRoleTemplateInternal[];
    const userAssignments = (slices.userAssignments ?? []) as readonly CdmUserAssignmentInternal[];
    const projectUserApiKeys = (slices.projectUserApiKeys ??
      []) as readonly CdmProjectUserApiKeyInternal[];
    const provisionedUsers = (slices.provisionedUsers ?? []) as readonly CdmUserProvisionInternal[];

    const identities =
      params.includeUserEmails === true && include.has('users')
        ? await this.readUserIdentities(
            {
              projectId: params.projectId,
              syncJobId: params.syncJobId,
              includePasswordHashes: params.includePasswordHashes === true,
              userIds: [
                ...userAssignments.map((ua) => ua.exportUserId ?? ua.userId),
                ...provisionedUsers.map((p) => p.userId),
              ],
            },
            tx
          )
        : undefined;

    const complete = assembleExportedSyncProjectInput({
      identities,
      roleTemplates,
      userAssignments,
      projectUserApiKeys,
      provisionedUsers,
      resourcesSlice: (slices.resources ?? []) as NonNullable<SyncProjectInput['resources']>,
      permissionsSlice: (slices.permissions ?? []) as NonNullable<SyncProjectInput['permissions']>,
      tagsSlice: (slices.tags ?? []) as NonNullable<SyncProjectInput['tags']>,
    });
    const assembled = includeAll
      ? complete
      : restrictCdmExportToSections(complete, include as Set<CdmExportSection>);
    result.roles = assembled.roles;
    result.users = assembled.users;
    result.groups = assembled.groups;
    result.resources = assembled.resources;
    result.permissions = assembled.permissions;
    result.tags = assembled.tags;

    return result;
  }

  /**
   * The opt-in identities of the users this export names: the address of each one's live Email
   * method and, with `includePasswordHashes`, its project password credential.
   *
   * Hashes come from the one credential-export read (`IProjectUserCredentialExportService`),
   * which also writes the summary audit row (counts and kinds, never a hash or an address) in
   * this transaction: a failed audit write fails the export. Nothing here is logged.
   */
  private async readUserIdentities(
    params: {
      projectId: string;
      syncJobId?: string;
      includePasswordHashes: boolean;
      userIds: ReadonlyArray<string | null | undefined>;
    },
    tx: Transaction | undefined
  ): Promise<ReadonlyMap<string, CdmExportedUserIdentity>> {
    const userIds = [...new Set(params.userIds.filter((id): id is string => Boolean(id)))];
    const emails = new Map<string, string>();
    for (let start = 0; start < userIds.length; start += EMAIL_READ_CHUNK) {
      const found = await this.userAuthenticationMethodRepository.getEmailsByUserIds(
        userIds.slice(start, start + EMAIL_READ_CHUNK),
        tx
      );
      for (const [userId, email] of found) emails.set(userId, email);
    }

    const identities = new Map<string, CdmExportedUserIdentity>();
    for (const [userId, email] of emails) identities.set(userId, { email });

    if (params.includePasswordHashes) {
      const exported = await this.credentialExports.exportCredentials(
        {
          projectId: params.projectId,
          userIds: [...emails.keys()],
          kinds: [CredentialKind.Password],
          auditMetadata: {
            source: 'cdm-export',
            ...(params.syncJobId ? { syncJobId: params.syncJobId } : {}),
          },
        },
        tx
      );
      for (const entry of exported.users) {
        const identity = identities.get(entry.userId);
        if (identity && entry.password) {
          identity.password = { algorithm: 'bcrypt', hash: entry.password.hash };
        }
      }
    }
    return identities;
  }

  private resolveExportOnConflict(
    value: 'fail' | 'skip' | 'update' | null | undefined
  ): CdmOnConflict | null {
    if (value == null) return null;
    if (value === 'fail') return CdmOnConflict.Fail;
    if (value === 'skip') return CdmOnConflict.Skip;
    if (value === 'update') return CdmOnConflict.Update;
    return null;
  }

  private assertProjectScope(scope: Scope): void {
    if (scope.tenant !== Tenant.AccountProject && scope.tenant !== Tenant.OrganizationProject) {
      throw new ValidationError(
        'exportProjectCdm requires accountProject or organizationProject scope'
      );
    }
  }

  private projectIdFromScope(scope: Scope): string {
    return scope.id.split(':')[1] ?? '';
  }
}
