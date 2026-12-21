// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NotificationBell } from './notification-bell';

let unreadCount = 0;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@apollo/client/react', () => ({
  useApolloClient: () => ({
    query: vi.fn().mockResolvedValue({ data: { myNotifications: { notifications: [] } } }),
  }),
}));

vi.mock('@/hooks/notifications/use-unread-notification-count', () => ({
  useUnreadNotificationCount: () => ({ unreadCount, refetch: vi.fn() }),
}));

vi.mock('@/hooks/notifications/use-mark-notification-read', () => ({
  useMarkNotificationRead: () => vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  unreadCount = 0;
});

describe('NotificationBell trigger', () => {
  it('renders the icon button with the capped unread badge by default', () => {
    unreadCount = 120;
    render(<NotificationBell />);

    const button = screen.getByRole('button', { name: 'ariaLabel' });
    expect(button.className).toContain('relative');
    expect(button.textContent).toBe('99+');
  });

  it('renders a custom trigger with the unread state and still opens the popover', async () => {
    unreadCount = 3;
    render(
      <NotificationBell
        trigger={({ unreadCount: count, badgeLabel }) => (
          <button type="button">{`Notifications ${count}/${badgeLabel}`}</button>
        )}
      />
    );

    expect(screen.queryByRole('button', { name: 'ariaLabel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications 3/3' }));

    expect(await screen.findByText('title')).toBeTruthy();
  });
});
