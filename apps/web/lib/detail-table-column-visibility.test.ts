import { describe, expect, it } from 'vitest';

import {
  API_KEY_DEFAULT_HIDDEN_COLUMN_KEYS,
  buildInitialColumnVisibility,
  mergeColumnVisibility,
} from './detail-table-column-visibility';

describe('buildInitialColumnVisibility', () => {
  it('hides the detail tables’ default hidden columns unless a column says otherwise', () => {
    const visibility = buildInitialColumnVisibility([
      { key: 'name', header: 'Name', render: () => null },
      { key: 'resource', header: 'Resource', defaultHidden: false, render: () => null },
      { key: 'action', header: 'Action', defaultHidden: false, render: () => null },
      { key: 'condition', header: 'Condition', defaultHidden: false, render: () => null },
      { key: 'tags', header: 'Tags', render: () => null },
    ]);
    expect(visibility).toEqual({
      name: true,
      resource: true,
      action: true,
      condition: true,
      tags: false,
    });
  });
});

describe('API key columns: audit and role split into Created/Updated and Role/Permissions', () => {
  const column = (key: string) => ({ key, header: key, render: () => null });
  const columns = ['name', 'roleName', 'permissions', 'createdAt', 'updatedAt'].map(column);

  it('shows the new columns by default', () => {
    expect(buildInitialColumnVisibility(columns, API_KEY_DEFAULT_HIDDEN_COLUMN_KEYS)).toEqual({
      name: true,
      roleName: true,
      permissions: true,
      createdAt: true,
      updatedAt: true,
    });
  });

  it('ignores what a user saved for the columns they replace', () => {
    const merged = mergeColumnVisibility(
      { name: true, role: false, audit: false },
      columns,
      API_KEY_DEFAULT_HIDDEN_COLUMN_KEYS
    );
    expect(merged).toEqual({
      name: true,
      roleName: true,
      permissions: true,
      createdAt: true,
      updatedAt: true,
    });
  });
});
