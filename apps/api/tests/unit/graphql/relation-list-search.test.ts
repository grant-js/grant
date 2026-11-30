/**
 * The relationship lists a detail page's card pages through (`Group.users`, `Group.roles`,
 * `Role.users`, `Permission.users`, `Permission.groups`) take the matching list's `search` and
 * `sort`, and their counts take `search` so a searched card can page. A searched count names who
 * matches, so it goes through the list's own guard; an unsearched count resolves as before.
 */
import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { SortOrder, Tenant, TokenType } from '@grantjs/schema';
import type { GraphQLResolveInfo } from 'graphql';
import { describe, expect, it, vi } from 'vitest';

import { groupResolver } from '@/graphql/resolvers/groups/fields';
import { permissionResolver } from '@/graphql/resolvers/permissions/fields';
import { roleResolver } from '@/graphql/resolvers/roles/fields';
import type { GraphqlContext } from '@/graphql/types';
import { AuthorizationError } from '@/lib/errors/error-classes';

const scope = { tenant: Tenant.OrganizationProject, id: 'org-1:project-1' };
const info = { fieldNodes: [] } as unknown as GraphQLResolveInfo;

type FieldResolver = (
  parent: unknown,
  args: unknown,
  context: GraphqlContext,
  info: GraphQLResolveInfo
) => Promise<unknown>;

function setup(authorized: boolean) {
  const isAuthorized = vi.fn(async (_input: unknown) => ({
    authorized,
    reason: authorized ? null : 'no permission',
  }));
  const handlers = {
    auth: { isAuthorized },
    groups: {
      getGroupUserIds: vi.fn(async () => ['u-1', 'u-2']),
      getGroupRoleIds: vi.fn(async () => ['r-1', 'r-2']),
      countGroupUsers: vi.fn(async () => 2),
      countGroupRoles: vi.fn(async () => 2),
      getGroups: vi.fn(async (_params: unknown) => ({
        groups: [{ id: 'g-1', name: 'Editors' }],
        totalCount: 1,
      })),
    },
    roles: {
      getRoleUserIds: vi.fn(async () => ['u-1', 'u-2']),
      countRoleUsers: vi.fn(async () => 2),
      getRoles: vi.fn(async (_params: unknown) => ({
        roles: [{ id: 'r-1', name: 'Editor' }],
        totalCount: 1,
      })),
    },
    permissions: {
      getPermissionUserIds: vi.fn(async () => ['u-1', 'u-2']),
      getPermissionGroupIds: vi.fn(async () => ['g-1', 'g-2']),
      countPermissionUsers: vi.fn(async () => 2),
      countPermissionGroups: vi.fn(async () => 2),
    },
    users: {
      getUsers: vi.fn(async (_params: unknown) => ({
        users: [{ id: 'u-1', name: 'Ada' }],
        totalCount: 1,
      })),
    },
  };
  const context = {
    user: { type: TokenType.Session, userId: 'viewer', isVerified: true, scope },
    handlers,
    resourceResolvers: {},
  } as unknown as GraphqlContext;
  return { context, handlers, isAuthorized };
}

const call = (resolver: unknown, parent: object, context: GraphqlContext, args = {}) =>
  (resolver as FieldResolver)(parent, args, context, info);

async function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error
  );
}

type Handlers = ReturnType<typeof setup>['handlers'];

