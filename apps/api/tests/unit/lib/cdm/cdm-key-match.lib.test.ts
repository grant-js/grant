import { CdmModeStrategy, CdmOnConflict } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { CDM_IMPORT_METADATA_KEY, CDM_SOURCE_METADATA_KEY } from '@/constants/cdm-import.constants';
import {
  buildMatchedCdmMetadata,
  cdmConflictAction,
  isSameJson,
  matchCdmRowsByKey,
  resolveCdmConflict,
  syncTagPivots,
} from '@/lib/cdm/cdm-key-match.lib';
import { buildExternalKey } from '@/lib/cdm/identity.lib';

const projectId = '10000000-0000-4000-8000-000000000011';
const tx = { __tx: true } as never;

const keyedRow = (id: string, externalKey: string, createdAt: string) => ({
  id,
  externalKey,
  createdAt: new Date(createdAt),
  row: { id, name: `Secret name ${id}` },
});

function repoWith(keyed: unknown[], unmarked: Array<{ id: string }> = []) {
  return {
    listCdmKeyedRows: vi.fn().mockResolvedValue(keyed),
    listUnmarkedProjectRows: vi.fn().mockResolvedValue(unmarked),
  };
}

describe('matchCdmRowsByKey', () => {
  it('matches a key to the row carrying its import marker, in one query per kind', async () => {
    const repo = repoWith([
      keyedRow('r1', 'k-1', '2026-01-01'),
      keyedRow('r2', 'k-2', '2026-01-02'),
    ]);
    const result = { warnings: [] as string[] };

    const matches = await matchCdmRowsByKey(repo as never, {
      kind: 'role',
      projectId,
      keys: ['k-1', 'k-2', 'k-3'],
      result,
      tx,
    });

    expect(repo.listCdmKeyedRows).toHaveBeenCalledTimes(1);
    expect(repo.listCdmKeyedRows).toHaveBeenCalledWith(
      'role',
      projectId,
      ['k-1', 'k-2', 'k-3'],
      tx
    );
    expect([...matches.keys()]).toEqual(['k-1', 'k-2']);
    expect(matches.get('k-1')).toMatchObject({ id: 'r1', adopted: false });
    expect(result.warnings).toEqual([]);
  });

  it('matches the oldest of several rows with one key and warns with the kind and the counts only', async () => {
    // The repository returns rows oldest first (created_at, id).
    const repo = repoWith([
      keyedRow('id-a', 'k-1', '2026-01-01'),
      keyedRow('id-b', 'k-1', '2026-01-02'),
      keyedRow('id-c', 'k-1', '2026-01-03'),
      keyedRow('other-old', 'k-2', '2026-01-01'),
      keyedRow('other-new', 'k-2', '2026-01-04'),
    ]);
    const result = { warnings: [] as string[] };

    const matches = await matchCdmRowsByKey(repo as never, {
      kind: 'tag',
      projectId,
      keys: ['k-1', 'k-2'],
      result,
      tx,
    });

    expect(matches.get('k-1')?.id).toBe('id-a');
    expect(matches.get('k-2')?.id).toBe('other-old');
    expect(result.warnings).toEqual([
      'tags: 3 duplicate row(s) for 2 key(s) in this project; each key matched its oldest row and nothing was deleted',
    ]);
    for (const leak of ['k-1', 'k-2', 'id-', 'Secret name']) {
      expect(result.warnings.join(' ')).not.toContain(leak);
    }
  });

  it('adopts a row made outside CDM whose generated key is the key, and only that row', async () => {
    const wantedKey = buildExternalKey('role', 'ui-role-1');
    const repo = repoWith([], [{ id: 'ui-role-1' }, { id: 'ui-role-2' }]);

    const matches = await matchCdmRowsByKey(repo as never, {
      kind: 'role',
      projectId,
      keys: [wantedKey, 'cdm-role-0000000000000000', 'plain-key'],
      result: { warnings: [] },
      tx,
    });

    expect([...matches.keys()]).toEqual([wantedKey]);
    expect(matches.get(wantedKey)).toMatchObject({ id: 'ui-role-1', adopted: true });
    expect(repo.listUnmarkedProjectRows).toHaveBeenCalledWith('role', projectId, tx);
  });

  it('prefers the import marker over adoption for the same key', async () => {
    const key = buildExternalKey('group', 'g-1');
    const repo = repoWith([keyedRow('marked', key, '2026-01-01')], [{ id: 'g-1' }]);

    const matches = await matchCdmRowsByKey(repo as never, {
      kind: 'group',
      projectId,
      keys: [key],
      result: { warnings: [] },
      tx,
    });

    expect(matches.get(key)).toMatchObject({ id: 'marked', adopted: false });
    expect(repo.listUnmarkedProjectRows).not.toHaveBeenCalled();
  });

  it('never looks for rows to adopt unless a key looks generated for the kind', async () => {
    const repo = repoWith([]);
    await matchCdmRowsByKey(repo as never, {
      kind: 'tag',
      projectId,
      keys: ['t-alpha', buildExternalKey('role', 'x')],
      result: { warnings: [] },
      tx,
    });
    expect(repo.listUnmarkedProjectRows).not.toHaveBeenCalled();
  });

  it('adopts nothing for resources and permissions: their catalog rows bind by id', async () => {
    for (const kind of ['resource', 'permission'] as const) {
      const key = buildExternalKey(kind, 'x-1');
      const repo = repoWith([], [{ id: 'x-1' }]);
      const matches = await matchCdmRowsByKey(repo as never, {
        kind,
        projectId,
        keys: [key],
        result: { warnings: [] },
        tx,
      });
      expect(matches.size).toBe(0);
      expect(repo.listUnmarkedProjectRows).not.toHaveBeenCalled();
    }
  });

  it('asks nothing for an empty key list', async () => {
    const repo = repoWith([]);
    const matches = await matchCdmRowsByKey(repo as never, {
      kind: 'role',
      projectId,
      keys: ['', ''],
      result: { warnings: [] },
      tx,
    });
    expect(matches.size).toBe(0);
    expect(repo.listCdmKeyedRows).not.toHaveBeenCalled();
  });
});

