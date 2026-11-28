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
