'use client';

import { useCallback } from 'react';
import { useLazyQuery, useQuery } from '@apollo/client/react';
import {
  GetGroupRelationsPreviewDocument,
  GetPermissionRelationsPreviewDocument,
  GetRoleRelationsPreviewDocument,
  GetUserRelationsPreviewDocument,
  SortOrder,
} from '@grantjs/schema';

import { useScopeFromParams } from './use-scope-from-params';

/** The relationships a list's count chips preview, per entity. */
export type RelationPreviewTarget =
  | { entity: 'user'; relation: 'roles' | 'groups' | 'permissions' | 'tags' }
  | { entity: 'role'; relation: 'groups' | 'users' | 'tags' }
  | { entity: 'group'; relation: 'permissions' | 'users' | 'roles' | 'tags' }
  | { entity: 'permission'; relation: 'groups' | 'users' | 'tags' };

interface RelationPreviewItem {
  id: string;
  name: string;
  /** Tags only. */
  color?: string | null;
  /** Users only: where their email comes from (see `getUserEmail`). */
  authenticationMethods?: ReadonlyArray<{ provider: string; providerId: string }> | null;
  /** Permissions only: what their label shows (see `PermissionLabel`). */
  action?: string | null;
  resource?: { id: string; name: string } | null;
  condition?: unknown;
  /** Groups and roles on a detail page's card. */
  description?: string | null;
}

type Row = Partial<
  Record<'roles' | 'groups' | 'permissions' | 'users' | 'tags', RelationPreviewItem[] | null>
> &
  Partial<Record<'groupCount' | 'userCount' | 'roleCount', number | null>>;

const DOCUMENTS = {
  user: { document: GetUserRelationsPreviewDocument, list: 'users' },
  role: { document: GetRoleRelationsPreviewDocument, list: 'roles' },
  group: { document: GetGroupRelationsPreviewDocument, list: 'groups' },
  permission: { document: GetPermissionRelationsPreviewDocument, list: 'permissions' },
} as const;

/** The `@include` flags of each document: only the previewed relationship is selected. */
function flagsFor(target: RelationPreviewTarget): Record<string, boolean> {
  switch (target.entity) {
    case 'user':
      return {
        withRoles: target.relation === 'roles',
        withGroups: target.relation === 'groups',
        withPermissions: target.relation === 'permissions',
        withTags: target.relation === 'tags',
      };
    case 'role':
      return {
        withGroups: target.relation === 'groups',
        withUsers: target.relation === 'users',
        withTags: target.relation === 'tags',
      };
    case 'group':
      return {
        withPermissions: target.relation === 'permissions',
        withUsers: target.relation === 'users',
        withRoles: target.relation === 'roles',
        withTags: target.relation === 'tags',
      };
    case 'permission':
      return {
        withGroups: target.relation === 'groups',
        withUsers: target.relation === 'users',
        withTags: target.relation === 'tags',
      };
  }
}

/**
 * One entity's relationship, fetched on demand for a count chip's preview (`load`). Nothing
 * is fetched until `load` is called, and the result stays with the chip: `no-cache` keeps it
 * out of the normalized cache. Written there, it would add the relationship to the cached
 * User/Role/Group, every list query watching that entity would re-emit, and the whole list
 * would re-render on each hover. It also keeps one scope's answer from showing in another
 * (the cache keys an entity by id alone).
 */
export function useRelationPreview(target: RelationPreviewTarget, entityId: string) {
  const scope = useScopeFromParams();
  const { document, list } = DOCUMENTS[target.entity];
  const [run, { data, loading, error, called }] = useLazyQuery<
    Record<string, Record<string, Row[]>>
  >(document as never, { fetchPolicy: 'no-cache' });

  const load = useCallback(() => {
    if (!scope) return;
    void run({ variables: { scope, id: entityId, ...flagsFor(target) } }).catch(() => undefined);
    // target is a literal object per call site; its fields are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, scope, entityId, target.entity, target.relation]);

  const row = data?.[list]?.[list]?.[0];
  const items: RelationPreviewItem[] | undefined = row ? (row[target.relation] ?? []) : undefined;

  return { load, items, loading, error: Boolean(error) || (called && !loading && !scope), called };
}

/** The relationships a detail page lists in a read-only card, a page at a time. */
export type RelationPageTarget =
  | { entity: 'role'; relation: 'users' }
  | { entity: 'group'; relation: 'users' | 'roles' }
  | { entity: 'permission'; relation: 'groups' | 'users' };

const COUNT_FIELD = { groups: 'groupCount', users: 'userCount', roles: 'roleCount' } as const;

/** The documents' sort variable for each relationship (`$usersSort`, `$rolesSort`, `$groupsSort`). */
const SORT_VARIABLE = { groups: 'groupsSort', users: 'usersSort', roles: 'rolesSort' } as const;

/** A relationship card's sort: the matching list's sortable field and an order. */
export interface RelationPageSort {
  field: string;
  order: SortOrder;
}

/**
 * One page of an entity's relationship for its detail page, from the same documents as the
 * count chips' previews. `search` and `sort` are the matching list's, run in the API, and
 * `totalCount` is the count of what the search matches, so paging follows the search. Like the
 * preview it stays out of the normalized cache, so it is fetched again when the page is opened.
 */
export function useRelationPage(
  target: RelationPageTarget,
  entityId: string,
  {
    page,
    limit,
    search,
    sort,
  }: { page: number; limit: number; search?: string; sort?: RelationPageSort }
) {
  const scope = useScopeFromParams();
  const { document, list } = DOCUMENTS[target.entity];
  const { data, loading, error, refetch } = useQuery<Record<string, Record<string, Row[]>>>(
    document as never,
    {
      variables: {
        scope,
        id: entityId,
        page,
        limit,
        ...(search?.trim() ? { search: search.trim() } : {}),
        ...(sort ? { [SORT_VARIABLE[target.relation]]: sort } : {}),
        ...flagsFor(target),
      },
      skip: !scope,
      fetchPolicy: 'no-cache',
      notifyOnNetworkStatusChange: true,
    }
  );

  const row = data?.[list]?.[list]?.[0];
  return {
    items: row ? (row[target.relation] ?? []) : undefined,
    totalCount: row?.[COUNT_FIELD[target.relation]] ?? 0,
    loading,
    error: Boolean(error) || !scope,
    refetch,
  };
}
