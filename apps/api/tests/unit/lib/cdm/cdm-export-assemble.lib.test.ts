import { CdmFindBy } from '@grantjs/schema';
import { describe, expect, it } from 'vitest';

import { assembleExportedSyncProjectInput } from '@/lib/cdm/cdm-export-assemble.lib';

describe('assembleExportedSyncProjectInput direct grants', () => {
  it('maps direct user permissions and groups; merges standalone document groups', () => {
    const assembled = assembleExportedSyncProjectInput({
      roleTemplates: [],
      userAssignments: [
        {
          userId: 'u-1',
          roleTemplateKeys: [],
          directGroupKeys: ['g-standalone'],
          directPermissionRefs: [
            {
              resourceSlug: 'doc',
              action: 'read',
              permissionKey: null,
              permissionId: null,
              condition: null,
            },
          ],
          exportDocumentGroups: [
            {
              grantGroupId: 'gid-1',
              groupKey: 'g-standalone',
              groupName: 'Standalone',
              groupDescription: null,
              permissionKeys: ['p1'],
              tagKeys: [],
              primaryGroupTagKey: null,
            },
          ],
        },
      ],
      projectUserApiKeys: [],
      provisionedUsers: [],
      resourcesSlice: [],
      permissionsSlice: [],
      tagsSlice: [],
    });

    expect(assembled.users).toEqual([
      expect.objectContaining({
        key: { value: 'u-1', findBy: CdmFindBy.Id },
        roles: [],
        groups: ['g-standalone'],
        permissions: ['doc:read'],
      }),
    ]);
    expect(assembled.groups).toEqual([
      expect.objectContaining({
        key: 'g-standalone',
        name: 'Standalone',
        permissions: ['p1'],
      }),
    ]);
  });
});

describe('assembleExportedSyncProjectInput user names', () => {
  const assemble = (
    userAssignments: Parameters<typeof assembleExportedSyncProjectInput>[0]['userAssignments']
  ) =>
    assembleExportedSyncProjectInput({
      roleTemplates: [],
      userAssignments,
      projectUserApiKeys: [],
      provisionedUsers: [],
      resourcesSlice: [],
      permissionsSlice: [],
      tagsSlice: [],
    }).users;

  it('writes the project name of an assigned user, by id or by key', () => {
    const users = assemble([
      { userId: 'u-1', name: 'Ada Example', roleTemplateKeys: [] },
      { userKey: 'k-1', name: 'Grace Example', roleTemplateKeys: [] },
    ]);

    expect(users.map((u) => u.name)).toEqual(['Ada Example', 'Grace Example']);
  });

  it('falls back to the key or id only when the name is missing or blank', () => {
    const users = assemble([
      { userId: 'u-1', name: '   ', roleTemplateKeys: [] },
      { userKey: 'k-1', name: null, roleTemplateKeys: [] },
      { userId: 'u-2', roleTemplateKeys: [] },
    ]);

    expect(users.map((u) => u.name)).toEqual(['u-1', 'k-1', 'u-2']);
  });
});

describe('assembleExportedSyncProjectInput provisioned users (one entry per user)', () => {
  const base = {
    roleTemplates: [],
    projectUserApiKeys: [],
    resourcesSlice: [],
    permissionsSlice: [],
    tagsSlice: [],
  };

  it('drops a provisioned user already exported as an assignment, matched by user id', () => {
    const { users } = assembleExportedSyncProjectInput({
      ...base,
      userAssignments: [
        // Keyed assignment: the id is not on the entry's key, only on `exportUserId`.
        { userKey: 'k-1', exportUserId: 'u-1', name: 'Ada Example', roleTemplateKeys: ['r1'] },
        { userId: 'u-2', exportUserId: 'u-2', name: 'Grace Example', roleTemplateKeys: ['r1'] },
      ],
      provisionedUsers: [
        { externalKey: 'k-1', userId: 'u-1', findBy: 'key', name: 'Ada Example' },
        // Same user, another key: still the same user.
        { externalKey: 'other-key', userId: 'u-2', findBy: 'key', name: 'Grace Example' },
        { externalKey: 'k-3', userId: 'u-3', findBy: 'key', name: 'Bare Example' },
      ],
    });

    expect(users.map((u) => u.key)).toEqual([
      { value: 'k-1', findBy: CdmFindBy.Key },
      { value: 'u-2', findBy: CdmFindBy.Id },
      { value: 'k-3', findBy: CdmFindBy.Key },
    ]);
  });

  it('does not drop a provisioned user that only shares a key with a different user', () => {
    const { users } = assembleExportedSyncProjectInput({
      ...base,
      userAssignments: [{ userKey: 'k-1', exportUserId: 'u-1', roleTemplateKeys: ['r1'] }],
      provisionedUsers: [{ externalKey: 'k-1', userId: 'u-9', findBy: 'key', name: 'Other' }],
    });

    expect(users).toHaveLength(2);
  });

  it('falls back to the key for a provisioned row without a user id', () => {
    const { users } = assembleExportedSyncProjectInput({
      ...base,
      userAssignments: [{ userKey: 'k-1', roleTemplateKeys: ['r1'] }],
      provisionedUsers: [{ externalKey: 'k-1', findBy: 'key', name: 'Ada' }],
    });

    expect(users).toHaveLength(1);
  });
});

