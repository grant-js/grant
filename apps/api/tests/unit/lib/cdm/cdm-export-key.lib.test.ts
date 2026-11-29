import { describe, expect, it } from 'vitest';

import { resolveCdmUserImporterKey } from '@/lib/cdm/cdm-export-key.lib';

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