const FIELDS = [
  {
    name: 'Group.users',
    list: groupResolver.users,
    count: groupResolver.userCount,
    parent: { id: 'g-1' },
    guard: ResourceSlug.User,
    lister: (h: Handlers) => h.users.getUsers,
    unsearchedCount: (h: Handlers) => h.groups.countGroupUsers,
  },
  {
    name: 'Group.roles',
    list: groupResolver.roles,
    count: groupResolver.roleCount,
    parent: { id: 'g-1' },
    guard: ResourceSlug.Role,
    lister: (h: Handlers) => h.roles.getRoles,
    unsearchedCount: (h: Handlers) => h.groups.countGroupRoles,
  },
  {
    name: 'Role.users',
    list: roleResolver.users,
    count: roleResolver.userCount,
    parent: { id: 'r-1' },
    guard: ResourceSlug.User,
    lister: (h: Handlers) => h.users.getUsers,
    unsearchedCount: (h: Handlers) => h.roles.countRoleUsers,
  },
  {
    name: 'Permission.users',
    list: permissionResolver.users,
    count: permissionResolver.userCount,
    parent: { id: 'p-1' },
    guard: ResourceSlug.User,
    lister: (h: Handlers) => h.users.getUsers,
    unsearchedCount: (h: Handlers) => h.permissions.countPermissionUsers,
  },
  {
    name: 'Permission.groups',
    list: permissionResolver.groups,
    count: permissionResolver.groupCount,
    parent: { id: 'p-1' },
    guard: ResourceSlug.Group,
    lister: (h: Handlers) => h.groups.getGroups,
    unsearchedCount: (h: Handlers) => h.permissions.countPermissionGroups,
  },
] as const;

describe.each(FIELDS)('$name', (field) => {
  it('passes the list’s own search and sort through', async () => {
    const { context, handlers } = setup(true);
    const sort = { field: 'name', order: SortOrder.Desc };
    await call(field.list, field.parent, context, { page: 2, limit: 10, search: 'ad', sort });

    expect(field.lister(handlers)).toHaveBeenCalledWith(
      expect.objectContaining({ scope, page: 2, limit: 10, search: 'ad', sort })
    );
  });

  it('sorts by name, ascending, when no sort is given', async () => {
    const { context, handlers } = setup(true);
    await call(field.list, field.parent, context, { limit: 10 });

    expect(field.lister(handlers)).toHaveBeenCalledWith(
      expect.objectContaining({ sort: { field: 'name', order: SortOrder.Asc } })
    );
  });

  it('counts what the search matches among the related ids, behind the list’s guard', async () => {
    const { context, handlers, isAuthorized } = setup(true);
    await expect(call(field.count, field.parent, context, { search: 'ad' })).resolves.toBe(1);

    expect(isAuthorized).toHaveBeenCalledTimes(1);
    expect(isAuthorized.mock.calls[0]?.[0]).toMatchObject({
      permission: { resource: field.guard, action: ResourceAction.Query },
    });
    const listCall = field.lister(handlers).mock.calls[0]?.[0] as { ids: string[] };
    expect(listCall).toMatchObject({ scope, search: 'ad', page: 1, limit: 1 });
    expect(listCall.ids.length).toBeGreaterThan(0);
    expect(field.unsearchedCount(handlers)).not.toHaveBeenCalled();
  });

  it('refuses a searched count to a viewer without the list’s permission', async () => {
    const { context, handlers } = setup(false);
    expect(
      await refusal(call(field.count, field.parent, context, { search: 'ad' }))
    ).toBeInstanceOf(AuthorizationError);
    expect(field.lister(handlers)).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ search: null }], [{ search: '   ' }]])(
    'counts as before, with no check, for %o',
    async (args) => {
      const { context, handlers, isAuthorized } = setup(false);
      await expect(call(field.count, field.parent, context, args)).resolves.toBe(2);
      expect(field.unsearchedCount(handlers)).toHaveBeenCalledTimes(1);
      expect(isAuthorized).not.toHaveBeenCalled();
    }
  );
});

it('a searched count of a relationship with no members is 0, without listing every entity', async () => {
  const { context, handlers } = setup(true);
  handlers.groups.getGroupUserIds.mockResolvedValueOnce([]);
  await expect(
    call(groupResolver.userCount, { id: 'g-1' }, context, { search: 'ad' })
  ).resolves.toBe(0);
  expect(handlers.users.getUsers).not.toHaveBeenCalled();
});
