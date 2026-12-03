import {
  getResourceDefinition,
  getResourceSlugs,
  STANDALONE_PERMISSIONS,
} from '@grantjs/constants';

import type { ApiKeyScopeRow } from '@/lib/api-key-scope-groups';

export type ApiKeyScopeKind = 'grant' | 'project';

export interface PartitionedApiKeyScopeRows {
  grant: ApiKeyScopeRow[];
  project: ApiKeyScopeRow[];
}

function normalizeCatalogueToken(value: string): string {
  return value.trim().toLowerCase().replace(/-/g, '');
}

const GRANT_CATALOGUE_PAIRS = new Set<string>();
/** Normalized slug → the catalogue's own slug (`projectsyncjob` → `ProjectSyncJob`). */
const CATALOGUE_SLUGS = new Map<string, string>();

for (const slug of getResourceSlugs()) {
  CATALOGUE_SLUGS.set(normalizeCatalogueToken(slug), slug);
  for (const action of getResourceDefinition(slug).actions) {
    GRANT_CATALOGUE_PAIRS.add(
      `${normalizeCatalogueToken(slug)}:${normalizeCatalogueToken(action)}`
    );
  }
}

for (const permission of STANDALONE_PERMISSIONS) {
  GRANT_CATALOGUE_PAIRS.add(
    `${normalizeCatalogueToken(permission.resource)}:${normalizeCatalogueToken(permission.action)}`
  );
}

/** True when `(resource.slug, action)` is a seeded Grant catalogue pair. Hyphen and case are ignored. */
export function isGrantCataloguePermission(resourceSlug: string, action: string): boolean {
  if (!resourceSlug.trim() || !action.trim()) return false;
  return GRANT_CATALOGUE_PAIRS.has(
    `${normalizeCatalogueToken(resourceSlug)}:${normalizeCatalogueToken(action)}`
  );
}

export function getApiKeyScopeKind(row: ApiKeyScopeRow): ApiKeyScopeKind {
  return isGrantCataloguePermission(row.permission.resource?.slug ?? '', row.permission.action)
    ? 'grant'
    : 'project';
}

export function partitionApiKeyScopeRows(
  rows: readonly ApiKeyScopeRow[]
): PartitionedApiKeyScopeRows {
  const grant: ApiKeyScopeRow[] = [];
  const project: ApiKeyScopeRow[] = [];
  for (const row of rows) {
    if (getApiKeyScopeKind(row) === 'grant') grant.push(row);
    else project.push(row);
  }
  return { grant, project };
}

/** The docs page that lists the Grant scopes, relative to the docs base URL (`getDocsUrl`). */
export const GRANT_SCOPES_DOCS_PATH = '/core-concepts/api-keys.html';

/**
 * The docs anchor of a catalogue resource's Grant scopes (`ProjectSyncJob` →
 * `grant-scope-project-sync-job`), or null when the slug is not in the catalogue. The docs
 * section's headings carry these ids; `grant-scopes-docs.test.ts` keeps the two in step.
 */
export function grantScopeDocsAnchor(resourceSlug: string): string | null {
  const slug = CATALOGUE_SLUGS.get(normalizeCatalogueToken(resourceSlug));
  if (!slug) return null;
  return `grant-scope-${slug.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

/**
 * Where a Grant scope (a seeded catalogue permission) is documented: the resource's entry in
 * the Grant scopes section, under `docsBaseUrl`. A Grant scope is not a project entity, so it
 * has no detail page; a project scope (custom permission) gets null and links to its page.
 */
export function grantScopeDocsHref(
  docsBaseUrl: string,
  permission: { action?: string | null; resource?: { slug?: string | null } | null }
): string | null {
  const resourceSlug = permission.resource?.slug ?? '';
  if (!isGrantCataloguePermission(resourceSlug, permission.action ?? '')) return null;
  const anchor = grantScopeDocsAnchor(resourceSlug);
  return `${docsBaseUrl}${GRANT_SCOPES_DOCS_PATH}${anchor ? `#${anchor}` : ''}`;
}
