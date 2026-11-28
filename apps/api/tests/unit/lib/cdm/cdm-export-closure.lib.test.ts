import type { CdmExportSection } from '@grantjs/schema';
import { describe, expect, it } from 'vitest';

import {
  type AssembledCdmExport,
  exportHandlersForSections,
  restrictCdmExportToSections,
} from '@/lib/cdm/cdm-export-closure.lib';

/** A small project: every kind of entry, each referenced from the next. */
function project(): AssembledCdmExport {
  return {
    tags: [
      { key: 't-role', name: 'R', color: 'blue' },
      { key: 't-group', name: 'G', color: 'blue' },
      { key: 't-perm', name: 'P', color: 'blue' },
      { key: 't-res', name: 'S', color: 'blue' },
      { key: 't-user', name: 'U', color: 'blue' },
      { key: 't-loose', name: 'L', color: 'blue' },
    ],
    resources: [
      { key: 'res-a', slug: 'a', name: 'A', actions: ['read'], tags: ['t-res'] },
      { key: 'res-b', slug: 'b', name: 'B', actions: ['read'] },
      { key: 'res-loose', slug: 'loose', name: 'Loose', actions: ['read'] },
    ],
    permissions: [
      {
        key: 'p-a',
        resource: 'res-a',
        action: 'read',
        name: 'A',
        tags: ['t-perm'],
        groups: ['g-1', 'g-other'],
      },
      { key: 'p-b', resource: 'res-b', action: 'read', name: 'B', groups: ['g-other'] },
      { key: 'p-loose', resource: 'res-loose', action: 'read', name: 'L', groups: [] },
    ],
    groups: [
      { key: 'g-1', name: 'One', permissions: ['p-a'], tags: ['t-group'] },
      { key: 'g-other', name: 'Other', permissions: ['p-a', 'p-b'] },
      { key: 'g-direct', name: 'Direct', permissions: ['p-b'] },
    ],
    roles: [
      {
        key: 'r-1',
        name: 'R1',
        groups: ['g-1'],
        permissions: ['p-b', 'catalog:read?condition={"a":1}'],
        tags: ['t-role'],
      },
    ],
    users: [
      {
        key: { value: 'u-1', findBy: 'KEY' as never },
        name: 'U1',
        roles: ['r-1'],
        groups: ['g-direct'],
        permissions: ['catalog:write'],
        tags: ['t-user'],
        apiKeys: [],
      },
    ],
  } as unknown as AssembledCdmExport;
}

const keys = (rows: { key?: unknown }[] | null | undefined) =>
  (rows ?? []).map((r) => (typeof r.key === 'string' ? r.key : '')).sort();
const restrict = (...sections: CdmExportSection[]) =>
  restrictCdmExportToSections(project(), new Set(sections));

describe('restrictCdmExportToSections', () => {
  it('roles: keeps the roles and what they reference, nothing else', () => {
    const out = restrict('roles');
    expect(keys(out.roles)).toEqual(['r-1']);
    expect(keys(out.groups)).toEqual(['g-1']);
    expect(keys(out.permissions)).toEqual(['p-a', 'p-b']);
    expect(keys(out.resources)).toEqual(['res-a', 'res-b']);
    expect(keys(out.tags)).toEqual(['t-group', 't-perm', 't-res', 't-role']);
    expect(out.users).toEqual([]);
  });

  it('leaves a portable slug reference alone: it names no entry', () => {
    expect(restrict('roles').roles![0]!.permissions).toContain('catalog:read?condition={"a":1}');
  });

  it("cuts a kept permission's group list down to the groups kept, and pulls none in", () => {
    const out = restrict('roles');
    expect(out.permissions!.find((p) => p.key === 'p-a')!.groups).toEqual(['g-1']);
    expect(out.permissions!.find((p) => p.key === 'p-b')!.groups).toEqual([]);
  });

  it('users: keeps every user and the roles, groups, permissions and tags they name', () => {
    const out = restrict('users');
    expect(out.users).toHaveLength(1);
    expect(keys(out.roles)).toEqual(['r-1']);
    expect(keys(out.groups)).toEqual(['g-1', 'g-direct']);
    expect(keys(out.permissions)).toEqual(['p-a', 'p-b']);
    expect(keys(out.tags)).toEqual(['t-group', 't-perm', 't-res', 't-role', 't-user']);
  });

  it('groups: keeps every group and, as before, the roles', () => {
    const out = restrict('groups');
    expect(keys(out.groups)).toEqual(['g-1', 'g-direct', 'g-other']);
    expect(keys(out.roles)).toEqual(['r-1']);
    expect(out.users).toEqual([]);
  });

  it('resources: the resources and their tags only', () => {
    const out = restrict('resources');
    expect(keys(out.resources)).toEqual(['res-a', 'res-b', 'res-loose']);
    expect(keys(out.tags)).toEqual(['t-res']);
    expect([out.permissions, out.roles, out.groups, out.users]).toEqual([[], [], [], []]);
  });

  it('permissions: the permissions, their resources and tags', () => {
    const out = restrict('permissions');
    expect(keys(out.permissions)).toEqual(['p-a', 'p-b', 'p-loose']);
    expect(keys(out.resources)).toEqual(['res-a', 'res-b', 'res-loose']);
    expect(keys(out.tags)).toEqual(['t-perm', 't-res']);
    expect(out.groups).toEqual([]);
    expect(out.permissions!.every((p) => (p.groups ?? []).length === 0)).toBe(true);
  });

  it('tags: every tag, nothing else', () => {
    const out = restrict('tags');
    expect(keys(out.tags)).toHaveLength(6);
    expect([out.resources, out.permissions, out.roles, out.groups, out.users]).toEqual([
      [],
      [],
      [],
      [],
      [],
    ]);
  });

  it('every section: the document as it was', () => {
    const all = restrict('roles', 'users', 'groups', 'resources', 'permissions', 'tags');
    expect(all).toEqual(project());
  });

  it('does not change the document it was given', () => {
    const doc = project();
    const before = JSON.stringify(doc);
    restrictCdmExportToSections(doc, new Set<CdmExportSection>(['roles']));
    expect(JSON.stringify(doc)).toBe(before);
  });

  it('survives a reference to an entry the document does not have', () => {
    const doc = project();
    doc.roles![0]!.groups = ['g-missing'];
    expect(() =>
      restrictCdmExportToSections(doc, new Set<CdmExportSection>(['roles']))
    ).not.toThrow();
  });
});

describe('exportHandlersForSections', () => {
  const handlers = (...sections: CdmExportSection[]) =>
    [...exportHandlersForSections(new Set(sections))].sort();

  it('reads only what a section can reference', () => {
    expect(handlers('tags')).toEqual(['tags']);
    expect(handlers('resources')).toEqual(['resources', 'tags']);
    expect(handlers('permissions')).toEqual(['permissions', 'resources', 'tags']);
    expect(handlers('roles')).toEqual(['permissions', 'resources', 'roleTemplates', 'tags']);
  });

  it('reads the users only for the users section', () => {
    expect(handlers('roles', 'groups')).not.toContain('userAssignments');
    expect(handlers('users')).toEqual(
      expect.arrayContaining(['userAssignments', 'provisionedUsers', 'roleTemplates'])
    );
  });
});
