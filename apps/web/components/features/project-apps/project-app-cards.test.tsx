// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const projectApps = [
  {
    id: 'app-1',
    name: 'Console',
    clientId: 'app-client-id-with-a-very-long-value-0123456789abcdef',
    allowSignUp: true,
    enabledProviders: ['email'],
    tags: [],
    createdAt: '2026-03-04T10:15:00.000Z',
    updatedAt: '2026-05-06T18:45:00.000Z',
  },
];

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) =>
    Object.assign(
      (key: string, values?: Record<string, unknown>) =>
        `${namespace ? `${namespace}.` : ''}${key}${values ? ` ${Object.values(values).join(' ')}` : ''}`,
      { has: () => false }
    ),
}));
vi.mock('next/navigation', () => ({ useParams: () => ({}) }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/stores/project-apps.store', () => ({
  useProjectAppsStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({ projectApps, loading: false, search: '', limit: 10 }),
}));
vi.mock('@/hooks/common', () => ({
  useEntityDetailHref: () => () => '/dashboard/app',
  usePageCardFields: () => ({ arrange: <T,>(items: T[]) => items }),
  useScopeFromParams: () => ({ tenant: 'organizationProject', id: 'org-1:project-1' }),
  useRelationPreview: () => ({}),
}));
vi.mock('./project-app-actions', () => ({ ProjectAppActions: () => null }));

const { ProjectAppCards } = await import('./project-app-cards');

describe('ProjectAppCards', () => {
  it('shows the client ID as a copy button only, on one row with its label', () => {
    render(<ProjectAppCards />);
    const card = screen
      .getByRole('link', { name: 'Console' })
      .closest('[data-slot="card"]') as HTMLElement;

    expect(card.textContent).not.toContain('app-client-id-with-a-very-long-value');
    const row = within(card).getByText('projectApps.table.clientId').closest('[data-layout]');
    expect(row).toHaveAttribute('data-layout', 'inline');
    expect(
      within(row as HTMLElement).getByRole('button', { name: 'common.copyClientId' })
    ).toBeInTheDocument();
  });

  it('ends with Created and Updated, and has no footer', () => {
    render(<ProjectAppCards />);
    const card = screen
      .getByRole('link', { name: 'Console' })
      .closest('[data-slot="card"]') as HTMLElement;
    const labels = Array.from(card.querySelectorAll('[data-layout]')).map(
      (row) => row.firstElementChild?.textContent
    );

    expect(labels.slice(-2)).toEqual(['common.audit.created', 'common.audit.updated']);
    expect(card.querySelector('[data-slot="card-footer"]')).toBeNull();
  });
});
