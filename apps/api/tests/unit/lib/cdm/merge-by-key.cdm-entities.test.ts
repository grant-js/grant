/**
 * Merge by key for the tag, resource and permission handlers: a key that names a row of the
 * project is updated in place (or skipped, or refused, per `mode.onConflict`), never created
 * again; a key that names nothing is created as before. The matching itself is covered in
 * `cdm-key-match.lib.test.ts`; the real database in the round-trip integration test.
 */
import type { CdmApplyContext } from '@grantjs/core';
import { CdmModeStrategy, CdmOnConflict, Scope, SyncProjectResult, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { CDM_IMPORT_METADATA_KEY, CDM_SOURCE_METADATA_KEY } from '@/constants/cdm-import.constants';
import { PermissionCdmEntity } from '@/lib/cdm/entities/permission.cdm-entity';
import { ResourceCdmEntity } from '@/lib/cdm/entities/resource.cdm-entity';
import { TagCdmEntity } from '@/lib/cdm/entities/tag.cdm-entity';

const projectId = '10000000-0000-4000-8000-000000000011';
const accountId = '20000000-0000-4000-8000-000000000020';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };
const rowId = '30000000-0000-4000-8000-000000000001';
const resourceId = '30000000-0000-4000-8000-000000000002';

const COUNTERS = [
  'rolesCreated',
  'groupsCreated',
  'roleGroupsLinked',
  'groupPermissionsLinked',
  'projectRolesLinked',
  'projectGroupsLinked',
  'projectPermissionsLinked',
  'projectResourcesLinked',
  'projectUsersEnsured',
  'usersCreated',
  'userRolesAssigned',
  'projectUserApiKeysCreated',
  'projectUserApiKeysUnchanged',
  'projectUserApiKeysRotated',
  'projectUserApiKeysDeleted',
  'projectUserApiKeysSkippedNoSecret',
  'passwordsImported',
  'passwordsUpdated',
  'passwordsUnchanged',
  'passwordsSkippedExisting',
  'usersSkippedTombstoned',
  'usersKeyedFromUnknownId',
  'usersSkippedLegacyExportEntry',
  'catalogRowsBoundBySlug',
  'usersRenamed',
  'projectDisplayNamesUpdated',
  'tagsCreated',
  'projectTagsLinked',
  'roleTagsLinked',
  'groupTagsLinked',
  'userTagsLinked',
  'resourcesCreated',
  'permissionsCreated',
  'rolesUpdated',
  'groupsUpdated',
  'tagsUpdated',
  'resourcesUpdated',
  'permissionsUpdated',
  'projectUserApiKeysUpdated',
] as const;

function applyCtx(options?: {
  onConflict?: CdmOnConflict | null;
  modeStrategy?: CdmModeStrategy;
}): CdmApplyContext {
  const result = {
    projectId,
    importId: null,
    ...Object.fromEntries(COUNTERS.map((c) => [c, 0])),
    warnings: [],
  } as unknown as SyncProjectResult;
  return {
    projectId,
    scope,
    tx: { __tx: true },
    lookupResolvedRef: () => ({}),
    result,
    produced: {
      roleIdsByKey: new Map(),
      tagIds: new Map(),
      resourceIds: new Map([['res-1', resourceId]]),
      permissionIds: new Map(),
      userIds: new Map(),
      userNamesByKey: new Map(),
      groupIdsByKey: new Map(),
    },
    documentGroupsByKey: new Map(),
    assignmentUserIds: new Set(),
    skippedUserKeys: new Set(),
    modeStrategy: options?.modeStrategy ?? CdmModeStrategy.Merge,
    onConflict: options?.onConflict ?? null,
    skippedRowIds: new Set(),
  };
}

const marker = (kind: string, key: string) => ({
  [CDM_IMPORT_METADATA_KEY]: { projectId, kind, externalKey: key },
});

const keyed = (key: string, row: Record<string, unknown>) => [
  { id: rowId, externalKey: key, createdAt: new Date('2026-01-01'), row: { id: rowId, ...row } },
];

const importRepoMatching = (rows: unknown[]) => ({
  listCdmKeyedRows: vi.fn().mockResolvedValue(rows),
  listUnmarkedProjectRows: vi.fn().mockResolvedValue([]),
});

