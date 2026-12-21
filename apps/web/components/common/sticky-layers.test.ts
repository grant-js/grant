import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * The dashboard's sticky toolbar and pagination footer must stay above the list content.
 * Cards and tables layer their own parts (the card link overlay under the header, body and
 * footer; the pinned actions column over the data cells), so each is its own stacking context
 * (`isolate`) and none of those z-indexes reaches the page.
 */
const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('sticky toolbar and footer stay above list content', () => {
  const layout = read('components/layout/dashboard-layout.tsx');

  it('gives the sticky toolbar and the sticky footer a z-index', () => {
    expect(layout).toMatch(/sticky top-\[calc\(3\.5rem\+1px\)\] z-10/);
    expect(layout).toMatch(/sticky bottom-0 z-10/);
  });

  it('isolates each card so its inner layers stay inside it', () => {
    expect(read('components/common/card-grid.tsx')).toMatch(/'group relative isolate h-full'/);
  });

  it('isolates each table so the pinned actions column stays inside it', () => {
    expect(read('components/common/data-table.tsx')).toMatch(
      /<div ref=\{rootRef\} className="isolate min-w-0 rounded-md border"/
    );
  });
});
