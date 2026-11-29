import type { CdmApplyContext } from '@grantjs/core';
import { describe, expect, it, vi } from 'vitest';

import { ensureCdmDocumentGroup } from '@/lib/cdm/cdm-document-group.lib';

const projectId = '10000000-0000-4000-8000-000000000011';

function setup(groups: Record<string, Record<string, unknown>>) {
  const builder = {
    createDocumentGroup: vi.fn(async (_p: string, key: string) => ({
      groupId: `id-${key}`,
      groupPermissions: 2,
      projectGroups: 1,
      projectPermissions: 3,
      projectResources: 4,
    })),
  };
  const groupTags = { addGroupTag: vi.fn().mockResolvedValue(undefined) };
  const ctx = {
    projectId,
    tx: { __tx: true },
    lookupResolvedRef: vi.fn((ref: { permissionKey?: string }) => ({
      id: `perm-${ref.permissionKey}`,
    })),
    result: {
      groupsCreated: 0,
      groupPermissionsLinked: 0,
      projectGroupsLinked: 0,
      projectPermissionsLinked: 0,
      projectResourcesLinked: 0,
      groupTagsLinked: 0,
    },
    produced: {
      groupIdsByKey: new Map<string, string>(),
      tagIds: new Map([['t1', 'tag-1']]),
    },
    documentGroupsByKey: new Map(Object.entries(groups)),
  };
  const run = (groupKey: string, permissionRefs: { permissionKey: string }[] = []) =>
    ensureCdmDocumentGroup(
      { builder: builder as never, groupTags: groupTags as never },
      ctx as unknown as CdmApplyContext,
      { groupKey, permissionRefs, position: 'roles[0]' },
      ctx.tx as never
    );
  return { builder, groupTags, ctx, run };
}

describe('ensureCdmDocumentGroup', () => {
  it('creates the group under its document key with what the entry carries', async () => {
    const { builder, groupTags, ctx, run } = setup({
      'g-1': {
        key: 'g-1',
        name: ' Support ',
        description: ' Helps ',
        searchable: { team: 'support' },
        metadata: { tier: 1 },
        tags: ['t1'],
        primaryTag: 't1',
      },
    });

    const out = await run('g-1', [{ permissionKey: 'p1' }]);

    expect(out).toEqual({ groupId: 'id-g-1', created: true });
    const call = builder.createDocumentGroup.mock.calls[0] as unknown as unknown[];
    expect(call[1]).toBe('g-1');
    expect(call[2]).toBe('Support');
    expect(call[3]).toBe('Helps');
    expect(call[4]).toEqual([{ id: 'perm-p1' }]);
    expect(call[5]).toMatchObject({ tier: 1 });
    expect(groupTags.addGroupTag).toHaveBeenCalledWith(
      { groupId: 'id-g-1', tagId: 'tag-1', isPrimary: true },
      ctx.tx
    );
    expect(ctx.produced.groupIdsByKey.get('g-1')).toBe('id-g-1');
    expect(ctx.result).toMatchObject({
      groupsCreated: 1,
      groupPermissionsLinked: 2,
      projectGroupsLinked: 1,
      projectPermissionsLinked: 3,
      projectResourcesLinked: 4,
      groupTagsLinked: 1,
    });
  });

  it('creates a group once: a second reference gets the same row and counts nothing', async () => {
    const { builder, ctx, run } = setup({ 'g-1': { key: 'g-1', name: 'G' } });

    await run('g-1');
    const again = await run('g-1');

    expect(again).toEqual({ groupId: 'id-g-1', created: false });
    expect(builder.createDocumentGroup).toHaveBeenCalledTimes(1);
    expect(ctx.result.groupsCreated).toBe(1);
  });

  it('refuses a key with no groups[] entry, starting with the position', async () => {
    const { builder, run } = setup({});

    await expect(run('g-nowhere')).rejects.toThrow(
      "roles[0]: unknown groupKey 'g-nowhere'; must appear in the groups section"
    );
    expect(builder.createDocumentGroup).not.toHaveBeenCalled();
  });

  it('refuses a group tag that is not in tags[]', async () => {
    const { run } = setup({ 'g-1': { key: 'g-1', name: 'G', tags: ['t-missing'] } });

    await expect(run('g-1')).rejects.toThrow(/groups\[g-1\]: unknown tagKey 't-missing'/);
  });

  it('falls back to the key for a blank name', async () => {
    const { builder, run } = setup({ 'g-1': { key: 'g-1', name: '  ' } });

    await run('g-1');

    expect((builder.createDocumentGroup.mock.calls[0] as unknown as unknown[])[2]).toBe('g-1');
  });
});
