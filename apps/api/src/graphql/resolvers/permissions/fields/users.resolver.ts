import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { PermissionResolvers, SortOrder, UserSortableField } from '@grantjs/schema';

import { GraphqlContext } from '@/graphql/types';
import { authorizeGraphQLResolver } from '@/lib/authorization';
import { getDirectFieldSelection } from '@/lib/field-selection.lib';

type PermissionUsersResolver = NonNullable<PermissionResolvers<GraphqlContext>['users']>;
/** The count's resolver as a function, so the count field can call it. */
type PermissionUserCountResolver = Extract<
  NonNullable<PermissionResolvers<GraphqlContext>['userCount']>,
  (...args: never[]) => unknown
>;

/**
 * The users holding the permission directly in the caller's scope, listed through the users
 * list, behind the users list's own check (`User:Query`).
 * `search` and `sort` work as in the users list.
 */
const resolvePermissionUsers: PermissionUsersResolver = async (parent, args, context, info) => {
  const scope = context.user?.scope;
  if (!scope) {
    return [];
  }

  const ids = await context.handlers.permissions.getPermissionUserIds({
    permissionId: parent.id,
    scope,
  });
  if (ids.length === 0) {
    return [];
  }

  const { users } = await context.handlers.users.getUsers({
    scope,
    ids,
    page: args.page,
    limit: args.limit,
    search: args.search,
    sort: args.sort ?? { field: UserSortableField.Name, order: SortOrder.Asc },
    requestedFields: getDirectFieldSelection(info),
  });
  return users;
};

export const permissionUsersResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.User, action: ResourceAction.Query },
  resolvePermissionUsers
) as PermissionUsersResolver;

/**
 * How many of the users holding the permission directly match the users list's search: the total the searched `users`
 * field pages through. It tells who matches, so it sits behind the list's own check.
 * `userCount` without `search` resolves as before.
 */
const countSearchedPermissionUsers: PermissionUserCountResolver = async (parent, args, context) => {
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }

  const ids = await context.handlers.permissions.getPermissionUserIds({
    permissionId: parent.id,
    scope,
  });
  if (ids.length === 0) {
    return 0;
  }

  const { totalCount } = await context.handlers.users.getUsers({
    scope,
    ids,
    page: 1,
    limit: 1,
    search: args.search,
    requestedFields: ['id'],
  });
  return totalCount;
};

export const permissionSearchedUserCountResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.User, action: ResourceAction.Query },
  countSearchedPermissionUsers
) as PermissionUserCountResolver;
