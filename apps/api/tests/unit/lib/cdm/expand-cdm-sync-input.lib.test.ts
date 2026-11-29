import { CdmFindBy, CdmModeStrategy } from '@grantjs/schema';
import { describe, expect, it } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import {
  canonicalPermissionDocumentString,
  parseCdmPermissionDocumentString,
  serializePermissionRefForCdmDocument,
} from '@/lib/cdm/cdm-permission-document-ref.lib';
import { expandCdmSyncInput } from '@/lib/cdm/expand-cdm-sync-input.lib';
import { ValidationError } from '@/lib/errors';

const mode = {
  strategy: CdmModeStrategy.Merge,
  onConflict: null,
  confirmDestructive: false,
} as const;

describe('cdm-permission-document-ref.lib', () => {
  const permissionByKey = new Map(
    Object.entries({
      'cdm-perm-a': {
        key: 'cdm-perm-a',
        resource: 'res',
        action: 'read',
        name: 'R',
        description: null,
        condition: null,
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    })
  );

  it('serialize emits permissionKey when set', () => {
    expect(
      serializePermissionRefForCdmDocument({
        permissionKey: 'cdm-perm-a',
        resourceSlug: 'x',
        action: 'y',
        permissionId: null,
        condition: null,
      })
    ).toBe('cdm-perm-a');
  });

  it('serialize emits normalized slug:action for catalog refs', () => {
    expect(
      serializePermissionRefForCdmDocument({
        permissionKey: null,
        resourceSlug: 'Document',
        action: 'Read',
        permissionId: null,
        condition: null,
      })
    ).toBe('document:read');
  });

  it('parse resolves document permission key first', () => {
    const ref = parseCdmPermissionDocumentString('cdm-perm-a', permissionByKey);
    expect(ref.permissionKey).toBe('cdm-perm-a');
    expect(ref.resourceSlug).toBeNull();
  });

  it('parse falls back to catalog slug:action', () => {
    const ref = parseCdmPermissionDocumentString('Foo:Bar', permissionByKey);
    expect(ref.permissionKey).toBeNull();
    expect(ref.resourceSlug).toBe('foo');
    expect(ref.action).toBe('bar');
  });

  it('parse rejects empty and invalid catalog strings', () => {
    expect(() => parseCdmPermissionDocumentString('   ', permissionByKey)).toThrow(ValidationError);
    expect(() => parseCdmPermissionDocumentString('nocolon', permissionByKey)).toThrow(
      ValidationError
    );
    expect(() => parseCdmPermissionDocumentString(':read', permissionByKey)).toThrow(
      ValidationError
    );
  });

  it('canonical round-trips catalog ref', () => {
    expect(canonicalPermissionDocumentString('DOC:query', permissionByKey)).toBe('doc:query');
  });
});

describe('cdm-permission-document-ref.lib: conditions in catalog references', () => {
  const none = new Map();
  const condition = { StringEquals: { 'metadata.department': 'sales' }, Alpha: 1 };

  it('serializes a condition after the slug and action, keys sorted at every depth', () => {
    expect(
      serializePermissionRefForCdmDocument({ resourceSlug: 'Docs', action: 'Read', condition })
    ).toBe('docs:read?condition={"Alpha":1,"StringEquals":{"metadata.department":"sales"}}');
  });

  it('serializes no condition for null, an empty object or no condition at all', () => {
    for (const c of [null, undefined, {}]) {
      expect(
        serializePermissionRefForCdmDocument({ resourceSlug: 'docs', action: 'read', condition: c })
      ).toBe('docs:read');
    }
  });

  it('a reference with a condition parses back to the same condition', () => {
    const text = serializePermissionRefForCdmDocument({
      resourceSlug: 'docs',
      action: 'read',
      condition,
    })!;
    expect(parseCdmPermissionDocumentString(text, none)).toEqual({
      permissionKey: null,
      resourceSlug: 'docs',
      action: 'read',
      permissionId: null,
      condition,
    });
  });

  it('reads the condition in any key order, with colons and question marks inside it', () => {
    const ref = parseCdmPermissionDocumentString(
      'docs:read?condition={"b":"x?condition=y:z","a":{"d":1,"c":2}}',
      none
    );
    expect(ref.condition).toEqual({ a: { c: 2, d: 1 }, b: 'x?condition=y:z' });
    expect(ref.resourceSlug).toBe('docs');
    expect(ref.action).toBe('read');
  });

  it('still parses the earlier form, without a condition', () => {
    expect(parseCdmPermissionDocumentString('Docs:Read', none)).toMatchObject({
      resourceSlug: 'docs',
      action: 'read',
      condition: null,
    });
  });

  it('an empty condition object means none', () => {
    expect(parseCdmPermissionDocumentString('docs:read?condition={}', none).condition).toBeNull();
  });

  it.each(['docs:read?condition=nope', 'docs:read?condition=[1]', 'docs:read?condition=null'])(
    'refuses an invalid condition (%s) without echoing it',
    (text) => {
      expect(() => parseCdmPermissionDocumentString(text, none)).toThrow(
        'permissions[]: "docs:read" has an invalid condition (must be a JSON object)'
      );
    }
  );

  it('a declared key wins over the reference form, even when it contains the separator', () => {
    const key = 'weird:key?condition={}';
    const byKey = new Map([[key, { key } as never]]);
    expect(parseCdmPermissionDocumentString(key, byKey)).toMatchObject({ permissionKey: key });
  });

  it('canonicalises a reference whose condition keys are in another order', () => {
    expect(canonicalPermissionDocumentString('Docs:Read?condition={"b":1,"a":2}', none)).toBe(
      'docs:read?condition={"a":2,"b":1}'
    );
  });
});

describe('expandCdmSyncInput catalog permission strings', () => {
  it('expands role.permissions catalog refs into internal slug+action refs', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'r1',
          name: 'R1',
          description: null,
          groups: [],
          permissions: ['document:read', 'document:query'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates).toHaveLength(1);
    const refs = expanded.roleTemplates[0]!.permissionRefs;
    expect(refs).toHaveLength(2);
    expect(refs[0]).toMatchObject({
      resourceSlug: 'document',
      action: 'read',
      permissionKey: null,
    });
    expect(refs[1]).toMatchObject({
      resourceSlug: 'document',
      action: 'query',
      permissionKey: null,
    });
  });

  it('expands a role with no permissions and no groups into a template with empty permissionRefs', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'label-role',
          name: 'Label role',
          description: null,
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates).toHaveLength(1);
    expect(expanded.roleTemplates[0]!.externalKey).toBe('label-role');
    expect(expanded.roleTemplates[0]!.permissionRefs).toEqual([]);
  });

  it('expands a role with an explicit empty permissions list (the ETL shape) into empty permissionRefs', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'label-role',
          name: 'Label role',
          description: null,
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates).toHaveLength(1);
    expect(expanded.roleTemplates[0]!.permissionRefs).toEqual([]);
    expect(expanded.roleTemplates[0]!.documentGroups).toEqual([]);
  });

  it('expands a role linked to a group that carries no permissions into empty permissionRefs on the group path', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'role-g',
          name: 'Grouped label role',
          description: null,
          groups: ['grp-empty'],
          permissions: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [],
      groups: [
        {
          key: 'grp-empty',
          name: 'Empty group',
          description: null,
          permissions: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates).toHaveLength(1);
    expect(expanded.roleTemplates[0]!.permissionRefs).toEqual([]);
    expect(expanded.roleTemplates[0]!.documentGroups).toEqual([
      { groupKey: 'grp-empty', permissionRefs: [] },
    ]);
  });

  it('expands document permission keys alongside catalog refs', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'r1',
          name: 'R1',
          description: null,
          groups: [],
          permissions: ['pk1', 'other:action'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [
        {
          key: 'pk1',
          resource: 'res',
          action: 'read',
          name: 'N',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    const refs = expanded.roleTemplates[0]!.permissionRefs;
    expect(refs).toHaveLength(2);
    const keys = refs.map((r) => serializePermissionRefForCdmDocument(r)).sort();
    expect(keys).toEqual(['other:action', 'pk1']);
  });

  it('dedupes equivalent catalog refs', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'r1',
          name: 'R1',
          description: null,
          groups: [],
          permissions: ['a:b', 'A:B'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates[0]!.permissionRefs).toHaveLength(1);
  });

  it('user.permissions catalog strings become directPermissionRefs on assignment', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'u1', findBy: CdmFindBy.Key },
          name: 'U',
          roles: [],
          groups: [],
          permissions: ['z:extra'],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.userAssignments).toHaveLength(1);
    expect(expanded.userAssignments[0]?.directPermissionRefs).toEqual([
      expect.objectContaining({ resourceSlug: 'z', action: 'extra', permissionKey: null }),
    ]);
    expect(expanded.roleTemplates.some((r) => r.externalKey.endsWith(':direct'))).toBe(false);
    expect(expanded.userAssignments[0]?.roleTemplateKeys).toEqual([]);
  });

  it('marks findBy=email users as email identities and normalizes the email key', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: '  User@Example.COM ', findBy: CdmFindBy.Email },
          name: 'U',
          roles: [],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };

    const expanded = expandCdmSyncInput(input);

    expect(expanded.provisionedUsers).toEqual([
      expect.objectContaining({
        externalKey: 'user@example.com',
        findBy: 'email',
      }),
    ]);
    expect(expanded.userAssignments[0]).toEqual(
      expect.objectContaining({
        userKey: 'user@example.com',
        userId: null,
      })
    );
  });

  it('marks findBy=key users as project-local CDM keys', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'legacy-user-key', findBy: CdmFindBy.Key },
          name: 'U',
          roles: [],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };

    const expanded = expandCdmSyncInput(input);

    expect(expanded.provisionedUsers[0]).toEqual(
      expect.objectContaining({
        externalKey: 'legacy-user-key',
        findBy: 'key',
      })
    );
  });

  it('carries key.grantUserId on a findBy=key user, and only there', () => {
    const grantUserId = '30000000-0000-4000-8000-000000000001';
    const user = (value: string, findBy: CdmFindBy, hint: string | null) => ({
      key: { value, findBy, grantUserId: hint },
      name: 'U',
      roles: [],
      groups: [],
      permissions: [],
      tags: [],
      primaryTag: null,
      apiKeys: [],
      metadata: null,
    });
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        user('hinted-key', CdmFindBy.Key, grantUserId),
        user('plain-key', CdmFindBy.Key, null),
        user('someone@example.com', CdmFindBy.Email, null),
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };

    const { provisionedUsers, userAssignments } = expandCdmSyncInput(input);

    expect(provisionedUsers.map((u) => [u.externalKey, u.grantUserId ?? null])).toEqual([
      ['hinted-key', grantUserId],
      ['plain-key', null],
      ['someone@example.com', null],
    ]);
    // The assignment keys the user by the document key, so the marker is written under it.
    expect(userAssignments[0]).toEqual(
      expect.objectContaining({ userKey: 'hinted-key', userId: null })
    );
  });

  it('rejects invalid findBy=email values', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'not-an-email', findBy: CdmFindBy.Email },
          name: 'U',
          roles: [],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };

    expect(() => expandCdmSyncInput(input)).toThrow(ValidationError);
  });

  it('strips legacy synthetic role keys and emits a warning', () => {
    const syntheticKey = 'synthetic:role:user:u1:direct';
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'u1', findBy: CdmFindBy.Key },
          name: 'U',
          roles: [syntheticKey, 'viewer'],
          groups: [],
          permissions: ['z:extra'],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.userAssignments[0]?.roleTemplateKeys).toEqual(['viewer']);
    expect(expanded.warnings.some((w) => w.includes(syntheticKey))).toBe(true);
    expect(expanded.userAssignments[0]?.directPermissionRefs).toHaveLength(1);
  });
});

