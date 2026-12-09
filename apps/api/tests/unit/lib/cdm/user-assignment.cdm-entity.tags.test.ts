/**
 * Focused unit tests for the tag-wiring slice of the UserAssignmentCdmEntity.
 *
 * Asserts that:
 *   - apply() resolves `tagKeys` against `produced.tagIds` and writes user_tags,
 *     bumping the userTagsLinked counter.
 *   - apply() throws `ValidationError` for an unknown tagKey.
 *   - export() projects user_tags back to the CDM input shape.
 */
import type { CdmApplyContext, CdmExportContext } from '@grantjs/core';
import { Scope, SyncProjectResult, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { UserAssignmentCdmEntity } from '@/lib/cdm/entities/user-assignment.cdm-entity';

const projectId = '10000000-0000-4000-8000-000000000011';
const accountId = '20000000-0000-4000-8000-000000000020';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };
const userId = '30000000-0000-4000-8000-000000000099';

function baseResult(): SyncProjectResult {
  return {
    projectId,
    importId: null,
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
    usersKeyedFromUnknownId: 0,
    usersSkippedLegacyExportEntry: 0,
    catalogRowsBoundBySlug: 0,
    rolesUpdated: 0,
    groupsUpdated: 0,
    tagsUpdated: 0,
    resourcesUpdated: 0,
    permissionsUpdated: 0,
    projectUserApiKeysUpdated: 0,
    usersRenamed: 0,
    projectDisplayNamesUpdated: 0,
    tagsCreated: 0,
    projectTagsLinked: 0,
    roleTagsLinked: 0,
    groupTagsLinked: 0,
    userTagsLinked: 0,
    resourcesCreated: 0,
    permissionsCreated: 0,
    warnings: [],
  };
}

function buildHandler(deps?: {
  exportRepo?: {
    getProjectUsersWithRoleIds: ReturnType<typeof vi.fn>;
    getUserTagsByUserIds: ReturnType<typeof vi.fn>;
    getProjectRolesWithPermissions: ReturnType<typeof vi.fn>;
    getProjectTagDefinitions: ReturnType<typeof vi.fn>;
    getProjectUserImporterKeys: ReturnType<typeof vi.fn>;
    getProjectLinkedPermissionsForExport?: ReturnType<typeof vi.fn>;
    getProjectUserDirectPermissions?: ReturnType<typeof vi.fn>;
    getProjectUserDirectGroups?: ReturnType<typeof vi.fn>;
    getGroupsByIds?: ReturnType<typeof vi.fn>;
    getGroupPermissionIdsByGroupIds?: ReturnType<typeof vi.fn>;
    getGroupTagsByGroupIds?: ReturnType<typeof vi.fn>;
  };
  projectUsers?: {
    addProjectUser: ReturnType<typeof vi.fn>;
    mergeProjectUserCdmMetadata: ReturnType<typeof vi.fn>;
    syncProjectUserSearchDocument: ReturnType<typeof vi.fn>;
  };
  userRoles?: {
    addUserRole?: ReturnType<typeof vi.fn>;
    addUserRolesForCdmImport?: ReturnType<typeof vi.fn>;
  };
  userTags?: {
    addUserTag: ReturnType<typeof vi.fn>;
    updateUserTag?: ReturnType<typeof vi.fn>;
    getUserTagsByUserIds?: ReturnType<typeof vi.fn>;
  };
}) {
  const exportRepo = deps?.exportRepo ?? {
    getProjectUsersWithRoleIds: vi.fn().mockResolvedValue([]),
    getUserTagsByUserIds: vi.fn().mockResolvedValue([]),
    getProjectRolesWithPermissions: vi.fn().mockResolvedValue([]),
    getProjectTagDefinitions: vi.fn().mockResolvedValue([]),
    getProjectUserImporterKeys: vi.fn().mockResolvedValue(new Map()),
    getProjectLinkedPermissionsForExport: vi.fn().mockResolvedValue([]),
    getProjectUserDirectPermissions: vi.fn().mockResolvedValue([]),
    getProjectUserDirectGroups: vi.fn().mockResolvedValue([]),
    getGroupsByIds: vi.fn().mockResolvedValue([]),
    getGroupPermissionIdsByGroupIds: vi.fn().mockResolvedValue([]),
    getGroupTagsByGroupIds: vi.fn().mockResolvedValue([]),
  };
  const projectUsers = deps?.projectUsers ?? {
    addProjectUser: vi.fn().mockResolvedValue(undefined),
    mergeProjectUserCdmMetadata: vi.fn().mockResolvedValue(undefined),
    syncProjectUserSearchDocument: vi.fn().mockResolvedValue(undefined),
  };
  const userRoles = {
    addUserRole: vi.fn().mockResolvedValue(undefined),
    addUserRolesForCdmImport: vi.fn().mockResolvedValue([]),
    ...deps?.userRoles,
  };
  const userTags = {
    addUserTag: vi.fn().mockResolvedValue(undefined),
    updateUserTag: vi.fn().mockResolvedValue(undefined),
    getUserTagsByUserIds: vi.fn().mockResolvedValue([]),
    ...deps?.userTags,
  };
  const builder = { createRoleWithGroup: vi.fn() };
  return {
    handler: new UserAssignmentCdmEntity(
      exportRepo as never,
      builder as never,
      projectUsers as never,
      userRoles as never,
      userTags as never,
      { addGroupTag: vi.fn() } as never
    ),
    exportRepo,
    projectUsers,
    userRoles,
    userTags,
  };
}

