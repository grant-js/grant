import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { GroupResolvers, RoleSortableField, SortOrder } from '@grantjs/schema';

import { GraphqlContext } from '@/graphql/types';
import { authorizeGraphQLResolver } from '@/lib/authorization';
import { getDirectFieldSelection } from '@/lib/field-selection.lib';

type GroupRolesResolver = NonNullable<GroupResolvers<GraphqlContext>['roles']>;
/** The count's resolver as a function, so the count field can call it. */
type GroupRoleCountResolver = Extract<
  NonNullable<GroupResolvers<GraphqlContext>['roleCount']>,
  (...args: never[]) => unknown
>;

/**
 * The roles that include the group, narrowed to the caller's scope by the roles list, behind
 * the roles list's own check (`Role:Query`).
 * `search` and `sort` work as in the roles list.
 */
const resolveGroupRoles: GroupRolesResolver = async (parent, args, context, info) => {
  const scope = context.user?.scope;
  if (!scope) {
    return [];
  }

  const ids = await context.handlers.groups.getGroupRoleIds({ groupId: parent.id });
  if (ids.length === 0) {
    return [];
  }

  const { roles } = await context.handlers.roles.getRoles({
    scope,
    ids,
    page: args.page,
    limit: args.limit,
    search: args.search,
    sort: args.sort ?? { field: RoleSortableField.Name, order: SortOrder.Asc },
    requestedFields: getDirectFieldSelection(info),
  });
  return roles;
};

export const groupRolesResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.Role, action: ResourceAction.Query },
  resolveGroupRoles
) as GroupRolesResolver;

/**
 * How many of the roles that include the group match the roles list's search: the total the searched `roles`
 * field pages through. It tells who matches, so it sits behind the list's own check.
 * `roleCount` without `search` resolves as before.
 */
const countSearchedGroupRoles: GroupRoleCountResolver = async (parent, args, context) => {
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }

  const ids = await context.handlers.groups.getGroupRoleIds({ groupId: parent.id });
  if (ids.length === 0) {
    return 0;
  }

  const { totalCount } = await context.handlers.roles.getRoles({
    scope,
    ids,
    page: 1,
    limit: 1,
    search: args.search,
    requestedFields: ['id'],
  });
  return totalCount;
};

export const groupSearchedRoleCountResolver = authorizeGraphQLResolver(
  { resource: ResourceSlug.Role, action: ResourceAction.Query },
  countSearchedGroupRoles
) as GroupRoleCountResolver;