describe('expandCdmSyncInput nested api keys', () => {
  it('preserves clientId and clientSecret on projectUserApiKeys slice', () => {
    const uid = '30000000-0000-4000-8000-000000000099';
    const clientId = 'bd92d4e7-eb30-4c6b-8a49-9c32d89ccf3a';
    const secret = 'x'.repeat(32);
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'r1',
          name: 'R',
          description: null,
          groups: [],
          permissions: ['perm1'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      users: [
        {
          key: { value: uid, findBy: CdmFindBy.Id },
          name: 'Demo',
          roles: ['r1'],
          groups: [],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [
            {
              key: 'cdm-apikey-1',
              clientId,
              clientSecret: secret,
              name: 'Demo User Key',
              description: null,
              metadata: null,
            },
          ],
          metadata: null,
        },
      ],
      resources: [
        {
          key: 'res1',
          slug: 'res1',
          name: 'Res',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: 'perm1',
          resource: 'res1',
          action: 'read',
          name: 'P',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.projectUserApiKeys).toHaveLength(1);
    const row = expanded.projectUserApiKeys[0];
    expect(row.clientId).toBe(clientId);
    expect(row.clientSecret).toBe(secret);
    expect(row.userId).toBe(uid);
    expect(row.externalKey).toBe('cdm-apikey-1');
  });
});

describe('expandCdmSyncInput role ↔ group document fields', () => {
  it('maps the groups a role names, with the permissions each carries, and the role tags onto roleTemplates', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [
        {
          key: 'role-a',
          name: 'DocumentEditor',
          description: '',
          groups: ['grp-a'],
          permissions: ['document:read'],
          tags: ['tag-role'],
          primaryTag: 'tag-role',
          metadata: null,
        },
      ],
      users: [],
      resources: [
        {
          key: 'res-a',
          slug: 'document',
          name: 'Document',
          description: null,
          actions: ['read'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      permissions: [
        {
          key: 'perm-a',
          resource: 'res-a',
          action: 'read',
          name: 'Doc read',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [
        {
          key: 'grp-a',
          name: 'DocumentFullAccess',
          description: 'G desc',
          permissions: ['perm-a'],
          tags: ['tag-g1', 'tag-g2'],
          primaryTag: 'tag-g1',
          metadata: null,
        },
      ],
      tags: [
        { key: 'tag-role', name: 'R', color: 'red', metadata: null },
        { key: 'tag-g1', name: 'G1', color: 'blue', metadata: null },
        { key: 'tag-g2', name: 'G2', color: 'green', metadata: null },
      ],
    };
    const expanded = expandCdmSyncInput(input);
    const rt = expanded.roleTemplates.find((r) => r.externalKey === 'role-a');
    expect(rt).toBeDefined();
    // The role names the group by its document key; the group's own name, description and tags
    // are read from the document when the group is created, not copied onto the role.
    expect(rt!.documentGroups?.map((g) => g.groupKey)).toEqual(['grp-a']);
    expect(rt!.documentGroups?.[0]?.permissionRefs).toEqual([
      expect.objectContaining({ permissionKey: 'perm-a' }),
    ]);
    expect(rt!.tagKeys).toEqual(['tag-role']);
    expect(rt!.primaryRoleTagKey).toBe('tag-role');
  });
});

describe('expandCdmSyncInput user.groups direct assignment', () => {
  it('maps user.groups to directGroupKeys instead of synthetic roles', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'u1', findBy: CdmFindBy.Key },
          name: 'U',
          roles: [],
          groups: ['g1'],
          permissions: [],
          tags: [],
          primaryTag: null,
          apiKeys: [],
          metadata: null,
        },
      ],
      resources: [],
      permissions: [
        {
          key: 'p1',
          resource: 'r',
          action: 'read',
          name: 'P',
          description: null,
          condition: null,
          groups: [],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      groups: [
        {
          key: 'g1',
          name: 'G1',
          description: null,
          permissions: ['p1'],
          tags: [],
          primaryTag: null,
          metadata: null,
        },
      ],
      tags: [],
    };
    const expanded = expandCdmSyncInput(input);
    expect(expanded.roleTemplates.some((r) => r.externalKey.includes('synthetic:role:user'))).toBe(
      false
    );
    expect(expanded.userAssignments).toHaveLength(1);
    expect(expanded.userAssignments[0]?.directGroupKeys).toEqual(['g1']);
    expect(expanded.userAssignments[0]?.directGroups?.[0]?.permissionRefs).toHaveLength(1);
  });
});

describe('expandCdmSyncInput password credentials', () => {
  const hash = '$2a$10$NnYC771KbJNAJLrrFr5PD.A0KJg1eS9vxvLCiZyJ2WYfW6tAS6tzG';

  it('carries the hash on the provisioned user only, never in metadata, searchable or assignments', () => {
    const input = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [
        {
          key: { value: 'Ada@Example.test', findBy: CdmFindBy.Email },
          name: 'Ada',
          metadata: { legacy: { id: '7' } },
          searchable: { email: 'ada@example.test' },
          password: { algorithm: 'bcrypt', hash },
        },
        { key: { value: 'bob@example.test', findBy: CdmFindBy.Email }, name: 'Bob' },
      ],
    } as unknown as CdmDocumentInput;

    const expanded = expandCdmSyncInput(input);

    expect(expanded.provisionedUsers[0]?.password).toEqual({ algorithm: 'bcrypt', hash });
    expect(expanded.provisionedUsers[1]?.password).toBeNull();

    const { provisionedUsers, ...rest } = expanded;
    expect(JSON.stringify(rest)).not.toContain(hash);
    const { password: _password, ...provisionedWithoutPassword } = provisionedUsers[0]!;
    expect(JSON.stringify(provisionedWithoutPassword)).not.toContain(hash);
  });
});

describe('expandCdmSyncInput permission metadata', () => {
  it('does not copy groups, tags or primaryTag into permission metadata', () => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode,
      roles: [],
      users: [],
      resources: [{ key: 'res', slug: 'res', name: 'Res', description: null, actions: ['read'] }],
      permissions: [
        {
          key: 'perm',
          resource: 'res',
          action: 'read',
          name: 'Read',
          description: null,
          condition: null,
          groups: ['g1'],
          tags: ['t1'],
          primaryTag: 't1',
          metadata: { note: 'kept' },
        },
      ],
      groups: [{ key: 'g1', name: 'G1', permissions: ['perm'] }],
      tags: [{ key: 't1', name: 'T1', color: 'blue' }],
    } as never;

    const expanded = expandCdmSyncInput(input);
    const perm = expanded.permissions.find((p) => p.key === 'perm');

    expect(perm?.metadata).toEqual({ note: 'kept' });
    // The pivots are still written from the entry's own fields.
    expect(perm?.tags).toEqual(['t1']);
    expect(perm?.primaryTag).toBe('t1');
    expect(perm?.groups).toEqual(['g1']);
  });
});

