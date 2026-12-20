import type { Grant, IOAuthProviderService, ITransactionalConnection } from '@grantjs/core';
import { UserAuthenticationMethodProvider } from '@grantjs/schema';

import { IEntityCacheAdapter } from '@/lib/cache';
import { getJobAdapter } from '@/lib/jobs';
import type { Transaction } from '@/lib/transaction-manager.lib';
import { Services } from '@/services';

import { ApiKeysHandler } from './api-keys.handler';
import { AuthHandler } from './auth.handler';
import { GroupHandler } from './groups.handler';
import { MeHandler } from './me.handler';
import { OAuthHandler } from './oauth.handler';
import { OrganizationInvitationsHandler } from './organization-invitations.handler';
import { OrganizationMembersHandler } from './organization-members.handler';
import { OrganizationHandler } from './organizations.handler';
import { PermissionHandler } from './permissions.handler';
import { ProjectAppsHandler } from './project-apps.handler';
import { ProjectOAuthHandler } from './project-oauth.handler';
import { ProjectOAuthConnectionsHandler } from './project-oauth-connections.handler';
import { ProjectPasswordResetHandler } from './project-password-reset.handler';
import { ProjectHandler } from './projects.handler';
import { ResourceHandler } from './resources.handler';
import { RoleHandler } from './roles.handler';
import { SigningKeysHandler } from './signing-keys.handler';
import { TagHandler } from './tags.handler';
import { UserHandler } from './users.handler';
import { WebhookSubscriptionsHandler } from './webhook-subscriptions.handler';

export type Handlers = ReturnType<typeof createHandlers>;

export type CreateHandlersOptions = {
  /** When set (scoped RLS requests), defer enqueue until after DB commit. */
  scheduleAfterCommit?: (fn: () => void | Promise<void>) => void;
};

