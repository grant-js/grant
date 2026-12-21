// @vitest-environment jsdom
import type { User } from '@grantjs/schema';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserAuthMethodsChip } from './user-auth-methods-chip';

vi.mock('@/hooks/common', () => ({ useRelationPreview: () => ({}) }));
vi.mock('next/navigation', () => ({ useParams: () => ({}) }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => {
    const t = (key: string, values?: Record<string, unknown>) =>
      key === 'authMethodCount'
        ? `${values?.count} methods`
        : key === 'providers.email'
          ? 'Email'
          : key === 'providers.github'
            ? 'GitHub'
            : `${namespace}.${key}`;
    t.has = () => false;
    return t;
  },
}));

const user = (methods: Array<{ provider: string; providerId: string }>) =>
  ({ id: 'u-1', authenticationMethods: methods }) as unknown as User;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('UserAuthMethodsChip', () => {
  it('shows the count and lists each method with its identifier on hover', () => {
    render(
      <UserAuthMethodsChip
        user={user([
          { provider: 'email', providerId: 'person@example.test' },
          { provider: 'github', providerId: 'octo-1' },
        ])}
      />
    );
    fireEvent.mouseEnter(screen.getByRole('button', { name: '2 methods' }));
    act(() => vi.advanceTimersByTime(300));
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Email');
    expect(items[0]).toHaveTextContent('person@example.test');
    expect(items[1]).toHaveTextContent('GitHub');
    expect(items[1]).toHaveTextContent('octo-1');
  });

  it('is a plain chip without a popover when there are no methods', () => {
    render(<UserAuthMethodsChip user={user([])} />);
    expect(screen.getByText('0 methods')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