describe('TagCdmEntity: merge by key', () => {
  const tagRow = {
    name: 'Alpha',
    color: 'blue',
    metadata: { ...marker('tag', 't-1'), [CDM_SOURCE_METADATA_KEY]: { n: 1 } },
  };
  const build = (rows: unknown[]) => {
    const tags = { createTag: vi.fn(), updateTag: vi.fn().mockResolvedValue(undefined) };
    const projectTags = { addProjectTag: vi.fn() };
    const handler = new TagCdmEntity(
      importRepoMatching(rows) as never,
      {} as never,
      tags as never,
      projectTags as never
    );
    return { handler, tags, projectTags };
  };

  it('updates the matched tag in place, publishes its id, creates nothing', async () => {
    const { handler, tags, projectTags } = build(keyed('t-1', tagRow));
    const ctx = applyCtx();

    await handler.apply(ctx, [{ key: 't-1', name: 'Alpha 2', color: 'red', metadata: { n: 2 } }]);

    expect(tags.createTag).not.toHaveBeenCalled();
    expect(projectTags.addProjectTag).not.toHaveBeenCalled();
    expect(tags.updateTag).toHaveBeenCalledWith(
      rowId,
      {
        scope,
        name: 'Alpha 2',
        color: 'red',
        metadata: { ...marker('tag', 't-1'), [CDM_SOURCE_METADATA_KEY]: { n: 2 } },
      },
      ctx.tx
    );
    expect(ctx.produced.tagIds.get('t-1')).toBe(rowId);
    expect(ctx.result.tagsUpdated).toBe(1);
    expect(ctx.result.tagsCreated).toBe(0);
  });

  it('writes nothing when the row already says what the document says', async () => {
    const { handler, tags } = build(keyed('t-1', tagRow));
    const ctx = applyCtx();

    await handler.apply(ctx, [{ key: 't-1', name: 'Alpha', color: 'blue', metadata: { n: 1 } }]);

    expect(tags.updateTag).not.toHaveBeenCalled();
    expect(ctx.result.tagsUpdated).toBe(0);
    expect(ctx.produced.tagIds.get('t-1')).toBe(rowId);
  });

  it('creates a tag whose key matches nothing', async () => {
    const { handler, tags } = build([]);
    tags.createTag.mockResolvedValue({ id: 'new-tag' });
    const ctx = applyCtx();

    await handler.apply(ctx, [{ key: 't-9', name: 'Nine', color: 'red' }]);

    expect(tags.createTag).toHaveBeenCalledTimes(1);
    expect(ctx.result.tagsCreated).toBe(1);
    expect(ctx.result.tagsUpdated).toBe(0);
  });

  it('onConflict skip leaves the matched tag as it is but still publishes its id', async () => {
    const { handler, tags } = build(keyed('t-1', tagRow));
    const ctx = applyCtx({ onConflict: CdmOnConflict.Skip });

    await handler.apply(ctx, [{ key: 't-1', name: 'Other', color: 'red' }]);

    expect(tags.updateTag).not.toHaveBeenCalled();
    expect(ctx.produced.tagIds.get('t-1')).toBe(rowId);
    expect(ctx.skippedRowIds?.has(rowId)).toBe(true);
  });

  it('onConflict fail refuses the match; a replace ignores the option', async () => {
    const failing = build(keyed('t-1', tagRow));
    await expect(
      failing.handler.apply(applyCtx({ onConflict: CdmOnConflict.Fail }), [
        { key: 't-1', name: 'Alpha', color: 'blue' },
      ])
    ).rejects.toThrow(/tags\[t-1\].*mode\.onConflict is fail/);

    const replace = build(keyed('t-1', tagRow));
    const ctx = applyCtx({ onConflict: CdmOnConflict.Fail, modeStrategy: CdmModeStrategy.Replace });
    await replace.handler.apply(ctx, [{ key: 't-1', name: 'Other', color: 'red' }]);
    expect(replace.tags.updateTag).toHaveBeenCalledTimes(1);
  });
});

