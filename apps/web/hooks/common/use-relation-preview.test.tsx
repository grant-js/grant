// @vitest-environment jsdom
import { useApolloClient } from '@apollo/client/react';
import { MockedProvider } from '@apollo/client/testing/react';
import {
  GetGroupRelationsPreviewDocument,
  GetPermissionRelationsPreviewDocument,
  GetRoleRelationsPreviewDocument,
  GetUserRelationsPreviewDocument,
  SortOrder,
  Tenant,
} from '@grantjs/schema';
import { act, renderHook, waitFor } from '@testing-library/react';
import { GraphQLError } from 'graphql';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useRelationPage, useRelationPreview } from './use-relation-preview';

const scope = { tenant: Tenant.OrganizationProject, id: 'org-1:project-1' };
vi.mock('./use-scope-from-params', () => ({ useScopeFromParams: () => scope }));

const mocks = [
  {
    request: {
      query: GetRoleRelationsPreviewDocument,
      variables: { scope, id: 'role-1', withGroups: true, withUsers: false, withTags: false },
    },
    result: {
      data: {
        roles: {
          __typename: 'RolePage',
          roles: [
            {
              __typename: 'Role',
              id: 'role-1',
              groups: [{ __typename: 'Group', id: 'g-1', name: 'Editors' }],
            },
          ],
        },
      },
    },
  },
];

const wrapper = ({ children }: { children: ReactNode }) => (
  <MockedProvider mocks={mocks}>{children}</MockedProvider>
);

describe('useRelationPreview', () => {
  it('fetches nothing until load, then only the requested relationship', async () => {
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'role', relation: 'groups' }, 'role-1'),
      { wrapper }
    );
    expect(result.current.called).toBe(false);
    expect(result.current.items).toBeUndefined();

    act(() => result.current.load());

    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({ id: 'g-1', name: 'Editors' }),
      ])
    );
    expect(result.current.error).toBe(false);
  });

  it('keeps the result out of the shared cache, so list queries watching the entity do not re-render', async () => {
    const { result } = renderHook(
      () => ({
        preview: useRelationPreview({ entity: 'role', relation: 'groups' }, 'role-1'),
        client: useApolloClient(),
      }),
      { wrapper }
    );

    act(() => result.current.preview.load());
    await waitFor(() => expect(result.current.preview.items).toHaveLength(1));

    const cached = result.current.client.cache.extract() as Record<string, unknown>;
    expect(Object.keys(cached).filter((key) => key !== 'ROOT_QUERY')).toEqual([]);
  });
});

describe('useRelationPreview for the users and groups chips', () => {
  const permissionUsers = {
    request: {
      query: GetPermissionRelationsPreviewDocument,
      variables: { scope, id: 'p-1', withGroups: false, withUsers: true, withTags: false },
    },
    result: {
      data: {
        permissions: {
          __typename: 'PermissionPage',
          permissions: [
            {
              __typename: 'Permission',
              id: 'p-1',
              users: [{ __typename: 'User', id: 'u-1', name: 'Ada' }],
            },
          ],
        },
      },
    },
  };
  const groupUsersDenied = {
    request: {
      query: GetGroupRelationsPreviewDocument,
      variables: {
        scope,
        id: 'g-1',
        withPermissions: false,
        withUsers: true,
        withRoles: false,
        withTags: false,
      },
    },
    result: { errors: [new GraphQLError('Forbidden')] },
  };
  const withMocks =
    (mocks: ReadonlyArray<unknown>) =>
    ({ children }: { children: ReactNode }) => (
      <MockedProvider mocks={mocks as never}>{children}</MockedProvider>
    );

  it('selects only the permission’s users', async () => {
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'permission', relation: 'users' }, 'p-1'),
      { wrapper: withMocks([permissionUsers]) }
    );
    act(() => result.current.load());
    await waitFor(() =>
      expect(result.current.items).toEqual([expect.objectContaining({ id: 'u-1', name: 'Ada' })])
    );
  });

  it('reports an error, shown as "Not available", when the viewer may not list users', async () => {
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'group', relation: 'users' }, 'g-1'),
      { wrapper: withMocks([groupUsersDenied]) }
    );
    act(() => result.current.load());
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.items).toBeUndefined();
  });
});

