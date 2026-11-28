import { describe, expect, it } from 'vitest';

import {
  cdmExportKey,
  type CdmKeyedKind,
  cdmTagKeyById,
  resolveCdmUserImporterKey,
} from '@/lib/cdm/cdm-export-key.lib';
import { buildExternalKey } from '@/lib/cdm/identity.lib';

const projectId = '10000000-0000-4000-8000-000000000011';
const marker = (externalKey: unknown, over: Record<string, unknown> = {}) => ({
  cdmImport: { projectId, kind: 'user', externalKey, ...over },
});

describe('resolveCdmUserImporterKey', () => {
  it('reads the membership marker first, then the global one', () => {
    expect(
      resolveCdmUserImporterKey({
        projectId,
        membershipMetadata: marker('m'),
        globalMetadata: marker('g'),
      })
    ).toBe('m');
    expect(resolveCdmUserImporterKey({ projectId, globalMetadata: marker('g') })).toBe('g');
  });

  it('falls through a membership marker that has no usable key', () => {
    expect(
      resolveCdmUserImporterKey({
        projectId,
        membershipMetadata: marker('  '),
        globalMetadata: marker('g'),
      })
    ).toBe('g');
  });

  it('ignores markers of another project or kind', () => {
    expect(
      resolveCdmUserImporterKey({
        projectId,
        membershipMetadata: marker('m', { projectId: 'other' }),
        globalMetadata: marker('g', { kind: 'role' }),
      })
    ).toBeNull();
  });

  it('returns null for no metadata or a malformed marker', () => {
    expect(resolveCdmUserImporterKey({ projectId })).toBeNull();
    expect(
      resolveCdmUserImporterKey({ projectId, membershipMetadata: { cdmImport: ['x'] } })
    ).toBeNull();
  });
});

describe('cdmExportKey', () => {
  const kinds: CdmKeyedKind[] = ['tag', 'resource', 'permission', 'role', 'group'];
  const metadataOf = (kind: string, over: Record<string, unknown> = {}) => ({
    cdmImport: { projectId, kind, externalKey: 'importer-key', ...over },
  });

  it.each(kinds)('keeps the importer key of a %s the import created for this project', (kind) => {
    expect(cdmExportKey({ kind, projectId, grantId: 'id-1', metadata: metadataOf(kind) })).toBe(
      'importer-key'
    );
  });

  it.each(kinds)(
    'builds a %s key from the kind and the Grant id alone when there is no importer key',
    (kind) => {
      const key = cdmExportKey({ kind, projectId, grantId: 'id-1', metadata: {} });
      expect(key).toBe(buildExternalKey(kind, 'id-1'));
      expect(key).toMatch(new RegExp(`^cdm-${kind}-[a-f0-9]{16}$`));
      // Deterministic, and distinct per row.
      expect(cdmExportKey({ kind, projectId, grantId: 'id-1', metadata: null })).toBe(key);
      expect(cdmExportKey({ kind, projectId, grantId: 'id-2', metadata: {} })).not.toBe(key);
    }
  );

  it('ignores a marker of another project, another kind, with a blank key or a bad shape', () => {
    const generated = buildExternalKey('tag', 'id-1');
    const keyFor = (metadata: Record<string, unknown>) =>
      cdmExportKey({ kind: 'tag', projectId, grantId: 'id-1', metadata });
    expect(keyFor(metadataOf('tag', { projectId: 'other' }))).toBe(generated);
    expect(keyFor(metadataOf('resource'))).toBe(generated);
    expect(keyFor(metadataOf('tag', { externalKey: '  ' }))).toBe(generated);
    expect(keyFor(metadataOf('tag', { externalKey: 7 }))).toBe(generated);
    expect(keyFor({ cdmImport: ['x'] })).toBe(generated);
  });

  it('gives different kinds different generated keys for one Grant id', () => {
    const keys = kinds.map((kind) =>
      cdmExportKey({ kind, projectId, grantId: 'id-1', metadata: {} })
    );
    expect(new Set(keys).size).toBe(kinds.length);
  });
});

describe('cdmTagKeyById', () => {
  it('maps each tag of the project to the one key every section uses', () => {
    const map = cdmTagKeyById(projectId, [
      { tagId: 't1', metadata: metadataOfTag('imported') },
      { tagId: 't2', metadata: {} },
    ]);
    expect(map.get('t1')).toBe('imported');
    expect(map.get('t2')).toBe(buildExternalKey('tag', 't2'));
  });
});

function metadataOfTag(externalKey: string) {
  return { cdmImport: { projectId, kind: 'tag', externalKey } };
}