describe('mode.onConflict', () => {
  const merge = (onConflict?: CdmOnConflict | null) => ({
    modeStrategy: CdmModeStrategy.Merge,
    onConflict,
  });

  it('reads omitted, null and update as update; skip and fail as themselves', () => {
    expect(cdmConflictAction(merge())).toBe('update');
    expect(cdmConflictAction(merge(null))).toBe('update');
    expect(cdmConflictAction(merge(CdmOnConflict.Update))).toBe('update');
    expect(cdmConflictAction(merge(CdmOnConflict.Skip))).toBe('skip');
    expect(cdmConflictAction(merge(CdmOnConflict.Fail))).toBe('fail');
  });

  it('a replace ignores it', () => {
    for (const onConflict of [CdmOnConflict.Skip, CdmOnConflict.Fail]) {
      expect(cdmConflictAction({ modeStrategy: CdmModeStrategy.Replace, onConflict })).toBe(
        'update'
      );
    }
  });

  it('resolveCdmConflict rewrites on update, remembers the row on skip, throws on fail', () => {
    const match = { id: 'row-1', row: {}, adopted: false };
    const skippedRowIds = new Set<string>();

    expect(resolveCdmConflict({ ...merge(), skippedRowIds }, match, 'roles[a]')).toBe(true);
    expect(skippedRowIds.size).toBe(0);
    expect(
      resolveCdmConflict({ ...merge(CdmOnConflict.Skip), skippedRowIds }, match, 'roles[a]')
    ).toBe(false);
    expect([...skippedRowIds]).toEqual(['row-1']);
    expect(() =>
      resolveCdmConflict({ ...merge(CdmOnConflict.Fail), skippedRowIds }, match, 'roles[a]')
    ).toThrow(
      /^roles\[a\]: a row with this key already exists in the project and mode\.onConflict is fail$/
    );
  });
});