describe('useRelationPreview for the roles, groups and permissions chips of the other lists', () => {
  const withMocks =
    (mocks: ReadonlyArray<unknown>) =>
    ({ children }: { children: ReactNode }) => (
      <MockedProvider mocks={mocks as never}>{children}</MockedProvider>
    );

  it('selects only the role’s users, with what their email is read from', async () => {
    const roleUsers = {
      request: {
        query: GetRoleRelationsPreviewDocument,
        variables: { scope, id: 'role-1', withGroups: false, withUsers: true, withTags: false },
      },
      result: {
        data: {
          roles: {
            __typename: 'RolePage',
            roles: [
              {
                __typename: 'Role',
                id: 'role-1',
                users: [
                  {
                    __typename: 'User',
                    id: 'u-1',
                    name: 'Ada',
                    authenticationMethods: [
                      {
                        __typename: 'UserAuthenticationMethod',
                        provider: 'email',
                        providerId: 'ada@example.test',
                      },
                    ],
                  },
                ],
                userCount: 1,
              },
            ],
          },
        },
      },
    };
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'role', relation: 'users' }, 'role-1'),
      { wrapper: withMocks([roleUsers]) }
    );
    act(() => result.current.load());
    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({
          id: 'u-1',
          name: 'Ada',
          authenticationMethods: [
            expect.objectContaining({ provider: 'email', providerId: 'ada@example.test' }),
          ],
        }),
      ])
    );
  });

  it('selects only the group’s roles', async () => {
    const groupRoles = {
      request: {
        query: GetGroupRelationsPreviewDocument,
        variables: {
          scope,
          id: 'g-1',
          withPermissions: false,
          withUsers: false,
          withRoles: true,
          withTags: false,
        },
      },
      result: {
        data: {
          groups: {
            __typename: 'GroupPage',
            groups: [
              {
                __typename: 'Group',
                id: 'g-1',
                roles: [{ __typename: 'Role', id: 'r-1', name: 'Editor' }],
                roleCount: 1,
              },
            ],
          },
        },
      },
    };
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'group', relation: 'roles' }, 'g-1'),
      { wrapper: withMocks([groupRoles]) }
    );
    act(() => result.current.load());
    await waitFor(() =>
      expect(result.current.items).toEqual([expect.objectContaining({ id: 'r-1', name: 'Editor' })])
    );
  });

  const userPreview = (flags: { withGroups: boolean; withPermissions: boolean }, user: object) => ({
    request: {
      query: GetUserRelationsPreviewDocument,
      variables: { scope, id: 'u-1', withRoles: false, withTags: false, ...flags },
    },
    result: {
      data: {
        users: {
          __typename: 'UserPage',
          users: [{ __typename: 'User', id: 'u-1', ...user }],
        },
      },
    },
  });

  it('lists a user’s direct groups, as the groups list narrows them to the scope', async () => {
    const mock = userPreview(
      { withGroups: true, withPermissions: false },
      {
        groups: [
          { __typename: 'Group', id: 'g-1', name: 'Editors' },
          { __typename: 'Group', id: 'g-2', name: 'Viewers' },
        ],
        groupCount: 2,
      }
    );
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'user', relation: 'groups' }, 'u-1'),
      { wrapper: withMocks([mock]) }
    );
    act(() => result.current.load());
    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({ id: 'g-1', name: 'Editors' }),
        expect.objectContaining({ id: 'g-2', name: 'Viewers' }),
      ])
    );
  });

  it('lists a user’s direct permissions', async () => {
    const mock = userPreview(
      { withGroups: false, withPermissions: true },
      {
        permissions: [{ __typename: 'Permission', id: 'p-1', name: 'Read' }],
        permissionCount: 1,
      }
    );
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'user', relation: 'permissions' }, 'u-1'),
      { wrapper: withMocks([mock]) }
    );
    act(() => result.current.load());
    await waitFor(() =>
      expect(result.current.items).toEqual([expect.objectContaining({ id: 'p-1', name: 'Read' })])
    );
  });

  it('reports an error, shown as "Not available", when the viewer may not list groups', async () => {
    const mock = {
      request: userPreview({ withGroups: true, withPermissions: false }, {}).request,
      result: { errors: [new GraphQLError('Forbidden')] },
    };
    const { result } = renderHook(
      () => useRelationPreview({ entity: 'user', relation: 'groups' }, 'u-1'),
      { wrapper: withMocks([mock]) }
    );
    act(() => result.current.load());
    await waitFor(() => expect(result.current.error).toBe(true));
  });
});