describe('UserAssignmentCdmEntity — tag wiring', () => {
  it('validateInput rejects duplicate tagKeys for the same user', () => {
    const { handler } = buildHandler();
    expect(() => handler.validateInput([{ userId, tagKeys: ['t', 't'] }])).toThrow(
      /tagKeys: duplicate value 't'/
    );
  });

  it('apply attaches user_tags from produced.tagIds and bumps userTagsLinked', async () => {
    const { handler, userTags } = buildHandler();
    const result = baseResult();
    const tagIds = new Map<string, string>([
      ['t1', '60000000-0000-4000-8000-000000000aaa'],
      ['t2', '60000000-0000-4000-8000-000000000bbb'],
    ]);
    const ctx: CdmApplyContext = {
      projectId,
      scope,
      tx: { __tx: true },
      lookupResolvedRef: () => ({ id: 'p', resourceId: 'r' }),
      result,
      produced: {
        roleIdsByKey: new Map([['viewer', 'role-1']]),
        tagIds,
        resourceIds: new Map(),
        permissionIds: new Map(),
        userIds: new Map(),
        userNamesByKey: new Map<string, string>(),
        groupIdsByKey: new Map(),
      },
      documentGroupsByKey: new Map(),
      assignmentUserIds: new Set([userId]),
      skippedUserKeys: new Set<string>(),
    };

    await handler.apply(ctx, [{ userId, roleTemplateKeys: ['viewer'], tagKeys: ['t1', 't2'] }]);

    expect(userTags.addUserTag).toHaveBeenCalledTimes(2);
    expect(userTags.addUserTag).toHaveBeenNthCalledWith(
      1,
      { userId, tagId: tagIds.get('t1'), isPrimary: false },
      ctx.tx
    );
    expect(userTags.addUserTag).toHaveBeenNthCalledWith(
      2,
      { userId, tagId: tagIds.get('t2'), isPrimary: false },
      ctx.tx
    );
    expect(result.userTagsLinked).toBe(2);
  });

  it('apply throws ValidationError for unknown tagKey', async () => {
    const { handler } = buildHandler();
    const ctx: CdmApplyContext = {
      projectId,
      scope,
      tx: { __tx: true },
      lookupResolvedRef: () => ({ id: 'p', resourceId: 'r' }),
      result: baseResult(),
      produced: {
        roleIdsByKey: new Map([['viewer', 'role-1']]),
        tagIds: new Map(),
        resourceIds: new Map(),
        permissionIds: new Map(),
        userIds: new Map(),
        userNamesByKey: new Map<string, string>(),
        groupIdsByKey: new Map(),
      },
      documentGroupsByKey: new Map(),
      assignmentUserIds: new Set([userId]),
      skippedUserKeys: new Set<string>(),
    };

    await expect(
      handler.apply(ctx, [{ userId, roleTemplateKeys: ['viewer'], tagKeys: ['nope'] }])
    ).rejects.toThrow(/unknown tagKey 'nope'/);
  });

  describe('primary tag across projects', () => {
    const ownTagA = '60000000-0000-4000-8000-000000000aaa';
    const ownTagB = '60000000-0000-4000-8000-000000000bbb';
    const ownTagOld = '60000000-0000-4000-8000-000000000ccc';
    const foreignTag = '60000000-0000-4000-8000-000000000fff';

    function ctxFor(tagIds: Map<string, string>): CdmApplyContext {
      return {
        projectId,
        scope,
        tx: { __tx: true },
        lookupResolvedRef: () => ({ id: 'p', resourceId: 'r' }),
        result: baseResult(),
        produced: {
          roleIdsByKey: new Map([['viewer', 'role-1']]),
          tagIds,
          resourceIds: new Map(),
          permissionIds: new Map(),
          userIds: new Map(),
          userNamesByKey: new Map<string, string>(),
          groupIdsByKey: new Map(),
        },
        documentGroupsByKey: new Map(),
        assignmentUserIds: new Set([userId]),
        skippedUserKeys: new Set<string>(),
      };
    }

    function handlerWithPivots(pivots: { userId: string; tagId: string; isPrimary: boolean }[]) {
      const built = buildHandler({
        userTags: {
          addUserTag: vi.fn().mockResolvedValue(undefined),
          updateUserTag: vi.fn().mockResolvedValue(undefined),
          getUserTagsByUserIds: vi.fn().mockResolvedValue(pivots),
        },
      });
      // The project's own tags as `project_tags` holds them (the tag handler has run).
      built.exportRepo.getProjectTagDefinitions.mockResolvedValue(
        [ownTagA, ownTagB, ownTagOld].map((tagId) => ({
          tagId,
          name: tagId,
          color: '#fff',
          isPrimary: false,
          metadata: {},
        }))
      );
      return built;
    }

    it("leaves a primary pivot on another project's tag alone", async () => {
      const { handler, userTags } = handlerWithPivots([
        { userId, tagId: foreignTag, isPrimary: true },
        { userId, tagId: ownTagA, isPrimary: false },
      ]);
      const ctx = ctxFor(new Map([['a', ownTagA]]));

      await handler.apply(ctx, [
        { userId, roleTemplateKeys: ['viewer'], tagKeys: ['a'], primaryUserTagKey: 'a' },
      ]);

      // Only this project's pivot moves; the foreign primary is never read as existing.
      expect(userTags.updateUserTag).toHaveBeenCalledTimes(1);
      expect(userTags.updateUserTag).toHaveBeenCalledWith(
        { userId, tagId: ownTagA, isPrimary: true },
        ctx.tx
      );
      expect(userTags.updateUserTag).not.toHaveBeenCalledWith(
        expect.objectContaining({ tagId: foreignTag }),
        expect.anything()
      );
      expect(userTags.addUserTag).not.toHaveBeenCalled();
    });

    it("still moves the primary among this project's tags", async () => {
      const { handler, userTags } = handlerWithPivots([
        { userId, tagId: foreignTag, isPrimary: true },
        { userId, tagId: ownTagOld, isPrimary: true },
        { userId, tagId: ownTagA, isPrimary: false },
      ]);
      const ctx = ctxFor(
        new Map([
          ['a', ownTagA],
          ['b', ownTagB],
        ])
      );

      await handler.apply(ctx, [
        { userId, roleTemplateKeys: ['viewer'], tagKeys: ['a', 'b'], primaryUserTagKey: 'a' },
      ]);

      const updated = userTags.updateUserTag!.mock.calls.map(([p]) => [p.tagId, p.isPrimary]);
      expect(updated).toEqual(
        expect.arrayContaining([
          [ownTagA, true],
          [ownTagOld, false],
        ])
      );
      expect(updated.map(([tagId]) => tagId)).not.toContain(foreignTag);
      expect(userTags.addUserTag).toHaveBeenCalledWith(
        { userId, tagId: ownTagB, isPrimary: false },
        ctx.tx
      );
    });

    it("treats a tag the document produced as the project's even before project_tags lists it", async () => {
      const { handler, userTags, exportRepo } = handlerWithPivots([
        { userId, tagId: ownTagB, isPrimary: true },
      ]);
      exportRepo.getProjectTagDefinitions.mockResolvedValue([]);
      const ctx = ctxFor(
        new Map([
          ['a', ownTagA],
          ['b', ownTagB],
        ])
      );

      await handler.apply(ctx, [
        { userId, roleTemplateKeys: ['viewer'], tagKeys: ['a'], primaryUserTagKey: 'a' },
      ]);

      expect(userTags.updateUserTag).toHaveBeenCalledWith(
        { userId, tagId: ownTagB, isPrimary: false },
        ctx.tx
      );
    });
  });

  it('export projects user_tags as opaque tagKeys (sorted) and uses opaque role keys', async () => {
    const tagA = '60000000-0000-4000-8000-000000000aaa';
    const tagB = '60000000-0000-4000-8000-000000000bbb';
    const roleId = '70000000-0000-4000-8000-000000000777';
    const { handler } = buildHandler({
      exportRepo: {
        getProjectUsersWithRoleIds: vi
          .fn()
          .mockResolvedValue([{ userId, roleIds: [roleId], metadata: {} }]),
        getUserTagsByUserIds: vi.fn().mockResolvedValue([
          { ownerId: userId, tagId: tagB },
          { ownerId: userId, tagId: tagA },
        ]),
        getProjectRolesWithPermissions: vi
          .fn()
          .mockResolvedValue([
            { roleId, name: 'CDM: Viewer', description: null, permissions: [], metadata: {} },
          ]),
        getProjectTagDefinitions: vi.fn().mockResolvedValue([
          { tagId: tagA, name: 'Alpha', color: '#fff', isPrimary: false, metadata: {} },
          { tagId: tagB, name: 'Beta', color: '#000', isPrimary: false, metadata: {} },
        ]),
        getProjectUserImporterKeys: vi.fn().mockResolvedValue(new Map()),
        getProjectLinkedPermissionsForExport: vi.fn().mockResolvedValue([]),
        getProjectUserDirectPermissions: vi.fn().mockResolvedValue([]),
        getProjectUserDirectGroups: vi.fn().mockResolvedValue([]),
        getGroupsByIds: vi.fn().mockResolvedValue([]),
        getGroupPermissionIdsByGroupIds: vi.fn().mockResolvedValue([]),
        getGroupTagsByGroupIds: vi.fn().mockResolvedValue([]),
      },
    });

    const ctx: CdmExportContext = { projectId, scope };
    const out = await handler.export(ctx);

    expect(out).toHaveLength(1);
    expect(out[0].userId).toBe(userId);
    expect(out[0].roleTemplateKeys).toHaveLength(1);
    expect(out[0].roleTemplateKeys?.[0]).toMatch(/^cdm-role-[a-f0-9]{16}$/);
    expect(out[0].roleTemplateKeys?.[0]).not.toBe(roleId);
    expect(out[0].tagKeys).toHaveLength(2);
    for (const k of out[0].tagKeys ?? []) {
      expect(k).toMatch(/^cdm-tag-[a-f0-9]{16}$/);
    }
  });

  it('export omits tagKeys when user has no user_tags', async () => {
    const roleId = '70000000-0000-4000-8000-000000000777';
    const { handler } = buildHandler({
      exportRepo: {
        getProjectUsersWithRoleIds: vi
          .fn()
          .mockResolvedValue([{ userId, roleIds: [roleId], metadata: {} }]),
        getUserTagsByUserIds: vi.fn().mockResolvedValue([]),
        getProjectRolesWithPermissions: vi
          .fn()
          .mockResolvedValue([
            { roleId, name: 'Viewer', description: null, permissions: [], metadata: {} },
          ]),
        getProjectTagDefinitions: vi.fn().mockResolvedValue([]),
        getProjectUserImporterKeys: vi.fn().mockResolvedValue(new Map()),
        getProjectLinkedPermissionsForExport: vi.fn().mockResolvedValue([]),
        getProjectUserDirectPermissions: vi.fn().mockResolvedValue([]),
        getProjectUserDirectGroups: vi.fn().mockResolvedValue([]),
        getGroupsByIds: vi.fn().mockResolvedValue([]),
        getGroupPermissionIdsByGroupIds: vi.fn().mockResolvedValue([]),
        getGroupTagsByGroupIds: vi.fn().mockResolvedValue([]),
      },
    });

    const out = await handler.export({ projectId, scope });

    expect(out[0].tagKeys).toBeUndefined();
  });

  it('export keys a user by its importer key and carries the user id, or exports by id without one', async () => {
    const roleId = '70000000-0000-4000-8000-000000000777';
    const keyedId = '80000000-0000-4000-8000-000000000001';
    const plainId = '80000000-0000-4000-8000-000000000002';
    const { handler } = buildHandler({
      exportRepo: {
        getProjectUsersWithRoleIds: vi.fn().mockResolvedValue([
          { userId: keyedId, roleIds: [roleId], metadata: {} },
          { userId: plainId, roleIds: [roleId], metadata: {} },
        ]),
        getUserTagsByUserIds: vi.fn().mockResolvedValue([]),
        getProjectRolesWithPermissions: vi
          .fn()
          .mockResolvedValue([
            { roleId, name: 'Viewer', description: null, permissions: [], metadata: {} },
          ]),
        getProjectTagDefinitions: vi.fn().mockResolvedValue([]),
        getProjectUserImporterKeys: vi.fn().mockResolvedValue(new Map([[keyedId, 'ada-key']])),
        getProjectLinkedPermissionsForExport: vi.fn().mockResolvedValue([]),
        getProjectUserDirectPermissions: vi.fn().mockResolvedValue([]),
        getProjectUserDirectGroups: vi.fn().mockResolvedValue([]),
        getGroupsByIds: vi.fn().mockResolvedValue([]),
        getGroupPermissionIdsByGroupIds: vi.fn().mockResolvedValue([]),
        getGroupTagsByGroupIds: vi.fn().mockResolvedValue([]),
      },
    });

    const out = await handler.export({ projectId, scope });

    expect(out[0]).toMatchObject({ userKey: 'ada-key', exportUserId: keyedId });
    expect(out[0].userId).toBeUndefined();
    expect(out[1]).toMatchObject({ userId: plainId, exportUserId: plainId });
    expect(out[1].userKey).toBeUndefined();
  });
});
