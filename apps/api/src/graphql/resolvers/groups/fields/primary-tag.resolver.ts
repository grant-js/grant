import { GroupResolvers } from '@grantjs/schema';

import { GraphqlContext } from '@/graphql/types';
import { resolvePrimaryTagFromPivots } from '@/lib/graphql/primary-tag-resolver.lib';

import { groupSearchedRoleCountResolver } from './roles.resolver';
import { groupSearchedUserCountResolver } from './users.resolver';

export const groupPrimaryTagResolver: GroupResolvers<GraphqlContext>['primaryTag'] = async (
  parent,
  _args,
  context
) => {
  if ((parent as { __scopedTagsHydrated?: boolean }).__scopedTagsHydrated) {
    return parent.primaryTag ?? null;
  }

  const pivots = await context.handlers.groups.getGroupTagPivots({ groupId: parent.id });
  return resolvePrimaryTagFromPivots(context, pivots);
};

export const groupPermissionCountResolver: GroupResolvers<GraphqlContext>['permissionCount'] =
  async (parent, _args, context) => {
    if (typeof parent.permissionCount === 'number') {
      return parent.permissionCount;
    }
    return context.handlers.groups.countGroupPermissions({ groupId: parent.id });
  };

export const groupUserCountResolver: GroupResolvers<GraphqlContext>['userCount'] = async (
  parent,
  args,
  context,
  info
) => {
  if (args.search?.trim()) {
    return groupSearchedUserCountResolver(parent, args, context, info);
  }
  if (typeof parent.userCount === 'number') {
    return parent.userCount;
  }
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }
  return context.handlers.groups.countGroupUsers({ groupId: parent.id, scope });
};

export const groupRoleCountResolver: GroupResolvers<GraphqlContext>['roleCount'] = async (
  parent,
  args,
  context,
  info
) => {
  if (args.search?.trim()) {
    return groupSearchedRoleCountResolver(parent, args, context, info);
  }
  if (typeof parent.roleCount === 'number') {
    return parent.roleCount;
  }
  const scope = context.user?.scope;
  if (!scope) {
    return 0;
  }
  return context.handlers.groups.countGroupRoles({ groupId: parent.id, scope });
};

export const groupTagCountResolver: GroupResolvers<GraphqlContext>['tagCount'] = async (
  parent,
  _args,
  context
) => {
  if (typeof parent.tagCount === 'number') {
    return parent.tagCount;
  }
  const pivots = await context.handlers.groups.getGroupTagPivots({ groupId: parent.id });
  return pivots.length;
};