describe('useRelationPage', () => {
  const secondPage = {
    request: {
      query: GetPermissionRelationsPreviewDocument,
      variables: {
        scope,
        id: 'p-1',
        page: 2,
        limit: 10,
        withGroups: true,
        withUsers: false,
        withTags: false,
      },
    },
    result: {
      data: {
        permissions: {
          __typename: 'PermissionPage',
          permissions: [
            {
              __typename: 'Permission',
              id: 'p-1',
              groups: [{ __typename: 'Group', id: 'g-11', name: 'Auditors' }],
              groupCount: 11,
            },
          ],
        },
      },
    },
  };

  it('fetches the requested page of the relationship with its count, from the preview document', async () => {
    const { result } = renderHook(
      () =>
        useRelationPage({ entity: 'permission', relation: 'groups' }, 'p-1', {
          page: 2,
          limit: 10,
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <MockedProvider mocks={[secondPage]}>{children}</MockedProvider>
        ),
      }
    );

    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({ id: 'g-11', name: 'Auditors' }),
      ])
    );
    expect(result.current.totalCount).toBe(11);
    expect(result.current.error).toBe(false);
  });

  it('fetches a page of a role’s users with their count, for the role page', async () => {
    const roleUsers = {
      request: {
        query: GetRoleRelationsPreviewDocument,
        variables: {
          scope,
          id: 'r-1',
          page: 1,
          limit: 10,
          withGroups: false,
          withUsers: true,
          withTags: false,
        },
      },
      result: {
        data: {
          roles: {
            __typename: 'RolePage',
            roles: [
              {
                __typename: 'Role',
                id: 'r-1',
                users: [
                  {
                    __typename: 'User',
                    id: 'u-1',
                    name: 'Sam Lee',
                    authenticationMethods: [
                      {
                        __typename: 'UserAuthenticationMethod',
                        provider: 'email',
                        providerId: 'sam.lee@example.test',
                      },
                    ],
                  },
                ],
                userCount: 1,
              },
            ],
          },
        },
      },
    };
    const { result } = renderHook(
      () => useRelationPage({ entity: 'role', relation: 'users' }, 'r-1', { page: 1, limit: 10 }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <MockedProvider mocks={[roleUsers]}>{children}</MockedProvider>
        ),
      }
    );

    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({ id: 'u-1', name: 'Sam Lee' }),
      ])
    );
    expect(result.current.totalCount).toBe(1);
  });

  it('fetches a page of the roles that include a group, with their count, for the group page', async () => {
    const groupRoles = {
      request: {
        query: GetGroupRelationsPreviewDocument,
        variables: {
          scope,
          id: 'g-1',
          page: 2,
          limit: 10,
          withPermissions: false,
          withUsers: false,
          withRoles: true,
          withTags: false,
        },
      },
      result: {
        data: {
          groups: {
            __typename: 'GroupPage',
            groups: [
              {
                __typename: 'Group',
                id: 'g-1',
                roles: [{ __typename: 'Role', id: 'r-11', name: 'Finance lead' }],
                roleCount: 11,
              },
            ],
          },
        },
      },
    };
    const { result } = renderHook(
      () => useRelationPage({ entity: 'group', relation: 'roles' }, 'g-1', { page: 2, limit: 10 }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <MockedProvider mocks={[groupRoles]}>{children}</MockedProvider>
        ),
      }
    );

    await waitFor(() =>
      expect(result.current.items).toEqual([
        expect.objectContaining({ id: 'r-11', name: 'Finance lead' }),
      ])
    );
    expect(result.current.totalCount).toBe(11);
  });

  it('searches and sorts a group’s members in the API, with the count of what matches', async () => {
    const searched = {
      request: {
        query: GetGroupRelationsPreviewDocument,
        variables: {
          scope,
          id: 'g-1',
          page: 1,
          limit: 10,
          search: 'sam',
          usersSort: { field: 'name', order: 'DESC' },
          withPermissions: false,
          withUsers: true,
          withRoles: false,
          withTags: false,
        },
      },
      result: {
        data: {
          groups: {
            __typename: 'GroupPage',
            groups: [
              {
                __typename: 'Group',
                id: 'g-1',
                users: [
                  { __typename: 'User', id: 'u-2', name: 'Sam Lee', authenticationMethods: [] },
                ],
                userCount: 3,
              },
            ],
          },
        },
      },
    };
    const { result } = renderHook(
      () =>
        useRelationPage({ entity: 'group', relation: 'users' }, 'g-1', {
          page: 1,
          limit: 10,
          search: ' sam ',
          sort: { field: 'name', order: SortOrder.Desc },
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <MockedProvider mocks={[searched]}>{children}</MockedProvider>
        ),
      }
    );

    await waitFor(() =>
      expect(result.current.items).toEqual([expect.objectContaining({ id: 'u-2' })])
    );
    expect(result.current.totalCount).toBe(3);
  });
});
