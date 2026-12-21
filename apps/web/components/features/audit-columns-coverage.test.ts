import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every list's audit trail is two columns, Created and Updated, from one helper
 * (`useAuditColumns`): no table has its own audit column or cell, and no skeleton an `audit` cell.
 */
const FEATURES = join(__dirname);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith('.tsx') && !name.includes('.test.') ? [path] : [];
  });
}

const sources = files(FEATURES).map((path) => ({
  name: relative(FEATURES, path),
  source: readFileSync(path, 'utf8'),
}));

/** The list tables of entities with createdAt and updatedAt. */
const LISTS = [
  'api-keys/api-key-viewer.tsx',
  'groups/group-table.tsx',
  'members/member-table.tsx',
  'organizations/organization-table.tsx',
  'permissions/permission-table.tsx',
  'project-apps/project-app-table.tsx',
  'projects/project-table.tsx',
  'resources/resource-table.tsx',
  'roles/role-table.tsx',
  'signing-keys/signing-key-viewer.tsx',
  'tags/tag-table.tsx',
  'users/user-table.tsx',
  'webhooks/webhook-table.tsx',
];
const lists = sources.filter(({ name }) => LISTS.includes(name));

describe('audit columns of list tables', () => {
  it('finds the tables that show them', () => {
    expect(lists.map(({ name }) => name).sort()).toEqual(LISTS);
  });

  it.each(lists.map(({ name, source }) => [name, source]))(
    '%s takes its Created and Updated columns from the shared helper',
    (_name, source) => {
      expect(source).toMatch(/useAuditColumns</);
      expect(source).toMatch(/\.\.\.auditColumns/);
      expect(source).toMatch(/\.\.\.AUDIT_SKELETON_COLUMNS/);
    }
  );

  it('leaves no table with a column or skeleton cell of its own for it', () => {
    for (const { name, source } of sources) {
      expect(source, name).not.toMatch(/key: 'audit'|type: 'audit'/);
    }
  });
});
