/**
 * Anchors of the relationship cards on detail pages. A count chip's "View all" links to
 * `<detail page>#<relation>`, and the card for that relation carries the same id, so following
 * the link lands on the card instead of the top of the page. The anchor is the relation's own
 * name, whatever the card is titled (a group's Users chip lands on its Members card at `#users`).
 */
export const RELATION_ANCHORS = [
  'users',
  'roles',
  'groups',
  'permissions',
  'tags',
  'api-keys',
] as const;

export type RelationAnchor = (typeof RELATION_ANCHORS)[number];

/** The relation an anchor names, or null when the hash names none (or is empty). */
export function readRelationAnchor(hash: string | null | undefined): RelationAnchor | null {
  const value = (hash ?? '').replace(/^#/, '');
  return (RELATION_ANCHORS as readonly string[]).includes(value) ? (value as RelationAnchor) : null;
}

/** A detail page's URL pointing at one of its relationship cards. */
export function relationAnchorHref(href: string, anchor: RelationAnchor): string {
  return `${href.split('#')[0]}#${anchor}`;
}