export function createHandlers(
  cache: IEntityCacheAdapter,
  services: Services,
  db: ITransactionalConnection<Transaction>,
  grant: Grant,
  options?: CreateHandlersOptions
) {
  const userHandler = new UserHandler(
    services.userTags,
    services.users,
    services.organizationUsers,
    services.projectUsers,
    services.userRoles,
    services.userGroups,
    services.userPermissions,
    services.projectUserPermissions,
    services.projectUserGroups,
    services.projectGroups,
    services.projectPermissions,
    services.userAuthenticationMethods,
    services.fileStorage,
    cache,
    services,
    db,
    services.auth,
    services.credentials,
    services.projectOAuthGrants,
    services.projectUserCredentialExports,
    services.email,
    services.projects,
    services.projectUserIdentityLink,
    options?.scheduleAfterCommit
  );
  const authHandler = new AuthHandler(
    services.userAuthenticationMethods,
    services.users,
    services.accounts,
    services.accountRoles,
    services.userRoles,
    services.userMfa,
    services.userSessions,
    services.email,
    services.auth,
    services.organizationInvitations,
    services.credentials,
    services.credentialSignInLockouts,
    cache,
    services,
    db,
    services.organizationUsers,
    options?.scheduleAfterCommit
  );

  return {
    me: new MeHandler(
      services.me,
      services.accountRoles,
      services.userRoles,
      services.accounts,
      services.users,
      services.userAuthenticationMethods,
      services.userMfa,
      services.userSessions,
      services.fileStorage,
      services.email,
      services.organizationUsers,
      services.projectUsers,
      services.auth,
      services.notifications,
      services.events,
      services.credentials,
      cache,
      services,
      db,
      options?.scheduleAfterCommit
    ),
    apiKeys: new ApiKeysHandler(
      services.apiKeys,
      services.accountProjectApiKeys,
      services.organizationProjectApiKeys,
      services.projectUserApiKeys,
      services.apiKeyAttenuation,
      services.apiKeyPermissions,
      services.roles,
      services.permissions,
      cache,
      services,
      db
    ),
    signingKeys: new SigningKeysHandler(services.signingKeys, cache, services, db),
    webhookSubscriptions: new WebhookSubscriptionsHandler(
      services.webhookSubscriptions,
      cache,
      services,
      db,
      options?.scheduleAfterCommit
    ),
    auth: authHandler,
    projectOAuth: new ProjectOAuthHandler(
      services.projectApps,
      services.projects,
      services.projectPermissions,
      services.projectUsers,
      services.userRoles,
      services.accountProjects,
      services.organizationProjects,
      services.accounts,
      services.organizationUsers,
      authHandler,
      services.githubOAuth,
      services.googleOAuth,
      services.projectOAuthConnections,
      grant,
      cache,
      services.email,
      services.users,
      services.userAuthenticationMethods,
      userHandler,
      services.projectOAuthGrants,
      services.credentials,
      services.credentialSignInLockouts,
      services.userMfa
    ),
    projectPasswordReset: new ProjectPasswordResetHandler(
      services.projectApps,
      services.projectUsers,
      services.userAuthenticationMethods,
      services.credentials,
      services.credentialLockouts,
      services.projectPasswordResets,
      services.projectOAuthGrants,
      services.email,
      cache,
      db
    ),
    groups: new GroupHandler(
      services.groupTags,
      services.groups,
      services.organizationGroups,
      services.projectGroups,
      services.groupPermissions,
      services.roleGroups,
      services.userGroups,
      cache,
      services,
      db
    ),
    oauth: new OAuthHandler(
      new Map<UserAuthenticationMethodProvider, IOAuthProviderService>([
        [UserAuthenticationMethodProvider.Github, services.githubOAuth],
        [UserAuthenticationMethodProvider.Google, services.googleOAuth],
      ]),
      services.oauthState,
      services.userAuthenticationMethods,
      cache,
      services,
      db
    ),
    organizationInvitations: new OrganizationInvitationsHandler(
      services.organizationInvitations,
      services.userAuthenticationMethods,
      services.organizationRoles,
      services.organizations,
      services.users,
      services.roles,
      services.email,
      services.accounts,
      services.organizationUsers,
      services.userRoles,
      services.auth,
      services.accountRoles,
      services.credentials,
      db
    ),
    organizationMembers: new OrganizationMembersHandler(
      services.organizationMembers,
      cache,
      services,
      db
    ),
    organizations: new OrganizationHandler(
      services.organizations,
      services.organizationRoles,
      services.organizationUsers,
      services.userRoles,
      services.organizationProjects,
      services.organizationGroups,
      services.organizationPermissions,
      services.organizationTags,
      services.fileStorage,
      cache,
      services,
      db,
      options?.scheduleAfterCommit
    ),
    permissions: new PermissionHandler(
      services.permissionTags,
      services.permissions,
      services.organizationPermissions,
      services.projectPermissions,
      services.groupPermissions,
      services.rolePermissions,
      services.userPermissions,
      cache,
      services,
      db
    ),
    projects: new ProjectHandler(
      services.organizationProjectTags,
      services.accountProjectTags,
      services.projects,
      services.accountProjects,
      services.organizationProjects,
      services.projectTags,
      services.projectPermissions,
      services.projectGroups,
      services.projectRoles,
      services.projectUsers,
      services.projectSyncJobs,
      getJobAdapter(),
      cache,
      services,
      db,
      services.fileStorage,
      options?.scheduleAfterCommit
    ),
    projectApps: new ProjectAppsHandler(
      services.projectApps,
      services.projectAppTags,
      cache,
      services,
      db,
      services.fileStorage
    ),
    projectOAuthConnections: new ProjectOAuthConnectionsHandler(
      services.projectOAuthConnections,
      cache,
      services,
      db
    ),
    resources: new ResourceHandler(
      services.resourceTags,
      services.resources,
      services.projectResources,
      services.permissions,
      services.permissionTags,
      services.groupPermissions,
      services.organizationPermissions,
      services.projectPermissions,
      cache,
      services,
      db
    ),
    roles: new RoleHandler(
      services.roleTags,
      services.roles,
      services.organizationRoles,
      services.projectRoles,
      services.roleGroups,
      services.rolePermissions,
      services.projectRolePermissions,
      services.projectPermissions,
      services.userRoles,
      cache,
      services,
      db
    ),
    tags: new TagHandler(
      services.tags,
      services.accountTags,
      services.organizationTags,
      services.projectTags,
      services.userTags,
      services.roleTags,
      services.groupTags,
      services.permissionTags,
      services.resourceTags,
      cache,
      services,
      db
    ),
    users: userHandler,
  };
}