describe('ResourceCdmEntity: merge by key', () => {
  const resourceRow = {
    name: 'Docs',
    slug: 'docs',
    description: null,
    actions: ['read'],
    metadata: marker('resource', 'res-1'),
  };
  const build = (rows: unknown[]) => {
    const resources = {
      createResource: vi.fn().mockResolvedValue({ id: 'new-res' }),
      updateResource: vi.fn().mockResolvedValue(undefined),
      getResourceById: vi.fn(),
    };
    const projectResources = { addProjectResource: vi.fn().mockResolvedValue(undefined) };
    const handler = new ResourceCdmEntity(
      importRepoMatching(rows) as never,
      {} as never,
      resources as never,
      projectResources as never
    );
    return { handler, resources, projectResources };
  };

  it('updates a matched custom resource in place', async () => {
    const { handler, resources, projectResources } = build(keyed('res-1', resourceRow));
    const ctx = applyCtx();

    await handler.apply(ctx, [
      { key: 'res-1', slug: 'docs', name: 'Docs', description: 'More', actions: ['read', 'write'] },
    ]);

    expect(resources.createResource).not.toHaveBeenCalled();
    expect(projectResources.addProjectResource).not.toHaveBeenCalled();
    expect(resources.updateResource).toHaveBeenCalledWith(
      {
        id: rowId,
        input: {
          scope,
          name: 'Docs',
          slug: 'docs',
          description: 'More',
          actions: ['read', 'write'],
          metadata: marker('resource', 'res-1'),
        },
      },
      ctx.tx
    );
    expect(ctx.produced.resourceIds.get('res-1')).toBe(rowId);
    expect(ctx.result.resourcesUpdated).toBe(1);
    expect(ctx.result.resourcesCreated).toBe(0);
  });

  it('writes nothing when nothing differs', async () => {
    const { handler, resources } = build(keyed('res-1', resourceRow));
    const ctx = applyCtx();

    await handler.apply(ctx, [
      { key: 'res-1', slug: 'docs', name: 'Docs', description: null, actions: ['read'] },
    ]);

    expect(resources.updateResource).not.toHaveBeenCalled();
    expect(ctx.result.resourcesUpdated).toBe(0);
  });

  it('looks up only the custom resources: a catalog snapshot row binds by id as before', async () => {
    const importRepo = importRepoMatching([]);
    const resources = {
      createResource: vi.fn(),
      updateResource: vi.fn(),
      getResourceById: vi.fn(),
    };
    const handler = new ResourceCdmEntity(
      importRepo as never,
      {} as never,
      resources as never,
      { addProjectResource: vi.fn() } as never
    );
    resources.getResourceById.mockResolvedValue({ id: 'cat-1', slug: 'catalog' });

    await handler.apply(applyCtx(), [
      {
        key: 'cdm-resource-0123456789abcdef',
        slug: 'catalog',
        name: 'Catalog',
        actions: ['read'],
        metadata: { cdmExportCatalogSnapshot: true, grantResourceId: 'cat-1' },
      },
    ]);

    expect(importRepo.listCdmKeyedRows).not.toHaveBeenCalled();
    expect(resources.createResource).not.toHaveBeenCalled();
    expect(resources.updateResource).not.toHaveBeenCalled();
  });
});

describe('PermissionCdmEntity: merge by key', () => {
  const permissionRow = {
    name: 'Docs:read',
    description: null,
    action: 'read',
    resourceId,
    condition: null,
    metadata: marker('permission', 'perm-1'),
  };
  const build = (rows: unknown[]) => {
    const permissions = {
      createPermission: vi.fn().mockResolvedValue({ id: 'new-perm' }),
      updatePermission: vi.fn().mockResolvedValue(undefined),
    };
    const projectPermissions = { addProjectPermission: vi.fn().mockResolvedValue(undefined) };
    const handler = new PermissionCdmEntity(
      importRepoMatching(rows) as never,
      {} as never,
      permissions as never,
      projectPermissions as never,
      {} as never
    );
    return { handler, permissions, projectPermissions };
  };
  const document = (overrides: Record<string, unknown> = {}) => ({
    key: 'perm-1',
    resource: 'res-1',
    action: 'read',
    name: 'Docs:read',
    ...overrides,
  });

  it('updates a matched custom permission in place, with its condition', async () => {
    const { handler, permissions, projectPermissions } = build(keyed('perm-1', permissionRow));
    const ctx = applyCtx();
    const condition = { StringEquals: { 'metadata.department': 'sales' } };

    await handler.apply(ctx, [document({ condition })] as never);

    expect(permissions.createPermission).not.toHaveBeenCalled();
    expect(projectPermissions.addProjectPermission).not.toHaveBeenCalled();
    expect(permissions.updatePermission).toHaveBeenCalledWith(
      rowId,
      {
        scope,
        name: 'Docs:read',
        description: null,
        action: 'read',
        resourceId,
        condition,
        metadata: marker('permission', 'perm-1'),
      },
      ctx.tx
    );
    expect(ctx.produced.permissionIds.get('perm-1')).toBe(rowId);
    expect(ctx.result.permissionsUpdated).toBe(1);
    expect(ctx.result.permissionsCreated).toBe(0);
  });

  it('writes nothing when nothing differs, and skip leaves a differing one alone', async () => {
    const same = build(keyed('perm-1', permissionRow));
    const sameCtx = applyCtx();
    await same.handler.apply(sameCtx, [document()] as never);
    expect(same.permissions.updatePermission).not.toHaveBeenCalled();
    expect(sameCtx.result.permissionsUpdated).toBe(0);

    const skipped = build(keyed('perm-1', permissionRow));
    const skipCtx = applyCtx({ onConflict: CdmOnConflict.Skip });
    await skipped.handler.apply(skipCtx, [document({ name: 'Renamed' })] as never);
    expect(skipped.permissions.updatePermission).not.toHaveBeenCalled();
    expect(skipCtx.produced.permissionIds.get('perm-1')).toBe(rowId);
  });

  it('creates a permission whose key matches nothing', async () => {
    const { handler, permissions } = build([]);
    const ctx = applyCtx();

    await handler.apply(ctx, [document({ key: 'perm-9' })] as never);

    expect(permissions.createPermission).toHaveBeenCalledTimes(1);
    expect(ctx.result.permissionsCreated).toBe(1);
    expect(ctx.result.permissionsUpdated).toBe(0);
  });
});
