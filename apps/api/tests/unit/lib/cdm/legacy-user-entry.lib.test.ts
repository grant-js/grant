import { CdmFindBy } from '@grantjs/schema';
import { describe, expect, it } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import { buildExternalKey } from '@/lib/cdm/identity.lib';
import { isLegacyExportUserEntry } from '@/lib/cdm/legacy-user-entry.lib';

type User = CdmDocumentInput['users'][number];

const GENERATED = buildExternalKey('user', 'some-id', 'Person');

const legacy = (over: Partial<User> = {}): User =>
  ({
    key: { value: GENERATED, findBy: CdmFindBy.Key },
    name: 'Person',
    roles: [],
    groups: [],
    permissions: [],
    tags: [],
    primaryTag: null,
    apiKeys: [],
    metadata: { grantUserId: '50000000-0000-4000-8000-000000000001' },
    ...over,
  }) as User;

describe('isLegacyExportUserEntry', () => {
  it('matches the bare duplicate an export from 1.32.0 wrote', () => {
    expect(isLegacyExportUserEntry(legacy())).toBe(true);
  });

  it('matches with findBy absent and with optional collections missing', () => {
    expect(
      isLegacyExportUserEntry(
        legacy({
          key: { value: GENERATED } as User['key'],
          roles: undefined,
          groups: undefined,
          permissions: undefined,
          apiKeys: undefined,
          password: null,
        })
      )
    ).toBe(true);
  });

  const negatives: [string, User][] = [
    ['has a role', legacy({ roles: ['role-a'] })],
    ['has a group', legacy({ groups: ['group-a'] })],
    ['has a direct permission', legacy({ permissions: ['docs:read'] })],
    ['has a tag', legacy({ tags: ['tag-a'] })],
    ['has a primary tag', legacy({ primaryTag: 'tag-a' })],
    [
      'has an apiKey',
      legacy({ apiKeys: [{ key: 'k', clientSecret: null }] as unknown as User['apiKeys'] }),
    ],
    [
      'has a password',
      legacy({
        password: { algorithm: 'bcrypt', hash: 'x' } as unknown as User['password'],
      }),
    ],
    ['lacks metadata.grantUserId', legacy({ metadata: { other: 'x' } })],
    ['has null metadata', legacy({ metadata: null })],
    ['has a non-string grantUserId', legacy({ metadata: { grantUserId: 7 } })],
    ['has a non-generated key', legacy({ key: { value: 'ada', findBy: CdmFindBy.Key } })],
    [
      'has a key that only starts with cdm-user-',
      legacy({ key: { value: 'cdm-user-alice', findBy: CdmFindBy.Key } }),
    ],
    ['is findBy email', legacy({ key: { value: GENERATED, findBy: CdmFindBy.Email } })],
    ['is findBy id', legacy({ key: { value: GENERATED, findBy: CdmFindBy.Id } })],
  ];

  it.each(negatives)('does not match an entry that %s', (_label, user) => {
    expect(isLegacyExportUserEntry(user)).toBe(false);
  });
});
