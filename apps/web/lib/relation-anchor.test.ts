import { describe, expect, it } from 'vitest';

import { readRelationAnchor, relationAnchorHref } from './relation-anchor';

describe('relationAnchorHref', () => {
  it('points a detail page at the card for the relation', () => {
    expect(relationAnchorHref('/dashboard/groups/g-1', 'users')).toBe(
      '/dashboard/groups/g-1#users'
    );
  });

  it('replaces a hash the URL already has', () => {
    expect(relationAnchorHref('/dashboard/groups/g-1#tags', 'roles')).toBe(
      '/dashboard/groups/g-1#roles'
    );
  });
});

describe('readRelationAnchor', () => {
  it('reads a relation from a hash, with or without the #', () => {
    expect(readRelationAnchor('#permissions')).toBe('permissions');
    expect(readRelationAnchor('api-keys')).toBe('api-keys');
  });

  it('is null for an empty hash or one that names no relation', () => {
    expect(readRelationAnchor('')).toBeNull();
    expect(readRelationAnchor(undefined)).toBeNull();
    expect(readRelationAnchor('#metadata')).toBeNull();
  });
});
