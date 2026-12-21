export type EntitySegment =
  | 'roles'
  | 'groups'
  | 'permissions'
  | 'users'
  | 'resources'
  | 'apps'
  | 'webhooks'
  | 'api-keys'
  | 'projects'
  | 'organizations'
  | 'import-export';

interface EntityDetailUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId?: string;
  entitySegment: EntitySegment;
  entityId: string;
}

export function getEntityDetailUrl({
  organizationId,
  accountId,
  projectId,
  entitySegment,
  entityId,
}: EntityDetailUrlParams): string {
  // An organization's page is its list of projects: it has no page of its own.
  if (entitySegment === 'organizations') {
    return `/dashboard/organizations/${entityId}/projects`;
  }

  if (projectId && entitySegment !== 'projects') {
    if (organizationId) {
      return `/dashboard/organizations/${organizationId}/projects/${projectId}/${entitySegment}/${entityId}`;
    }
    if (accountId) {
      return `/dashboard/accounts/${accountId}/projects/${projectId}/${entitySegment}/${entityId}`;
    }
  }

  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/${entitySegment}/${entityId}`;
  }
  if (accountId) {
    return `/dashboard/accounts/${accountId}/${entitySegment}/${entityId}`;
  }

  throw new Error('Invalid scope for entity detail URL');
}

interface EntityCreateUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId?: string;
  entitySegment: EntitySegment;
}

export function getEntityCreateUrl({
  organizationId,
  accountId,
  projectId,
  entitySegment,
}: EntityCreateUrlParams): string {
  if (projectId) {
    if (organizationId) {
      return `/dashboard/organizations/${organizationId}/projects/${projectId}/${entitySegment}/new`;
    }
    if (accountId) {
      return `/dashboard/accounts/${accountId}/projects/${projectId}/${entitySegment}/new`;
    }
  }

  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/${entitySegment}/new`;
  }

  throw new Error('Invalid scope for entity create URL');
}

interface ProjectAppTestUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId: string;
  appId: string;
}

export function getProjectAppTestUrl({
  organizationId,
  accountId,
  projectId,
  appId,
}: ProjectAppTestUrlParams): string {
  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/projects/${projectId}/apps/${appId}/test`;
  }
  if (accountId) {
    return `/dashboard/accounts/${accountId}/projects/${projectId}/apps/${appId}/test`;
  }
  throw new Error('Invalid scope for project app test URL');
}

interface ProjectSyncJobDetailUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId: string;
  jobId: string;
}

export function getProjectImportExportListUrl({
  organizationId,
  accountId,
  projectId,
}: Omit<ProjectSyncJobDetailUrlParams, 'jobId'>): string {
  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/projects/${projectId}/import-export`;
  }
  if (accountId) {
    return `/dashboard/accounts/${accountId}/projects/${projectId}/import-export`;
  }
  throw new Error('Invalid scope for project import/export list URL');
}

interface WebhookDetailUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId: string;
  subscriptionId: string;
}

export function getWebhookDetailUrl({
  organizationId,
  accountId,
  projectId,
  subscriptionId,
}: WebhookDetailUrlParams): string {
  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/projects/${projectId}/webhooks/${subscriptionId}`;
  }
  if (accountId) {
    return `/dashboard/accounts/${accountId}/projects/${projectId}/webhooks/${subscriptionId}`;
  }
  throw new Error('Invalid scope for webhook detail URL');
}

interface ProjectOAuthConnectionsUrlParams {
  organizationId?: string;
  accountId?: string;
  projectId: string;
  provider?: string;
}

export function getProjectOAuthConnectionsUrl({
  organizationId,
  accountId,
  projectId,
  provider,
}: ProjectOAuthConnectionsUrlParams): string {
  const hash = provider ? `#${provider}` : '';
  if (organizationId) {
    return `/dashboard/organizations/${organizationId}/projects/${projectId}/oauth-connections${hash}`;
  }
  if (accountId) {
    return `/dashboard/accounts/${accountId}/projects/${projectId}/oauth-connections${hash}`;
  }
  throw new Error('Invalid scope for project OAuth connections URL');
}
