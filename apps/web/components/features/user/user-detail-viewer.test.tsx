// @vitest-environment jsdom

import type { User } from '@grantjs/schema';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useUsersStore } from '@/stores/users.store';

import { UserDetailViewer } from './user-detail-viewer';

const push = vi.fn();
const refetch = vi.fn();
const dialogs = vi.hoisted(() => ({
  email: null as null | ((o: { linkedUserId?: string }) => unknown),
  password: null as null | (() => unknown),
}));
const params = vi.hoisted(() => ({
  value: {} as Record<string, string>,
}));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({ useParams: () => params.value }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/entity-detail-url', () => ({
  getEntityDetailUrl: (p: Record<string, string | undefined>) =>
    `/${p.organizationId ? `organizations/${p.organizationId}` : `accounts/${p.accountId}`}/projects/${p.projectId}/users/${p.entityId}`,
}));
vi.mock('@/hooks/common', () => ({
  useScopeFromParams: () => ({ tenant: 'organizationProject', id: 'org-1:project-1' }),
}));
vi.mock('@/hooks/users', () => ({
  useUsers: () => ({
    users: [{ id: 'user-1', name: 'Shell', authenticationMethods: [] }] as unknown as User[],
    loading: false,
    error: null,
    refetch,
  }),
}));
vi.mock('@/components/features/api-keys', () => ({ ApiKeys: () => null }));
vi.mock('@/components/layout', () => ({
  FeatureDetailLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  FeatureDetailSkeleton: () => null,
}));
vi.mock('./user-general-card', () => ({ UserGeneralCard: () => <div>general-card</div> }));
vi.mock('./user-sign-in-card', () => ({ UserSignInCard: () => <div>sign-in-card</div> }));
vi.mock('./user-metadata-card', () => ({ UserMetadataCard: () => null }));
vi.mock('./user-roles', () => ({ UserRoles: () => null }));
vi.mock('./user-groups', () => ({ UserGroups: () => null }));
vi.mock('./user-permissions', () => ({ UserPermissions: () => null }));
vi.mock('./user-tags', () => ({ UserTags: () => null }));
vi.mock('@/components/features/users/user-set-email-dialog', () => ({
  UserSetEmailDialog: ({ onDone }: { onDone: typeof dialogs.email }) => {
    dialogs.email = onDone;
    return null;
  },
}));
vi.mock('@/components/features/users/user-set-password-dialog', () => ({
  UserSetPasswordDialog: ({ onDone }: { onDone: typeof dialogs.password }) => {
    dialogs.password = onDone;
    return null;
  },
}));

describe('UserDetailViewer sign-in actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    params.value = { organizationId: 'org-1', projectId: 'project-1', userId: 'user-1' };
    useUsersStore.setState({ userToSetEmail: null, userToSetPassword: null });
  });

  it('shows the Sign-in card after General and mounts both dialogs', () => {
    render(<UserDetailViewer />);

    expect(screen.getByText('sign-in-card')).toBeTruthy();
    expect(dialogs.email).toBeTypeOf('function');
    expect(dialogs.password).toBeTypeOf('function');
  });

  it('refetches after the email or the password was set', async () => {
    render(<UserDetailViewer />);

    await act(async () => {
      await dialogs.email!({});
    });
    expect(refetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      await dialogs.password!();
    });
    expect(refetch).toHaveBeenCalledTimes(2);
    expect(push).not.toHaveBeenCalled();
  });

  it('after a link, goes to the holder in the organization route tree', async () => {
    render(<UserDetailViewer />);

    await act(async () => {
      await dialogs.email!({ linkedUserId: 'holder-1' });
    });

    expect(push).toHaveBeenCalledWith('/organizations/org-1/projects/project-1/users/holder-1');
    expect(refetch).not.toHaveBeenCalled();
  });

  it('after a link, goes to the holder in the account route tree', async () => {
    params.value = { accountId: 'account-1', projectId: 'project-1', userId: 'user-1' };
    render(<UserDetailViewer />);

    await act(async () => {
      await dialogs.email!({ linkedUserId: 'holder-1' });
    });

    expect(push).toHaveBeenCalledWith('/accounts/account-1/projects/project-1/users/holder-1');
  });

  it('leaves no dialog open in the shared store when the page unmounts', async () => {
    const { unmount } = render(<UserDetailViewer />);
    act(() => {
      useUsersStore.getState().setUserToSetEmail({ id: 'user-1' } as User);
      useUsersStore.getState().setUserToSetPassword({ id: 'user-1' } as User);
    });

    unmount();

    await waitFor(() => {
      expect(useUsersStore.getState().userToSetEmail).toBeNull();
      expect(useUsersStore.getState().userToSetPassword).toBeNull();
    });
  });
});
