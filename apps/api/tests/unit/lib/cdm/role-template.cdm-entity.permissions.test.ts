/**
 * Role templates with no `permissionRefs` ("label roles") are valid: the role
 * is created with no permission links and exported back with an empty list.
 * Duplicate-key and tag-reference validation is unchanged.
 */
import type { CdmApplyContext, CdmExportContext } from '@grantjs/core';
import { Scope, SyncProjectResult, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { RoleTemplateCdmEntity } from '@/lib/cdm/entities/role-template.cdm-entity';

const projectId = '10000000-0000-4000-8000-000000000011';
const accountId = '20000000-0000-4000-8000-000000000020';
const roleId = '70000000-0000-4000-8000-000000000001';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };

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

function buildHandler(exportRows: unknown[] = []) {
  const builder = {
    createDocumentGroup: vi.fn(
      async (_projectId: string, groupKey: string, ..._rest: unknown[]) => ({
        groupId: `group-of-${groupKey}`,
        groupPermissions: 0,
        projectGroups: 1,
        projectPermissions: 0,
        projectResources: 0,
      })
    ),
    createRoleWithDirectPermissions: vi.fn().mockResolvedValue({
      roleId,
      groupId: '',
      counts: {
        roleGroups: 0,
        groupPermissions: 0,
        rolePermissions: 0,
        userPermissions: 0,
        projectRoles: 1,
        projectGroups: 0,
        projectPermissions: 0,
        projectRolePermissions: 0,
        projectUserPermissions: 0,
        projectResources: 0,
      },
    }),
  };
  const exportRepo = {
    getProjectRolesWithPermissions: vi.fn().mockResolvedValue(exportRows),
    getRoleTagsByRoleIds: vi.fn().mockResolvedValue([]),
    getGroupTagsByGroupIds: vi.fn().mockResolvedValue([]),
    getLiveGroupIdsByRoleIds: vi.fn().mockResolvedValue(new Map()),
    getProjectTagDefinitions: vi.fn().mockResolvedValue([]),
    getProjectLinkedPermissionsForExport: vi.fn().mockResolvedValue([]),
    getGroupsByIds: vi.fn().mockResolvedValue([]),
    getGroupPermissionIdsByGroupIds: vi.fn().mockResolvedValue([]),
  };
  const roleGroups = { addRoleGroup: vi.fn().mockResolvedValue(undefined) };
  const handler = new RoleTemplateCdmEntity(
    {} as never,
    exportRepo as never,
    builder as never,
    { addRoleTag: vi.fn() } as never,
    { addGroupTag: vi.fn() } as never,
    roleGroups as never
  );
  return { handler, builder, exportRepo, roleGroups };
}

function applyCtx(lookupResolvedRef = vi.fn()): CdmApplyContext {
  return {
    projectId,
    scope,
    tx: { __tx: true },
    lookupResolvedRef,
    result: baseResult(),
    produced: {
      roleIdsByKey: new Map(),
      tagIds: new Map(),
      resourceIds: new Map(),
      permissionIds: new Map(),
      userIds: new Map(),
      userNamesByKey: new Map<string, string>(),
      groupIdsByKey: new Map(),
    },
    documentGroupsByKey: new Map(),
    assignmentUserIds: new Set<string>(),
    skippedUserKeys: new Set<string>(),
  };
}

const labelRole = {
  externalKey: 'alteosAdmin',
  name: 'alteosAdmin',
  description: null,
  metadata: null,
  permissionRefs: [],
};

