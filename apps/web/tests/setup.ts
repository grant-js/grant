// Web app test setup
import '@testing-library/jest-dom/vitest';

import { createElement, type ReactNode } from 'react';
import { vi } from 'vitest';

// Global test setup for web app
// Add any web-specific test utilities here

// `@/i18n/navigation` builds next-intl's navigation helpers, which the test runner cannot resolve
// (they import `next/navigation` from next-intl's own package). Every list and detail table reaches
// it through `DataTable`'s row link, so a test gets this stand-in unless it mocks the module itself.
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children?: ReactNode }) =>
    createElement('a', { href, ...rest }, children),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));
