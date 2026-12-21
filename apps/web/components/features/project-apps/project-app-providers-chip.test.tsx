// @vitest-environment jsdom
import type { ProjectApp } from '@grantjs/schema';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectAppProvidersChip } from './project-app-providers-chip';

vi.mock('@/hooks/common', () => ({ useRelationPreview: () => ({}) }));
vi.mock('next/navigation', () => ({ useParams: () => ({}) }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => {
    const t = (key: string, values?: Record<string, unknown>) =>
      key === 'providerCount'
        ? `${values?.count} providers`
        : key === 'providers.email'
          ? 'Email'
          : key === 'providers.github'
            ? 'GitHub'
            : key;
    t.has = () => false;
    return t;
  },
}));

const app = (enabledProviders: string[]) =>
  ({ id: 'a-1', enabledProviders }) as unknown as ProjectApp;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('ProjectAppProvidersChip', () => {
  it('shows the count and lists the providers on hover', () => {
    render(<ProjectAppProvidersChip app={app(['email', 'github'])} />);
    fireEvent.mouseEnter(screen.getByRole('button', { name: '2 providers' }));
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Email',
      'GitHub',
    ]);
  });

  it('is a plain chip when no provider is enabled', () => {
    render(<ProjectAppProvidersChip app={app([])} />);
    expect(screen.getByText('0 providers')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
