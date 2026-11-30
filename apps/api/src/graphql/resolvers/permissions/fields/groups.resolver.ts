import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { GroupSortableField, PermissionResolvers, SortOrder } from '@grantjs/schema';

import { GraphqlContext } from '@/graphql/types';
import { authorizeGraphQLResolver } from '@/lib/authorization';
import { getDirectFieldSelection } from '@/lib/field-selection.lib';

type PermissionGroupsResolver = NonNullable<PermissionResolvers<GraphqlContext>['groups']>;
/** The count's resolver as a function, so the count field can call it. */
type PermissionGroupCountResolver = Extract<
  NonNullable<PermissionResolvers<GraphqlContext>['groupCount']>,
  (...args: never[]) => unknown
>;

/**
 * The groups holding the permission, narrowed to the caller's scope by the groups list, behind
 * the groups list's own check (`Group:Query`).
 * `search` and `sort` work as in the groups list.
 */
const resolvePermissionGroups: PermissionGroupsResolver = async (parent, args, context, info) => {
  const scope = context.user?.scope;
  if (!scope) {
    return [];
  }

  const ids = await context.handlers.permissions.getPermissionGroupIds({
    permissionId: parent.id,
  });
  if (ids.length === 0) {
    return [];
  }

  const { groups } = await context.handlers.groups.getGroups({
    scope,
    ids,
    page: args.page,
    limit: args.limit,
    search: args.search,
    sort: args.sort ?? { field: GroupSortableField.Name, order: SortOrder.Asc },
    requestedFields: getDirectFieldSelection(info),
  });
  return groups;
};

export const permissionGroupsResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.Group, action: ResourceAction.Query },
  resolvePermissionGroups
) as PermissionGroupsResolver;

/**
 * How many of the groups holding the permission match the groups list's search: the total the searched `groups`
 * field pages through. It tells who matches, so it sits behind the list's own check.
 * `groupCount` without `search` resolves as before.
 */
const countSearchedPermissionGroups: PermissionGroupCountResolver = async (
  parent,
  args,
  context
) => {
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }

  const ids = await context.handlers.permissions.getPermissionGroupIds({ permissionId: parent.id });
  if (ids.length === 0) {
    return 0;
  }

  const { totalCount } = await context.handlers.groups.getGroups({
    scope,
    ids,
    page: 1,
    limit: 1,
    search: args.search,
    requestedFields: ['id'],
  });
  return totalCount;
};

export const permissionSearchedGroupCountResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.Group, action: ResourceAction.Query },
  countSearchedPermissionGroups
) as PermissionGroupCountResolver;
