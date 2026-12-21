import { describe, expect, it } from 'vitest';

import {
  getEntityCreateUrl,
  getEntityDetailUrl,
  getProjectOAuthConnectionsUrl,
} from '@/lib/entity-detail-url';

describe('getProjectOAuthConnectionsUrl', () => {
  it('builds the organization project connections page with a provider hash', () => {
    expect(
      getProjectOAuthConnectionsUrl({
        organizationId: 'org-1',
        projectId: 'project-1',
        provider: 'github',
      })
    ).toBe('/dashboard/organizations/org-1/projects/project-1/oauth-connections#github');
  });

  it('builds the personal project connections page with a provider hash', () => {
    expect(
      getProjectOAuthConnectionsUrl({
        accountId: 'acct-1',
        projectId: 'project-2',
        provider: 'google',
      })
    ).toBe('/dashboard/accounts/acct-1/projects/project-2/oauth-connections#google');
  });

  it('omits the hash when no provider is given', () => {
    expect(
      getProjectOAuthConnectionsUrl({
        organizationId: 'org-1',
        projectId: 'project-1',
      })
    ).toBe('/dashboard/organizations/org-1/projects/project-1/oauth-connections');
  });
});

describe('api-keys entity segment', () => {
  it('builds the create and detail URLs in both project trees', () => {
    expect(
      getEntityCreateUrl({ organizationId: 'org-1', projectId: 'p-1', entitySegment: 'api-keys' })
    ).toBe('/dashboard/organizations/org-1/projects/p-1/api-keys/new');
    expect(
      getEntityCreateUrl({ accountId: 'acct-1', projectId: 'p-1', entitySegment: 'api-keys' })
    ).toBe('/dashboard/accounts/acct-1/projects/p-1/api-keys/new');
    expect(
      getEntityDetailUrl({
        organizationId: 'org-1',
        projectId: 'p-1',
        entitySegment: 'api-keys',
        entityId: 'key-1',
      })
    ).toBe('/dashboard/organizations/org-1/projects/p-1/api-keys/key-1');
    expect(
      getEntityDetailUrl({
        accountId: 'acct-1',
        projectId: 'p-1',
        entitySegment: 'api-keys',
        entityId: 'key-1',
      })
    ).toBe('/dashboard/accounts/acct-1/projects/p-1/api-keys/key-1');
  });
});

describe('list pages that are not under a project', () => {
  it('opens an organization on its projects, from any route', () => {
    expect(getEntityDetailUrl({ entitySegment: 'organizations', entityId: 'org-9' })).toBe(
      '/dashboard/organizations/org-9/projects'
    );
    expect(
      getEntityDetailUrl({ accountId: 'acct-1', entitySegment: 'organizations', entityId: 'org-9' })
    ).toBe('/dashboard/organizations/org-9/projects');
  });

  it('opens a project in an organization or a personal account, even inside a project route', () => {
    expect(
      getEntityDetailUrl({ organizationId: 'org-1', entitySegment: 'projects', entityId: 'p-1' })
    ).toBe('/dashboard/organizations/org-1/projects/p-1');
    expect(
      getEntityDetailUrl({ accountId: 'acct-1', entitySegment: 'projects', entityId: 'p-1' })
    ).toBe('/dashboard/accounts/acct-1/projects/p-1');
    expect(
      getEntityDetailUrl({
        organizationId: 'org-1',
        projectId: 'p-2',
        entitySegment: 'projects',
        entityId: 'p-1',
      })
    ).toBe('/dashboard/organizations/org-1/projects/p-1');
  });

  it('opens a sync job under the project, in both trees', () => {
    expect(
      getEntityDetailUrl({
        organizationId: 'org-1',
        projectId: 'p-1',
        entitySegment: 'import-export',
        entityId: 'job-1',
      })
    ).toBe('/dashboard/organizations/org-1/projects/p-1/import-export/job-1');
    expect(
      getEntityDetailUrl({
        accountId: 'acct-1',
        projectId: 'p-1',
        entitySegment: 'import-export',
        entityId: 'job-1',
      })
    ).toBe('/dashboard/accounts/acct-1/projects/p-1/import-export/job-1');
  });

  it('still refuses a route with no scope', () => {
    expect(() => getEntityDetailUrl({ entitySegment: 'roles', entityId: 'r-1' })).toThrow();
  });
});
