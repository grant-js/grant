// @vitest-environment jsdom

import type { User } from '@grantjs/schema';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useUsersStore } from '@/stores/users.store';

import { UserSignInCard } from './user-sign-in-card';

const state = vi.hoisted(() => ({ grants: {} as Record<string, boolean> }));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));
vi.mock('@grantjs/client/react', () => ({
  useGrant: (_resource: string, action: string) => state.grants[action] ?? false,
}));
vi.mock('@/hooks/auth', () => ({ useRequiresEmailVerificationForMutation: () => false }));
vi.mock('@/hooks/common', () => ({
  useProjectUserScope: () => ({ tenant: 'organizationProject', id: 'org-1:project-1' }),
}));
vi.mock('@/components/common/oauth-provider-icon', () => ({ OAuthProviderIcon: () => null }));
vi.mock('@/components/common', () => ({
  CopyToClipboard: () => null,
  FeatureModuleCard: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
    <section>
      {children}
      {footer}
    </section>
  ),
  EntityDetailInfoTable: ({
    rows,
  }: {
    rows: Array<{ id: string; label: string; value: ReactNode }>;
  }) => (
    <ul>
      {rows.map((row) => (
        <li key={row.id}>
          {row.label} {row.value}
        </li>
      ))}
    </ul>
  ),
}));

const withEmail = {
  id: 'user-1',
  name: 'Member',
  authenticationMethods: [{ provider: 'email', providerId: 'member@example.test' }],
} as unknown as User;
const withoutMethods = {
  id: 'user-2',
  name: 'Shell',
  authenticationMethods: [],
} as unknown as User;

describe('UserSignInCard', () => {
  beforeEach(() => {
    state.grants = { SetEmail: true, SetPassword: true };
    useUsersStore.setState({ userToSetEmail: null, userToSetPassword: null });
  });

  it('lists the sign-in methods', () => {
    render(<UserSignInCard user={withEmail} />);

    expect(screen.getByText(/member@example\.test/)).toBeTruthy();
  });

  it('says so when there is no sign-in method', () => {
    render(<UserSignInCard user={withoutMethods} />);

    expect(screen.getByText('user.signIn.empty')).toBeTruthy();
  });

  it('opens the set-email and set-password dialogs through the users store', () => {
    render(<UserSignInCard user={withEmail} />);

    fireEvent.click(screen.getByText('users.actions.setEmail'));
    expect(useUsersStore.getState().userToSetEmail).toBe(withEmail);

    fireEvent.click(screen.getByText('users.actions.setPassword'));
    expect(useUsersStore.getState().userToSetPassword).toBe(withEmail);
  });

  it('hides each action without its permission', () => {
    state.grants = { SetEmail: true, SetPassword: false };
    const { unmount } = render(<UserSignInCard user={withEmail} />);
    expect(screen.getByText('users.actions.setEmail')).toBeTruthy();
    expect(screen.queryByText('users.actions.setPassword')).toBeNull();
    unmount();

    state.grants = { SetEmail: false, SetPassword: true };
    render(<UserSignInCard user={withEmail} />);
    expect(screen.queryByText('users.actions.setEmail')).toBeNull();
    expect(screen.getByText('users.actions.setPassword')).toBeTruthy();
  });

  it('shows no password status', () => {
    render(<UserSignInCard user={{ ...withEmail, hasPassword: true } as unknown as User} />);

    expect(screen.queryByText(/password/i, { selector: 'li, p' })).toBeNull();
  });
});
