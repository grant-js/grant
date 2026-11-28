import type { CdmApplyContext } from '@grantjs/core';
import { Scope, SyncProjectResult, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { CDM_IMPORT_METADATA_KEY } from '@/constants/cdm-import.constants';
import { CdmMergeSupport } from '@/lib/cdm/cdm-merge-links.lib';

const projectId = '10000000-0000-4000-8000-000000000011';
const scope: Scope = { tenant: Tenant.AccountProject, id: `acc:${projectId}` };
const roleId = 'role-1';
const groupId = 'group-1';

function ctx(): CdmApplyContext {
  return {
    projectId,
    scope,
    tx: { __tx: true },
    lookupResolvedRef: () => ({}),
    result: {
      rolesUpdated: 0,
      groupsUpdated: 0,
      projectPermissionsLinked: 0,
      projectResourcesLinked: 0,
      warnings: [],
    } as unknown as SyncProjectResult,
    produced: {} as never,
    documentGroupsByKey: new Map(),
    assignmentUserIds: new Set(),
    skippedUserKeys: new Set(),
  };
}

function build(state: {
  groupPermissionIds?: string[];
  rolePermissionIds?: string[];
  projectRolePermissionIds?: string[];
  roleGroupIds?: string[];
  projectPermissionIds?: string[];
  projectResourceIds?: string[];
}) {
  const deps = {
    importRepo: {},
    roles: { updateRole: vi.fn().mockResolvedValue(undefined) },
    groups: { updateGroup: vi.fn().mockResolvedValue(undefined) },
    roleGroups: {
      getRoleGroups: vi
        .fn()
        .mockResolvedValue((state.roleGroupIds ?? []).map((g) => ({ groupId: g }))),
      addRoleGroup: vi.fn().mockResolvedValue(undefined),
    },
    rolePermissions: {
      getRolePermissions: vi
        .fn()
        .mockResolvedValue((state.rolePermissionIds ?? []).map((p) => ({ permissionId: p }))),
      assignRolePermission: vi.fn().mockResolvedValue(undefined),
    },
    groupPermissions: {
      getGroupPermissions: vi
        .fn()
        .mockResolvedValue((state.groupPermissionIds ?? []).map((p) => ({ permissionId: p }))),
      addGroupPermissionsForCdmImport: vi.fn().mockResolvedValue([]),
    },
    projectRolePermissions: {
      getProjectRolePermissions: vi
        .fn()
        .mockResolvedValue(
          (state.projectRolePermissionIds ?? []).map((p) => ({ permissionId: p }))
        ),
      addProjectRolePermission: vi.fn().mockResolvedValue(undefined),
    },
    projectPermissions: {
      getProjectPermissions: vi
        .fn()
        .mockResolvedValue((state.projectPermissionIds ?? []).map((p) => ({ permissionId: p }))),
      addProjectPermissionsForCdmImport: vi
        .fn()
        .mockImplementation(
          async ({ permissionIds }: { permissionIds: string[] }) => permissionIds
        ),
    },
    projectResources: {
      getProjectResources: vi
        .fn()
        .mockResolvedValue((state.projectResourceIds ?? []).map((r) => ({ resourceId: r }))),
      addProjectResourcesForCdmImport: vi
        .fn()
        .mockImplementation(async ({ resourceIds }: { resourceIds: string[] }) => resourceIds),
    },
  };
  return { support: new CdmMergeSupport(deps as never), deps };
}

const roleRow = {
  name: 'Editor',
  description: null,
  metadata: { [CDM_IMPORT_METADATA_KEY]: { projectId, kind: 'role', externalKey: 'r-1' } },
};

describe('CdmMergeSupport', () => {
  it('rewrites a role only when its name, description or metadata differ', async () => {
    const same = build({});
    const sameCtx = ctx();
    await same.support.updateRole(
      sameCtx,
      { id: roleId, row: roleRow, adopted: false },
      { key: 'r-1', name: 'Editor', description: null, importerMetadata: null }
    );
    expect(same.deps.roles.updateRole).not.toHaveBeenCalled();
    expect(sameCtx.result.rolesUpdated).toBe(0);

    const changed = build({});
    const changedCtx = ctx();
    await changed.support.updateRole(
      changedCtx,
      { id: roleId, row: roleRow, adopted: false },
      { key: 'r-1', name: 'Editor 2', description: 'd', importerMetadata: { a: 1 } }
    );
    expect(changed.deps.roles.updateRole).toHaveBeenCalledWith(
      roleId,
      {
        scope,
        name: 'Editor 2',
        description: 'd',
        metadata: {
          [CDM_IMPORT_METADATA_KEY]: { projectId, kind: 'role', externalKey: 'r-1' },
          cdmSource: { a: 1 },
        },
      },
      changedCtx.tx
    );
    expect(changedCtx.result.rolesUpdated).toBe(1);
  });

  it('marks an adopted role: a row with no marker differs, so it is written', async () => {
    const { support, deps } = build({});
    await support.updateRole(
      ctx(),
      { id: roleId, row: { name: 'Ui role', description: null, metadata: {} }, adopted: true },
      {
        key: 'cdm-role-0123456789abcdef',
        name: 'Ui role',
        description: null,
        importerMetadata: null,
      }
    );
    expect(deps.roles.updateRole).toHaveBeenCalledTimes(1);
  });

  it('links only the group permissions the group lacks, and the project links they need', async () => {
    const { support, deps } = build({ groupPermissionIds: ['p-1'], projectPermissionIds: ['p-1'] });
    const c = ctx();

    const added = await support.linkGroupPermissions(c, groupId, [
      { id: 'p-1', resourceId: 'res-1' },
      { id: 'p-2', resourceId: 'res-1' },
    ]);

    expect(added).toBe(1);
    expect(deps.groupPermissions.addGroupPermissionsForCdmImport).toHaveBeenCalledWith(
      { links: [{ groupId, permissionId: 'p-2' }] },
      c.tx
    );
    expect(deps.projectPermissions.addProjectPermissionsForCdmImport).toHaveBeenCalledWith(
      { projectId, permissionIds: ['p-2'] },
      c.tx
    );
    expect(deps.projectResources.addProjectResourcesForCdmImport).toHaveBeenCalledWith(
      { projectId, resourceIds: ['res-1'] },
      c.tx
    );
    expect(c.result.projectPermissionsLinked).toBe(1);
    expect(c.result.projectResourcesLinked).toBe(1);
  });

  it('adds nothing, and removes nothing, when the group already has what the document lists', async () => {
    const { support, deps } = build({
      groupPermissionIds: ['p-1', 'dropped'],
      projectPermissionIds: ['p-1'],
      projectResourceIds: ['res-1'],
    });
    const added = await support.linkGroupPermissions(ctx(), groupId, [
      { id: 'p-1', resourceId: 'res-1' },
    ]);
    expect(added).toBe(0);
    expect(deps.groupPermissions.addGroupPermissionsForCdmImport).not.toHaveBeenCalled();
    expect(Object.keys(deps.groupPermissions)).not.toContain('removeGroupPermission');
  });

  it('gives a role the direct permissions it lacks', async () => {
    const { support, deps } = build({
      rolePermissionIds: ['p-1'],
      projectRolePermissionIds: ['p-1'],
      projectPermissionIds: ['p-1', 'p-2'],
      projectResourceIds: ['res-1'],
    });
    const c = ctx();

    const counts = await support.linkRolePermissions(c, roleId, [
      { id: 'p-1', resourceId: 'res-1' },
      { id: 'p-2', resourceId: 'res-1' },
    ]);

    expect(counts).toEqual({ rolePermissions: 1, projectRolePermissions: 1 });
    expect(deps.rolePermissions.assignRolePermission).toHaveBeenCalledTimes(1);
    expect(deps.rolePermissions.assignRolePermission).toHaveBeenCalledWith(
      { roleId, permissionId: 'p-2', scope },
      c.tx
    );
  });

  it('links a role to a group only when it is not linked yet', async () => {
    const linked = build({ roleGroupIds: [groupId] });
    expect(await linked.support.ensureRoleGroup(ctx(), roleId, groupId)).toBe(false);
    expect(linked.deps.roleGroups.addRoleGroup).not.toHaveBeenCalled();

    const missing = build({ roleGroupIds: [] });
    expect(await missing.support.ensureRoleGroup(ctx(), roleId, groupId)).toBe(true);
    expect(missing.deps.roleGroups.addRoleGroup).toHaveBeenCalledWith(
      { roleId, groupId },
      expect.anything()
    );
  });
});