describe('expandCdmSyncInput roles[].groups', () => {
  const baseInput = (roleGroups: string[]): CdmDocumentInput => ({
    version: 1,
    id: null,
    mode,
    roles: [
      {
        key: 'role-a',
        name: 'Role A',
        description: null,
        groups: roleGroups,
        permissions: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    users: [],
    resources: [],
    permissions: [],
    groups: [
      {
        key: 'grp-a',
        name: 'Group A',
        description: null,
        permissions: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
      {
        key: 'grp-b',
        name: 'Group B',
        description: null,
        permissions: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    tags: [],
  });

  it('keeps every group a role names, in document order', () => {
    const expanded = expandCdmSyncInput(baseInput(['grp-b', 'grp-a']));
    expect(expanded.roleTemplates[0]!.documentGroups?.map((g) => g.groupKey)).toEqual([
      'grp-b',
      'grp-a',
    ]);
  });

  it('refuses a group key with no groups[] entry, naming role and group position', () => {
    expect(() => expandCdmSyncInput(baseInput(['grp-a', 'grp-missing']))).toThrow(
      /roles\[0\]\.groups\[1\]: unknown group key 'grp-missing'/
    );
  });
});

describe('expandCdmSyncInput: export traces', () => {
  const traces = {
    grantRoleId: 'r',
    grantGroupId: 'g',
    grantTagId: 't',
    grantResourceId: 'res',
    grantPermissionId: 'p',
    grantUserId: 'u',
  };
  const doc = (): CdmDocumentInput =>
    ({
      version: 1,
      id: null,
      mode,
      tags: [{ key: 't1', name: 'T', color: 'blue', metadata: { ...traces, note: 1 } }],
      resources: [
        { key: 'r1', slug: 's', name: 'S', actions: ['read'], metadata: { ...traces, note: 2 } },
        {
          key: 'r2',
          slug: 'c',
          name: 'C',
          actions: ['read'],
          metadata: { ...traces, cdmExportCatalogSnapshot: true },
        },
      ],
      permissions: [
        { key: 'p1', resource: 'r1', action: 'read', name: 'P', metadata: { ...traces, note: 3 } },
        {
          key: 'p2',
          resource: 'r2',
          action: 'read',
          name: 'Q',
          metadata: { ...traces, cdmExportCatalogSnapshot: true },
        },
      ],
      groups: [{ key: 'g1', name: 'G', metadata: { ...traces, note: 4 } }],
      roles: [{ key: 'ro1', name: 'R', groups: ['g1'], metadata: { ...traces, note: 5 } }],
      users: [
        {
          key: { value: 'u1', findBy: CdmFindBy.Key },
          name: 'U',
          roles: ['ro1'],
          metadata: { ...traces, note: 6 },
          apiKeys: [{ key: 'k1', name: 'K', metadata: { ...traces, note: 7 } }],
        },
      ],
    }) as unknown as CdmDocumentInput;

  it('drops the traces of every row the import writes and keeps the rest of the metadata', () => {
    const out = expandCdmSyncInput(doc());
    expect(out.tags[0]!.metadata).toEqual({ note: 1 });
    expect(out.resources[0]!.metadata).toEqual({ note: 2 });
    expect(out.permissions[0]!.metadata).toEqual({ note: 3 });
    expect(out.groups[0]!.metadata).toEqual({ note: 4 });
    expect(out.roleTemplates[0]!.metadata).toEqual({ note: 5 });
    expect(out.provisionedUsers[0]!.metadata).toEqual({ note: 6 });
    expect(out.userAssignments[0]!.metadata).toEqual({ note: 6 });
    expect(out.projectUserApiKeys[0]!.metadata).toEqual({ note: 7 });
  });

  it('keeps the Grant ids of a catalog snapshot row: the binding reads them, nothing stores them', () => {
    const out = expandCdmSyncInput(doc());
    expect(out.resources[1]!.metadata).toMatchObject({ grantResourceId: 'res' });
    expect(out.permissions[1]!.metadata).toMatchObject({ grantPermissionId: 'p' });
  });

  it('does not change the document it was given', () => {
    const input = doc();
    const before = JSON.stringify(input);
    expandCdmSyncInput(input);
    expect(JSON.stringify(input)).toBe(before);
  });
});
