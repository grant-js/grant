import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every card view with body fields lets the user show, hide and reorder them
 * (`usePageCardFields`). A body item whose key is not declared as a field is never listed by
 * the toolbar picker (it is kept, at the end, but cannot be hidden), and a declared field
 * without an item is a picker row that does nothing. Both are easy to introduce by editing
 * one list and not the other, so the two are compared here, per card view, from the source.
 *
 * Created and Updated come from one shared helper (`useAuditCardFields`): every card view must
 * add both its fields and its items, last, so no card has its own audit rendering.
 */

const FEATURES = join(__dirname);

function cardViews(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cardViews(path);
    return name.endsWith('-cards.tsx') ? [path] : [];
  });
}

const keysOf = (source: string, pattern: RegExp) =>
  [...source.matchAll(pattern)].map((match) => match[1]).sort();

/** A sync job has no created/updated dates: its lifecycle (enqueued, started, completed) are its fields. */
const LIFECYCLE_VIEWS = ['project-sync-jobs/project-sync-job-cards.tsx'];

const views = cardViews(FEATURES)
  .map((path) => ({ path, source: readFileSync(path, 'utf8') }))
  .filter(({ source }) => source.includes('<CardBody'));

describe('card views and their body fields', () => {
  it('finds the card views with a body', () => {
    expect(views.length).toBeGreaterThanOrEqual(14);
  });

  it.each(views.map(({ path, source }) => [relative(FEATURES, path), source]))(
    '%s declares exactly the fields its body items carry',
    (_name, source) => {
      expect(source).toContain('usePageCardFields(');
      const declared = keysOf(source, /\{ key: '([^']+)', label: /g);
      const items = keysOf(source, /\n\s+key: '([^']+)',\n\s+label: \{/g);
      // Organizations and tags have no field of their own, only Created and Updated.
      expect(items).toEqual(declared);
    }
  );

  it.each(
    views
      .map(({ path, source }) => [relative(FEATURES, path), source])
      .filter(([name]) => !LIFECYCLE_VIEWS.includes(name))
  )('%s lists Created and Updated through the shared helper', (_name, source) => {
    expect(source).toMatch(/useAuditCardFields</);
    expect(source).toMatch(/audit\.fields/);
    expect(source).toMatch(/audit\.items\(\w+\)/);
  });

  it('has no per-entity audit footers or wrappers left', () => {
    for (const { path, source } of views) {
      expect(source, relative(FEATURES, path)).not.toMatch(/renderFooter|\w+Audit\b/);
    }
  });
});