describe('buildMatchedCdmMetadata', () => {
  it('writes the marker and replaces cdmSource, keeping other top-level keys', () => {
    const metadata = buildMatchedCdmMetadata({
      existing: {
        [CDM_IMPORT_METADATA_KEY]: {
          projectId: 'old',
          kind: 'role',
          externalKey: 'old',
          secretFingerprint: 'x',
        },
        [CDM_SOURCE_METADATA_KEY]: { dropped: true, searchable: { a: 1 } },
        madeInUi: 'kept',
      },
      projectId,
      kind: 'role',
      externalKey: 'k-1',
      importerMetadata: { origin: 'doc' },
      searchable: { level: 'editor' },
    });

    expect(metadata).toEqual({
      madeInUi: 'kept',
      [CDM_IMPORT_METADATA_KEY]: { projectId, kind: 'role', externalKey: 'k-1' },
      [CDM_SOURCE_METADATA_KEY]: { origin: 'doc', searchable: { level: 'editor' } },
    });
  });

  it('adopts a row with no marker and no metadata at all', () => {
    expect(
      buildMatchedCdmMetadata({
        existing: null,
        projectId,
        kind: 'tag',
        externalKey: 'cdm-tag-0123456789abcdef',
        importerMetadata: null,
      })
    ).toEqual({
      [CDM_IMPORT_METADATA_KEY]: {
        projectId,
        kind: 'tag',
        externalKey: 'cdm-tag-0123456789abcdef',
      },
    });
  });

  it('refuses a reserved key in the document metadata, like a create does', () => {
    expect(() =>
      buildMatchedCdmMetadata({
        existing: {},
        projectId,
        kind: 'role',
        externalKey: 'k',
        importerMetadata: { [CDM_IMPORT_METADATA_KEY]: {} },
      })
    ).toThrow(/reserved top-level key/);
  });
});

describe('isSameJson', () => {
  it('ignores object key order, not array order', () => {
    expect(isSameJson({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
    expect(isSameJson({ c: [1, 2] }, { c: [2, 1] })).toBe(false);
  });

  it('treats null and undefined alike, and a missing key as undefined', () => {
    expect(isSameJson(null, undefined)).toBe(true);
    expect(isSameJson({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(isSameJson({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(isSameJson({ a: null }, {})).toBe(false);
  });
});

describe('syncTagPivots', () => {
  const port = () => ({
    add: vi.fn().mockResolvedValue(undefined),
    setPrimary: vi.fn().mockResolvedValue(undefined),
  });

  it('links the missing tags and counts them, leaving the ones the owner has', async () => {
    const p = port();
    const linked = await syncTagPivots(
      p,
      'owner',
      [
        { tagId: 't1', isPrimary: false },
        { tagId: 't2', isPrimary: false },
      ],
      [{ tagId: 't1', isPrimary: false }]
    );
    expect(linked).toBe(1);
    expect(p.add).toHaveBeenCalledWith('owner', 't2', false);
    expect(p.setPrimary).not.toHaveBeenCalled();
  });

  it('never unlinks a tag the document does not list', async () => {
    const p = port();
    await syncTagPivots(
      p,
      'owner',
      [{ tagId: 't1', isPrimary: false }],
      [
        { tagId: 't1', isPrimary: false },
        { tagId: 'dropped', isPrimary: false },
      ]
    );
    expect(p.add).not.toHaveBeenCalled();
    expect(p.setPrimary).not.toHaveBeenCalled();
  });

  it('moves the primary flag: sets the new one, clears the old one the document does not list', async () => {
    const p = port();
    await syncTagPivots(
      p,
      'owner',
      [{ tagId: 't2', isPrimary: true }],
      [
        { tagId: 't2', isPrimary: false },
        { tagId: 'old', isPrimary: true },
      ]
    );
    expect(p.setPrimary).toHaveBeenCalledWith('owner', 't2', true);
    expect(p.setPrimary).toHaveBeenCalledWith('owner', 'old', false);
  });

  it('keeps an existing primary when the document names none', async () => {
    const p = port();
    await syncTagPivots(
      p,
      'owner',
      [{ tagId: 't2', isPrimary: false }],
      [{ tagId: 'old', isPrimary: true }]
    );
    expect(p.setPrimary).not.toHaveBeenCalled();
    expect(p.add).toHaveBeenCalledWith('owner', 't2', false);
  });
});