describe('RoleTemplateCdmEntity — roles with no permissionRefs', () => {
  it('validateInput accepts a role template with empty permissionRefs', () => {
    const { handler } = buildHandler();
    expect(() => handler.validateInput([labelRole])).not.toThrow();
  });

  it('validateInput still rejects duplicate externalKeys', () => {
    const { handler } = buildHandler();
    expect(() => handler.validateInput([labelRole, { ...labelRole, name: 'other' }])).toThrow(
      /Duplicate role template externalKey: alteosAdmin/
    );
  });

  it('validateInput still rejects duplicate tagKeys', () => {
    const { handler } = buildHandler();
    expect(() => handler.validateInput([{ ...labelRole, tagKeys: ['t', 't'] }])).toThrow(
      /tagKeys: duplicate value 't'/
    );
  });

  it('validateInput still requires primaryRoleTagKey to appear in tagKeys', () => {
    const { handler } = buildHandler();
    expect(() =>
      handler.validateInput([{ ...labelRole, tagKeys: ['a'], primaryRoleTagKey: 'b' }])
    ).toThrow(/primaryRoleTagKey must appear in tagKeys/);
  });

  it('collectPermissionRefs yields nothing for a label role', () => {
    const { handler } = buildHandler();
    expect(handler.collectPermissionRefs([labelRole])).toEqual([]);
  });

  it('apply creates the role with no permissions and no bindings', async () => {
    const { handler, builder } = buildHandler();
    const lookup = vi.fn();
    const ctx = applyCtx(lookup);

    await handler.apply(ctx, [labelRole]);

    expect(lookup).not.toHaveBeenCalled();
    expect(builder.createDocumentGroup).not.toHaveBeenCalled();
    expect(builder.createRoleWithDirectPermissions).toHaveBeenCalledTimes(1);
    expect(builder.createRoleWithDirectPermissions.mock.calls[0]![6]).toEqual([]);
    expect(ctx.produced.roleIdsByKey.get('alteosAdmin')).toBe(roleId);
    expect(ctx.result.rolesCreated).toBe(1);
    expect(ctx.result.projectRolesLinked).toBe(1);
    expect(ctx.result.groupsCreated).toBe(0);
    expect(ctx.result.groupPermissionsLinked).toBe(0);
    expect(ctx.result.projectPermissionsLinked).toBe(0);
    expect(ctx.result.projectResourcesLinked).toBe(0);
  });

  it('apply on the group path creates the group under its document key and links it to the role', async () => {
    const { handler, builder, roleGroups } = buildHandler();
    const lookup = vi.fn();
    const ctx = applyCtx(lookup);
    ctx.documentGroupsByKey = new Map([
      ['grp-empty', { key: 'grp-empty', name: 'Empty group', description: null }],
    ]) as never;

    await handler.apply(ctx, [
      { ...labelRole, documentGroups: [{ groupKey: 'grp-empty', permissionRefs: [] }] },
    ]);

    expect(lookup).not.toHaveBeenCalled();
    // The group is keyed by the document's group key, not by the role key.
    expect(builder.createDocumentGroup).toHaveBeenCalledTimes(1);
    expect(builder.createDocumentGroup.mock.calls[0]![1]).toBe('grp-empty');
    expect(builder.createDocumentGroup.mock.calls[0]![1]).not.toBe(labelRole.externalKey);
    expect(builder.createRoleWithDirectPermissions.mock.calls[0]![6]).toEqual([]);
    expect(roleGroups.addRoleGroup).toHaveBeenCalledWith(
      { roleId, groupId: 'group-of-grp-empty' },
      ctx.tx
    );
    expect(ctx.produced.groupIdsByKey.get('grp-empty')).toBe('group-of-grp-empty');
    expect(ctx.result.rolesCreated).toBe(1);
    expect(ctx.result.groupsCreated).toBe(1);
    expect(ctx.result.roleGroupsLinked).toBe(1);
    expect(ctx.result.projectGroupsLinked).toBe(1);
  });

  it('apply links every group a role names, and creates a group two roles name once', async () => {
    const { handler, builder, roleGroups } = buildHandler();
    const ctx = applyCtx();
    ctx.documentGroupsByKey = new Map(
      ['g-one', 'g-two'].map((key) => [key, { key, name: key, description: null }])
    ) as never;

    await handler.apply(ctx, [
      {
        ...labelRole,
        externalKey: 'role-one',
        documentGroups: [
          { groupKey: 'g-one', permissionRefs: [] },
          { groupKey: 'g-two', permissionRefs: [] },
        ],
      },
      {
        ...labelRole,
        externalKey: 'role-two',
        documentGroups: [{ groupKey: 'g-two', permissionRefs: [] }],
      },
    ]);

    expect(builder.createDocumentGroup.mock.calls.map((c) => c[1])).toEqual(['g-one', 'g-two']);
    expect(roleGroups.addRoleGroup.mock.calls.map((c) => c[0].groupId)).toEqual([
      'group-of-g-one',
      'group-of-g-two',
      'group-of-g-two',
    ]);
    expect(ctx.result.groupsCreated).toBe(2);
    expect(ctx.result.roleGroupsLinked).toBe(3);
    expect(ctx.result.rolesCreated).toBe(2);
  });

  it('apply keeps a group permission on the group and gives the role only the others', async () => {
    const { handler, builder } = buildHandler();
    const resolved: Record<string, { id: string; resourceId: string | null }> = {
      'from-group': { id: 'perm-group', resourceId: null },
      'own-to-role': { id: 'perm-role', resourceId: null },
    };
    const ctx = applyCtx(vi.fn((ref: { permissionKey?: string }) => resolved[ref.permissionKey!]));
    ctx.documentGroupsByKey = new Map([['g-one', { key: 'g-one', name: 'g-one' }]]) as never;

    await handler.apply(ctx, [
      {
        ...labelRole,
        permissionRefs: [{ permissionKey: 'from-group' }, { permissionKey: 'own-to-role' }],
        documentGroups: [{ groupKey: 'g-one', permissionRefs: [{ permissionKey: 'from-group' }] }],
      },
    ]);

    expect(builder.createDocumentGroup.mock.calls[0]![4]).toEqual([resolved['from-group']]);
    expect(builder.createRoleWithDirectPermissions.mock.calls[0]![6]).toEqual([
      resolved['own-to-role'],
    ]);
  });

  it('apply refuses a group key the document does not declare', async () => {
    const { handler } = buildHandler();
    const ctx = applyCtx();

    await expect(
      handler.apply(ctx, [
        { ...labelRole, documentGroups: [{ groupKey: 'g-nowhere', permissionRefs: [] }] },
      ])
    ).rejects.toThrow(/roleTemplates\[alteosAdmin\]: unknown groupKey 'g-nowhere'/);
  });

  it('export round-trips a role without permissions as permissionRefs: []', async () => {
    const { handler } = buildHandler([
      {
        roleId,
        name: 'CDM: alteosAdmin',
        description: null,
        permissions: [],
        metadata: {},
      },
    ]);

    const out = await handler.export({ projectId, scope } as CdmExportContext);

    expect(out).toHaveLength(1);
    expect(out[0]!.name).toBe('alteosAdmin');
    expect(out[0]!.permissionRefs).toEqual([]);
    expect(out[0]!.linkedGrantGroups).toBeUndefined();
    expect(() => handler.validateInput(out)).not.toThrow();
  });
});
