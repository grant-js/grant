import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { RoleResolvers, SortOrder, UserSortableField } from '@grantjs/schema';

import { GraphqlContext } from '@/graphql/types';
import { authorizeGraphQLResolver } from '@/lib/authorization';
import { getDirectFieldSelection } from '@/lib/field-selection.lib';

type RoleUsersResolver = NonNullable<RoleResolvers<GraphqlContext>['users']>;
/** The count's resolver as a function, so the count field can call it. */
type RoleUserCountResolver = Extract<
  NonNullable<RoleResolvers<GraphqlContext>['userCount']>,
  (...args: never[]) => unknown
>;

/**
 * The users the role is directly assigned to in the caller's scope, listed through the users
 * list (scope, project display names, paging), behind the users list's own check (`User:Query`).
 * `search` and `sort` work as in the users list.
 */
const resolveRoleUsers: RoleUsersResolver = async (parent, args, context, info) => {
  const scope = context.user?.scope;
  if (!scope) {
    return [];
  }

  const ids = await context.handlers.roles.getRoleUserIds({ roleId: parent.id, scope });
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

export const roleUsersResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.User, action: ResourceAction.Query },
  resolveRoleUsers
) as RoleUsersResolver;

/**
 * How many of the users the role is assigned to match the users list's search: the total the searched `users`
 * field pages through. It tells who matches, so it sits behind the list's own check.
 * `userCount` without `search` resolves as before.
 */
const countSearchedRoleUsers: RoleUserCountResolver = async (parent, args, context) => {
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }

  const ids = await context.handlers.roles.getRoleUserIds({ roleId: parent.id, scope });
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

export const roleSearchedUserCountResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.User, action: ResourceAction.Query },
  countSearchedRoleUsers
) as RoleUserCountResolver;
