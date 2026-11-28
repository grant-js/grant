import type {
  IApiKeyService,
  ICdmEntityHandler,
  ICdmImportTombstoneRepository,
  ICredentialService,
  IGroupPermissionService,
  IGroupService,
  IGroupTagService,
  IPermissionService,
  IProjectGroupService,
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

import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type { ProjectImportRepository } from '@/repositories/project-import.repository';

import { CdmEntityBuilder } from './cdm-entity-builder';
import { CdmMergeSupport } from './cdm-merge-links.lib';
import { PermissionCdmEntity } from './entities/permission.cdm-entity';
import { ProjectUserApiKeyCdmEntity } from './entities/project-user-api-key.cdm-entity';
import { ResourceCdmEntity } from './entities/resource.cdm-entity';
import { RoleTemplateCdmEntity } from './entities/role-template.cdm-entity';
import { TagCdmEntity } from './entities/tag.cdm-entity';
import { UserAssignmentCdmEntity } from './entities/user-assignment.cdm-entity';
import { UserProvisionCdmEntity } from './entities/user-provision.cdm-entity';

export interface CdmEntityRegistryDeps {
  importRepo: ProjectImportRepository;
  exportRepo: ProjectExportRepository;
  roles: IRoleService;
  groups: IGroupService;
  roleGroups: IRoleGroupService;
  rolePermissions: IRolePermissionService;
  groupPermissions: IGroupPermissionService;
  userPermissions: IUserPermissionService;
  userGroups: IUserGroupService;
  projectRoles: IProjectRoleService;
  projectGroups: IProjectGroupService;
  projectPermissions: IProjectPermissionService;
  projectRolePermissions: IProjectRolePermissionService;
  projectUserPermissions: IProjectUserPermissionService;
  projectUserGroups: IProjectUserGroupService;
  projectResources: IProjectResourceService;
  projectUsers: IProjectUserService;
  userRoles: IUserRoleService;
  apiKeys: IApiKeyService;
  projectUserApiKeys: IProjectUserApiKeyService;
  tags: ITagService;
  projectTags: IProjectTagService;
  roleTags: IRoleTagService;
  groupTags: IGroupTagService;
  userTags: IUserTagService;
  resources: IResourceService;
  permissions: IPermissionService;
  users: IUserService;
  userAuthenticationMethods: IUserAuthenticationMethodService;
  userRepository: IUserRepository;
  credentials: ICredentialService;
  cdmImportTombstones: ICdmImportTombstoneRepository;
}

interface CdmEntityRegistry {
  handlers: ReadonlyArray<ICdmEntityHandler>;
  builder: CdmEntityBuilder;
}

export function createDefaultCdmRegistry(deps: CdmEntityRegistryDeps): CdmEntityRegistry {
  const builder = new CdmEntityBuilder(
    deps.importRepo,
    deps.roles,
    deps.groups,
    deps.roleGroups,
    deps.groupPermissions,
    deps.rolePermissions,
    deps.userPermissions,
    deps.projectRoles,
    deps.projectGroups,
    deps.projectPermissions,
    deps.projectRolePermissions,
    deps.projectUserPermissions,
    deps.projectResources,
    deps.userRoles,
    deps.userGroups,
    deps.projectUserGroups
  );

  const merge = new CdmMergeSupport({
    importRepo: deps.importRepo,
    roles: deps.roles,
    groups: deps.groups,
    roleGroups: deps.roleGroups,
    rolePermissions: deps.rolePermissions,
    groupPermissions: deps.groupPermissions,
    projectRolePermissions: deps.projectRolePermissions,
    projectPermissions: deps.projectPermissions,
    projectResources: deps.projectResources,
  });

  const entities: ICdmEntityHandler[] = [
    new ResourceCdmEntity(deps.importRepo, deps.exportRepo, deps.resources, deps.projectResources),
    new PermissionCdmEntity(
      deps.importRepo,
      deps.exportRepo,
      deps.permissions,
      deps.projectPermissions,
      deps.resources
    ),
    new TagCdmEntity(deps.importRepo, deps.exportRepo, deps.tags, deps.projectTags),
    new RoleTemplateCdmEntity(
      deps.importRepo,
      deps.exportRepo,
      builder,
      deps.roleTags,
      deps.groupTags,
      deps.roleGroups,
      merge
    ),
    new UserProvisionCdmEntity(
      deps.exportRepo,
      deps.users,
      deps.userAuthenticationMethods,
      deps.userRepository,
      deps.projectUsers,
      deps.credentials,
      deps.cdmImportTombstones
    ),
    new UserAssignmentCdmEntity(
      deps.exportRepo,
      builder,
      deps.projectUsers,
      deps.userRoles,
      deps.userTags,
      deps.groupTags,
      merge
    ),
    new ProjectUserApiKeyCdmEntity(
      deps.importRepo,
      deps.exportRepo,
      deps.apiKeys,
      deps.projectUserApiKeys
    ),
  ];

  entities.sort((a, b) => a.order - b.order);
  return { handlers: Object.freeze(entities), builder };
}

export function createDefaultCdmEntities(
  deps: CdmEntityRegistryDeps
): ReadonlyArray<ICdmEntityHandler> {
  return createDefaultCdmRegistry(deps).handlers;
}