describe('assembleExportedSyncProjectInput permission tags and groups come from pivots only', () => {
  const assemble = (permissionsSlice: Record<string, unknown>[]) =>
    assembleExportedSyncProjectInput({
      roleTemplates: [],
      userAssignments: [],
      projectUserApiKeys: [],
      provisionedUsers: [],
      resourcesSlice: [],
      permissionsSlice: permissionsSlice as never,
      tagsSlice: [],
    }).permissions ?? [];

  it('never reads tags, primaryTag or groups back from metadata', () => {
    const [p] = assemble([
      {
        key: 'p1',
        resource: 'r',
        action: 'read',
        name: 'n',
        description: null,
        condition: null,
        metadata: { tags: ['stale-tag'], primaryTag: 'stale-tag', groups: ['stale-group'] },
      },
    ]);

    expect(p?.tags).toEqual([]);
    expect(p?.primaryTag).toBeNull();
    expect(p?.groups).toEqual([]);
  });

  it('keeps the pivot tags carried on the slice entry', () => {
    const [p] = assemble([
      {
        key: 'p1',
        resource: 'r',
        action: 'read',
        name: 'n',
        description: null,
        condition: null,
        tags: ['t1'],
        primaryTag: 't1',
        metadata: {},
      },
    ]);

    expect(p?.tags).toEqual(['t1']);
    expect(p?.primaryTag).toBe('t1');
  });
});

describe('assembleExportedSyncProjectInput role groups', () => {
  const group = (key: string, metadata: Record<string, unknown> | null = null) => ({
    grantGroupId: `id-${key}`,
    groupKey: key,
    groupName: `Group ${key}`,
    groupDescription: null,
    permissionKeys: [],
    tagKeys: [],
    primaryGroupTagKey: null,
    metadata,
  });
  const role = (externalKey: string, groups: ReturnType<typeof group>[]) => ({
    externalKey,
    name: externalKey,
    description: null,
    permissionRefs: [],
    metadata: null,
    linkedGrantGroups: groups,
  });
  const assemble = (roleTemplates: ReturnType<typeof role>[]) =>
    assembleExportedSyncProjectInput({
      roleTemplates,
      userAssignments: [],
      projectUserApiKeys: [],
      provisionedUsers: [],
      resourcesSlice: [],
      permissionsSlice: [],
      tagsSlice: [],
    });

  it('exports every group of a role, once each, with the group metadata beside grantGroupId', () => {
    const out = assemble([
      role('r1', [group('g-a', { tier: 1 }), group('g-b')]),
      role('r2', [group('g-b')]),
    ]);

    expect(out.roles?.map((r) => [r.key, r.groups])).toEqual([
      ['r1', ['g-a', 'g-b']],
      ['r2', ['g-b']],
    ]);
    expect(out.groups?.map((g) => g.key)).toEqual(['g-a', 'g-b']);
    expect(out.groups?.[0]?.metadata).toEqual({ tier: 1, grantGroupId: 'id-g-a' });
    expect(out.groups?.[1]?.metadata).toEqual({ grantGroupId: 'id-g-b' });
  });

  it('exports a role without groups with an empty list', () => {
    const out = assemble([role('r1', [])]);
    expect(out.roles?.[0]?.groups).toEqual([]);
    expect(out.groups).toEqual([]);
  });
});
