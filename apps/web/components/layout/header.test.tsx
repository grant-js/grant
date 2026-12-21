// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RUNTIME_CONFIG_DEFAULTS, type RuntimeConfig } from '@/lib/runtime-config';

import { Header } from './header';

let runtimeConfig: RuntimeConfig = RUNTIME_CONFIG_DEFAULTS;
let authenticated = false;
let badgeLabel: string | null = null;

vi.mock('@/components/providers/runtime-config-provider', () => ({
  useRuntimeConfig: () => runtimeConfig,
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/components/common', () => ({
  DemoModeDialogProvider: ({ children }: { children: ReactNode }) => children,
  DemoModeDialogTrigger: () => null,
  LogoMark: () => null,
  LogoWordmark: () => null,
}));

// The real bell wraps `trigger` in a popover; the header only needs the trigger it renders.
vi.mock('@/components/features/notifications', () => ({
  NotificationBell: ({
    trigger,
  }: {
    trigger?: (state: { unreadCount: number; badgeLabel: string | null }) => ReactNode;
  }) =>
    trigger ? (
      trigger({ unreadCount: badgeLabel ? Number(badgeLabel) : 0, badgeLabel })
    ) : (
      <button type="button" data-testid="desktop-bell" />
    ),
}));

vi.mock('@/components/features/settings', () => ({
  LanguageSwitcher: () => null,
  ThemeToggle: () => null,
}));

vi.mock('@/components/layout/oauth-branding-context', () => ({
  useOAuthBrandingTheme: () => null,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href, ...rest }: { children: ReactNode; href: string; className?: string }) =>
    createElement('a', { href, ...rest }, children),
  usePathname: () => '/dashboard',
}));

vi.mock('@/stores/auth.store', () => ({
  useAuthStore: () => ({ isAuthenticated: () => authenticated }),
}));

/** Every rendered link with this href; the header renders a desktop and a mobile copy. */
function linksTo(href: string) {
  return screen
    .queryAllByRole('link', { hidden: true })
    .filter((a) => a.getAttribute('href') === href);
}

describe('Header navigation links', () => {
  beforeEach(() => {
    runtimeConfig = {
      ...RUNTIME_CONFIG_DEFAULTS,
      apiReferenceEnabled: true,
      graphqlPlaygroundEnabled: true,
    };
  });

  afterEach(cleanup);

  it('links to the API reference and the GraphQL sandbox when both are enabled', () => {
    render(createElement(Header));

    expect(linksTo('/api-docs')).toHaveLength(2);
    expect(linksTo('/graphql')).toHaveLength(2);
  });

  it('hides the API reference link when Swagger UI is disabled', () => {
    runtimeConfig = { ...runtimeConfig, apiReferenceEnabled: false };
    render(createElement(Header));

    expect(linksTo('/api-docs')).toHaveLength(0);
    expect(linksTo('/graphql')).toHaveLength(2);
  });

  it('hides the GraphQL link when the Apollo Sandbox is disabled', () => {
    runtimeConfig = { ...runtimeConfig, graphqlPlaygroundEnabled: false };
    render(createElement(Header));

    expect(linksTo('/graphql')).toHaveLength(0);
    expect(linksTo('/api-docs')).toHaveLength(2);
  });

  it('shows neither API link before /api/config answers (defaults)', () => {
    runtimeConfig = RUNTIME_CONFIG_DEFAULTS;
    render(createElement(Header));

    expect(linksTo('/api-docs')).toHaveLength(0);
    expect(linksTo('/graphql')).toHaveLength(0);
  });

  it('links Docs to the configured docs site, with exactly one slash before the page', () => {
    runtimeConfig = { ...runtimeConfig, docsUrl: 'https://demo.grantjs.org/docs/' };
    render(createElement(Header));

    expect(linksTo('https://demo.grantjs.org/docs/')).toHaveLength(2);
  });

  it('keeps the built-in docs link when no docs URL is configured', () => {
    // Vitest's jsdom origin is http://localhost:3000, the web dev port, so the fallback is the
    // VitePress dev server; outside dev it is same-origin /docs (lib/constants.test.ts).
    render(createElement(Header));

    expect(linksTo('http://localhost:5173/docs/')).toHaveLength(2);
  });
});

describe('Header mobile layout', () => {
  beforeEach(() => {
    runtimeConfig = RUNTIME_CONFIG_DEFAULTS;
    authenticated = true;
    badgeLabel = null;
  });

  afterEach(cleanup);

  it('shows the version next to the menu button and not inside the menu', () => {
    render(createElement(Header));

    const version = screen.getByTestId('mobile-version');
    const menuButton = screen.getByRole('button', { name: 'Toggle menu' });
    expect(version.parentElement).toBe(menuButton.parentElement);
    expect(menuButton.parentElement?.className).toContain('md:hidden');
    expect(within(screen.getByTestId('mobile-menu')).queryByTitle('App version')).toBeNull();
  });

  it('keeps the desktop version in the desktop row', () => {
    render(createElement(Header));

    expect(screen.getAllByTitle('App version')).toHaveLength(2);
  });

  it('renders Notifications as a link-style row in the mobile menu, like the other items', () => {
    render(createElement(Header));

    const menu = screen.getByTestId('mobile-menu');
    const row = within(menu).getByRole('button', {
      name: 'navigation.notifications',
      hidden: true,
    });
    const docs = within(menu).getAllByRole('link', { hidden: true })[0];
    expect(row.className).toBe(docs.className);
    // No icon-button chrome; the desktop icon button stays in the desktop row only.
    expect(within(menu).queryByTestId('desktop-bell')).toBeNull();
    expect(screen.getAllByTestId('desktop-bell')).toHaveLength(1);
  });

  it('shows the unread count as a badge on the row', () => {
    badgeLabel = '99+';
    render(createElement(Header));

    const menu = screen.getByTestId('mobile-menu');
    expect(within(menu).getByText('99+')).toBeTruthy();
  });

  it('has no notifications row when signed out', () => {
    authenticated = false;
    render(createElement(Header));

    expect(screen.queryByText('navigation.notifications')).toBeNull();
  });
});
