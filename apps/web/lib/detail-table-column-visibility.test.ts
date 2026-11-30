import { describe, expect, it } from 'vitest';

import { buildInitialColumnVisibility } from './detail-table-column-visibility';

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
