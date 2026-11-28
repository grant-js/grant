import { CdmFindBy, CdmModeStrategy, type Scope, Tenant } from '@grantjs/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CDM_IMPORT_METADATA_KEY, CDM_SOURCE_METADATA_KEY } from '@/constants/cdm-import.constants';
import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import { ProjectImportService } from '@/services/project-import.service';

const accountId = '10000000-0000-4000-8000-000000000020';
const projectId = '10000000-0000-4000-8000-000000000011';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };

/** Opaque keys so the expanded roleTemplates carry a permissionRef. */
const CDM_RES_KEY = 'cdm-res-metadata';
const CDM_PERM_KEY = 'cdm-perm-metadata';

describe('ProjectImportService CDM metadata', () => {
  const importRepo = {
    classifyUserIds: vi.fn(async (ids: string[]) => ({
      live: new Set(ids.map((i) => i.toLowerCase())),
      softDeleted: new Set<string>(),
    })),
    listCdmKeyedRows: vi.fn().mockResolvedValue([]),
    listUnmarkedProjectRows: vi.fn().mockResolvedValue([]),
    listCdmRoleIdsForProject: vi.fn().mockResolvedValue([]),
    listCdmGroupIdsForProject: vi.fn().mockResolvedValue([]),
    listCdmProjectUserApiKeyIdsForProject: vi.fn().mockResolvedValue([]),
    listCdmProjectUserApiKeysForReplace: vi.fn().mockResolvedValue([]),
    updateCdmProjectUserApiKeyMetadata: vi.fn().mockResolvedValue(undefined),
    listCdmTagIdsForProject: vi.fn().mockResolvedValue([]),
    bulkSoftDeleteCdmTags: vi.fn().mockResolvedValue(undefined),
    listCdmResourceIdsForProject: vi.fn().mockResolvedValue([]),
    bulkSoftDeleteCdmResources: vi.fn().mockResolvedValue(undefined),
    reviveCdmResourceAndProjectLinkForProject: vi.fn().mockResolvedValue(false),
    listCdmPermissionIdsForProject: vi.fn().mockResolvedValue([]),
    bulkSoftDeleteCdmPermissions: vi.fn().mockResolvedValue(undefined),
    resolvePermission: vi.fn().mockResolvedValue({ id: 'perm-1', resourceId: 'res-1' }),
  };
  const roles = { createRole: vi.fn(), deleteRole: vi.fn() };
  const groups = { createGroup: vi.fn(), deleteGroup: vi.fn() };
  const roleGroups = {
    getRoleGroups: vi.fn().mockResolvedValue([]),
    addRoleGroup: vi.fn(),
    removeRoleGroup: vi.fn(),
  };
  const rolePermissions = {
    getRolePermissions: vi.fn().mockResolvedValue([]),
    assignRolePermission: vi.fn(),
    revokeRolePermission: vi.fn(),
  };
  const groupPermissions = {
    getGroupPermissions: vi.fn().mockResolvedValue([]),
    addGroupPermission: vi.fn(),
    addGroupPermissionsForCdmImport: vi.fn().mockResolvedValue([]),
    removeGroupPermission: vi.fn(),
  };
  const userPermissions = {
    getUserPermissions: vi.fn().mockResolvedValue([]),
    assignUserPermission: vi.fn(),
    revokeUserPermission: vi.fn(),
  };
  const userGroups = {
    getUserGroups: vi.fn().mockResolvedValue([]),
    addUserGroup: vi.fn(),
    removeUserGroup: vi.fn(),
  };
  const projectUserGroups = {
    getProjectUserGroups: vi.fn().mockResolvedValue([]),
    addProjectUserGroup: vi.fn(),
    removeProjectUserGroup: vi.fn(),
  };
  const projectRoles = { addProjectRole: vi.fn(), removeProjectRole: vi.fn() };
  const projectGroups = { addProjectGroup: vi.fn(), removeProjectGroup: vi.fn() };
  const projectPermissions = {
    getProjectPermissions: vi.fn().mockResolvedValue([]),
    addProjectPermission: vi.fn(),
    addProjectPermissionsForCdmImport: vi.fn().mockResolvedValue([]),
  };
  const projectRolePermissions = {
    getProjectRolePermissions: vi.fn().mockResolvedValue([]),
    addProjectRolePermission: vi.fn(),
  };
  const projectUserPermissions = {
    getProjectUserPermissions: vi.fn().mockResolvedValue([]),
    addProjectUserPermission: vi.fn(),
  };
  const projectResources = {
    getProjectResources: vi.fn().mockResolvedValue([]),
    addProjectResource: vi.fn(),
    addProjectResourcesForCdmImport: vi.fn().mockResolvedValue([]),
  };
  const projectUsers = {
    addProjectUser: vi.fn(),
    mergeProjectUserCdmMetadata: vi.fn(),
    syncProjectUserSearchDocument: vi.fn().mockResolvedValue(undefined),
    getProjectUsers: vi.fn().mockResolvedValue([]),
    updateProjectUserProfile: vi.fn().mockResolvedValue({}),
  };
  const userRoles = {
    addUserRole: vi.fn(),
    addUserRolesForCdmImport: vi.fn().mockResolvedValue([]),
    removeUserRole: vi.fn(),
    getUserRoles: vi.fn(),
  };
  const apiKeys = {
    deleteApiKey: vi.fn(),
    deleteApiKeysForCdmImport: vi.fn(),
    createApiKeyForCdmImport: vi.fn(),
    createApiKeysForCdmImport: vi.fn().mockResolvedValue([]),
    rotateApiKeysForCdmImport: vi.fn(),
  };
  const projectUserApiKeys = {
    addProjectUserApiKey: vi.fn(),
    addProjectUserApiKeysForCdmImport: vi.fn().mockResolvedValue([]),
  };

  const cache = {
    permissions: { delete: vi.fn(), keys: vi.fn().mockResolvedValue([]) },
    roles: { delete: vi.fn() },
    groups: { delete: vi.fn() },
    users: { delete: vi.fn() },
    resources: { delete: vi.fn() },
    tags: { delete: vi.fn() },
    apiKeys: { delete: vi.fn() },
  };

  const tags = { createTag: vi.fn() };
  const projectTags = { addProjectTag: vi.fn() };
  const roleTags = { addRoleTag: vi.fn() };
  const groupTags = { addGroupTag: vi.fn() };
  const userTags = { addUserTag: vi.fn() };
  const resourcesService = { createResource: vi.fn() };
  const permissionsService = { createPermission: vi.fn() };
  const users = { createUser: vi.fn() };
  const userAuthenticationMethods = {
    getUserAuthenticationMethodByEmail: vi.fn().mockResolvedValue(null),
    createUserAuthenticationMethod: vi.fn(),
  };
  const userRepository = {
    findUserIdByCdmImport: vi.fn().mockResolvedValue(null),
    findLiveUserCdmMarkers: vi
      .fn()
      .mockResolvedValue({ globalMarker: null, membershipMarker: null }),
  };
  const resourceTags = { addResourceTag: vi.fn() };
  const permissionTags = { addPermissionTag: vi.fn() };

  function createService() {
    return new ProjectImportService(
      importRepo as never,
      roles as never,
      groups as never,
      roleGroups as never,
      rolePermissions as never,
      groupPermissions as never,
      userPermissions as never,
      userGroups as never,
      projectRoles as never,
      projectGroups as never,
      projectPermissions as never,
      projectRolePermissions as never,
      projectUserPermissions as never,
      projectUserGroups as never,
      projectResources as never,
      projectUsers as never,
      userRoles as never,
      apiKeys as never,
      projectUserApiKeys as never,
      cache as never,
      tags as never,
      projectTags as never,
      roleTags as never,
      groupTags as never,
      userTags as never,
      resourcesService as never,
      permissionsService as never,
      users as never,
      userAuthenticationMethods as never,
      userRepository as never,
      resourceTags as never,
      permissionTags as never,
      {} as never, // credentials: these documents carry no password
      {
        filterTombstoned: vi.fn().mockResolvedValue(new Set()),
        insertIgnoringDuplicates: vi.fn(),
      } as never
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
    projectUsers.getProjectUsers.mockResolvedValue([]);
    groups.createGroup.mockResolvedValue({ id: 'group-1' });
    roles.createRole.mockResolvedValue({ id: 'role-1' });
    resourcesService.createResource.mockResolvedValue({ id: 'imported-res-1', slug: 'documents' });
    permissionsService.createPermission.mockResolvedValue({ id: 'imported-perm-1' });
    roleGroups.addRoleGroup.mockResolvedValue({});
    projectGroups.addProjectGroup.mockResolvedValue({});
    projectRoles.addProjectRole.mockResolvedValue({});
    groupPermissions.addGroupPermission.mockResolvedValue({});
    projectPermissions.addProjectPermission.mockResolvedValue({});
    projectResources.addProjectResource.mockResolvedValue({});
    projectUsers.addProjectUser.mockResolvedValue({});
    userRoles.addUserRole.mockResolvedValue({});
    users.createUser.mockResolvedValue({ id: 'created-user-id' });
    userAuthenticationMethods.getUserAuthenticationMethodByEmail.mockResolvedValue(null);
    userAuthenticationMethods.createUserAuthenticationMethod.mockResolvedValue({});
    userRepository.findUserIdByCdmImport.mockResolvedValue(null);
  });

  it('merges template metadata into role create payload (direct permissions path)', async () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode: {
        strategy: CdmModeStrategy.Merge,
        onConflict: null,
        confirmDestructive: false,
      },
      roles: [
        {
          key: 'viewer',
          name: 'Viewer',
          permissions: [CDM_PERM_KEY],
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: { legacyRoleId: 'r-9' },
        },
      ],
      users: [],
      resources: [
        {
          key: CDM_RES_KEY,
          slug: 'documents',
          name: 'Documents',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: CDM_PERM_KEY,
          resource: CDM_RES_KEY,
          action: 'read',
          name: 'Documents:read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };

    const svc = createService();
    await svc.importProjectCdm({ projectId, scope, input }, {});

    expect(groups.createGroup).not.toHaveBeenCalled();
    expect(rolePermissions.assignRolePermission).toHaveBeenCalledTimes(1);

    expect(roles.createRole).toHaveBeenCalledTimes(1);
    const roleMeta = roles.createRole.mock.calls[0][0].metadata as Record<string, unknown>;
    expect(roleMeta[CDM_IMPORT_METADATA_KEY]).toMatchObject({
      projectId,
      kind: 'role',
      externalKey: 'viewer',
    });
    expect(roleMeta[CDM_SOURCE_METADATA_KEY]).toEqual({ legacyRoleId: 'r-9' });
  });

  it('calls mergeProjectUserCdmMetadata when user assignment includes metadata', async () => {
    const userId = '20000000-0000-4000-8000-000000000033';
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode: {
        strategy: CdmModeStrategy.Merge,
        onConflict: null,
        confirmDestructive: false,
      },
      roles: [
        {
          key: 'viewer',
          name: 'Viewer',
          permissions: [CDM_PERM_KEY],
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [
        {
          key: { value: userId, findBy: CdmFindBy.Id },
          name: 'Member',
          roles: ['viewer'],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: { legacyUserId: 'u-1' },
        },
      ],
      resources: [
        {
          key: CDM_RES_KEY,
          slug: 'documents',
          name: 'Documents',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: CDM_PERM_KEY,
          resource: CDM_RES_KEY,
          action: 'read',
          name: 'Documents:read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };

    const svc = createService();
    await svc.importProjectCdm({ projectId, scope, input }, {});

    expect(projectUsers.mergeProjectUserCdmMetadata).toHaveBeenCalledWith(
      {
        projectId,
        userId,
        importerMetadata: { legacyUserId: 'u-1' },
        userExternalKey: null,
      },
      {}
    );
  });

  it.each([
    ['reused identity', true],
    ['created identity', false],
  ])('marks the membership of an email user (%s) with its external key', async (_label, reused) => {
    if (reused) {
      userAuthenticationMethods.getUserAuthenticationMethodByEmail.mockResolvedValue({
        userId: 'existing-user-id',
        provider: 'email',
      });
    }
    const input = {
      version: 1,
      id: null,
      mode: { strategy: CdmModeStrategy.Merge, onConflict: null, confirmDestructive: false },
      roles: [
        {
          key: 'viewer',
          name: 'Viewer',
          permissions: [CDM_PERM_KEY],
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [
        {
          key: { value: 'User@Example.test', findBy: CdmFindBy.Email },
          name: 'Member',
          roles: ['viewer'],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: { legacyUserId: 'u-1' },
        },
      ],
      resources: [
        {
          key: CDM_RES_KEY,
          slug: 'documents',
          name: 'Documents',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: CDM_PERM_KEY,
          resource: CDM_RES_KEY,
          action: 'read',
          name: 'Documents:read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    } as CdmDocumentInput;

    await createService().importProjectCdm({ projectId, scope, input }, {});

    expect(projectUsers.mergeProjectUserCdmMetadata).toHaveBeenCalledWith(
      {
        projectId,
        userId: reused ? 'existing-user-id' : 'created-user-id',
        importerMetadata: { legacyUserId: 'u-1' },
        userExternalKey: 'user@example.test',
      },
      {}
    );
    // The global user of a reused identity is never rewritten by the import.
    expect(users.createUser).toHaveBeenCalledTimes(reused ? 0 : 1);
  });

  it('imports findBy=email users as unverified email identities and project members', async () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode: {
        strategy: CdmModeStrategy.Merge,
        onConflict: null,
        confirmDestructive: false,
      },
      roles: [
        {
          key: 'viewer',
          name: 'Viewer',
          permissions: [CDM_PERM_KEY],
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [
        {
          key: { value: ' Imported@Example.COM ', findBy: CdmFindBy.Email },
          name: 'Imported Member',
          roles: ['viewer'],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [
        {
          key: CDM_RES_KEY,
          slug: 'documents',
          name: 'Documents',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: CDM_PERM_KEY,
          resource: CDM_RES_KEY,
          action: 'read',
          name: 'Documents:read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };

    const svc = createService();
    const result = await svc.importProjectCdm({ projectId, scope, input }, {});

    // The global name is the one an e-mail sign-up gets, from the normalized address; the
    // document's name is the project's display name.
    expect(users.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'imported' }),
      {}
    );
    expect(userAuthenticationMethods.createUserAuthenticationMethod).toHaveBeenCalledWith(
      {
        userId: 'created-user-id',
        provider: 'email',
        providerId: 'imported@example.com',
        providerData: {},
        isVerified: false,
      },
      {}
    );
    expect(projectUsers.addProjectUser).toHaveBeenCalledWith(
      {
        projectId,
        userId: 'created-user-id',
      },
      {}
    );
    expect(result.usersCreated).toBe(1);
  });

  it('invalidateCachesForImportResult clears scoped entity caches including tags and API keys', async () => {
    const expectedKey = `${scope.tenant}:${scope.id}`;
    const svc = createService();
    await svc.invalidateCachesForImportResult({ scope, userIds: [] });

    expect(cache.permissions.delete).toHaveBeenCalledWith(expectedKey);
    expect(cache.tags.delete).toHaveBeenCalledWith(expectedKey);
    expect(cache.apiKeys.delete).toHaveBeenCalledWith(expectedKey);
  });

  it('invalidateCachesForImportResult clears AccountProjectUser and ProjectUser caches for each user id', async () => {
    const userId = '898d0272-0c07-4d9b-8461-6a0c0f3c926c';
    const accountProjectUserKey = `${Tenant.AccountProjectUser}:${accountId}:${projectId}:${userId}`;
    const projectUserKey = `${Tenant.ProjectUser}:${projectId}:${userId}`;
    const svc = createService();
    await svc.invalidateCachesForImportResult({ scope, userIds: [userId] });

    expect(cache.apiKeys.delete).toHaveBeenCalledWith(`${scope.tenant}:${scope.id}`);
    expect(cache.apiKeys.delete).toHaveBeenCalledWith(accountProjectUserKey);
    expect(cache.apiKeys.delete).toHaveBeenCalledWith(projectUserKey);
  });

  it('invalidateCachesForImportResult clears composite caches for every project user', async () => {
    projectUsers.getProjectUsers.mockResolvedValue([
      { userId: 'u-extra-1' },
      { userId: 'u-extra-2' },
    ]);
    const svc = createService();
    await svc.invalidateCachesForImportResult({ scope, userIds: [] });

    expect(projectUsers.getProjectUsers).toHaveBeenCalledWith({ projectId });
    expect(cache.groups.delete).toHaveBeenCalledWith(
      `${Tenant.AccountProjectUser}:${accountId}:${projectId}:u-extra-1`
    );
    expect(cache.groups.delete).toHaveBeenCalledWith(
      `${Tenant.AccountProjectUser}:${accountId}:${projectId}:u-extra-2`
    );
  });

  it('invalidateCachesForImportResult clears OrganizationProjectUser and ProjectUser caches for each user id', async () => {
    const organizationId = '30000000-0000-4000-8000-000000000030';
    const orgScope: Scope = {
      tenant: Tenant.OrganizationProject,
      id: `${organizationId}:${projectId}`,
    };
    const userId = '898d0272-0c07-4d9b-8461-6a0c0f3c926c';
    const organizationProjectUserKey = `${Tenant.OrganizationProjectUser}:${organizationId}:${projectId}:${userId}`;
    const projectUserKey = `${Tenant.ProjectUser}:${projectId}:${userId}`;
    const svc = createService();
    await svc.invalidateCachesForImportResult({ scope: orgScope, userIds: [userId] });

    expect(cache.apiKeys.delete).toHaveBeenCalledWith(`${orgScope.tenant}:${orgScope.id}`);
    expect(cache.apiKeys.delete).toHaveBeenCalledWith(organizationProjectUserKey);
    expect(cache.apiKeys.delete).toHaveBeenCalledWith(projectUserKey);
  });

  it('rejects Replace when the document omits users[].apiKeys but CDM-managed project user API keys still exist', async () => {
    importRepo.listCdmProjectUserApiKeyIdsForProject.mockResolvedValue([
      '40000000-0000-4000-8000-000000000001',
    ]);
    const userId = '20000000-0000-4000-8000-000000000033';
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode: {
        strategy: CdmModeStrategy.Replace,
        onConflict: null,
        confirmDestructive: true,
      },
      roles: [
        {
          key: 'viewer',
          name: 'Viewer',
          permissions: [CDM_PERM_KEY],
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [
        {
          key: { value: userId, findBy: CdmFindBy.Id },
          name: 'Member',
          roles: ['viewer'],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [
        {
          key: CDM_RES_KEY,
          slug: 'documents',
          name: 'Documents',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: CDM_PERM_KEY,
          resource: CDM_RES_KEY,
          action: 'read',
          name: 'Documents:read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };

    const svc = createService();
    await expect(svc.importProjectCdm({ projectId, scope, input }, {})).rejects.toThrow(
      /project user API keys without creating replacements/
    );
    expect(apiKeys.deleteApiKey).not.toHaveBeenCalled();
  });
});
