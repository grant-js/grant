// @vitest-environment jsdom
import { Tenant } from '@grantjs/schema';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const apiKeys = [
  {
    id: 'key-role',
    name: 'Role key',
    description: null,
    clientId: 'client-id-with-a-very-long-value-0123456789abcdef',
    isRevoked: false,
    expiresAt: null,
    lastUsedAt: null,
    createdAt: '2026-03-04T10:15:00.000Z',
    updatedAt: '2026-05-06T18:45:00.000Z',
    role: { id: 'r-1', name: 'Operator' },
    permissions: null,
  },
  {
    id: 'key-scopes',
    name: 'Scopes key',
    description: null,
    clientId: 'client-id-2',
    isRevoked: false,
    expiresAt: null,
    lastUsedAt: null,
    createdAt: '2026-03-04T10:15:00.000Z',
    updatedAt: '2026-05-06T18:45:00.000Z',
    role: null,
    permissions: [
      { id: 'p-1', name: 'p1', action: 'read', resource: { id: 'x', slug: 'x', name: 'X' } },
      { id: 'p-2', name: 'p2', action: 'write', resource: { id: 'x', slug: 'x', name: 'X' } },
    ],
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
vi.mock('@/stores/api-keys.store', () => ({
  useApiKeysStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({
      apiKeys,
      loading: false,
      search: '',
      limit: 10,
      handleApiKeyCreated: vi.fn(),
    }),
}));
vi.mock('@/hooks/common', () => ({
  useEntityDetailHref: () => () => '/dashboard/key',
  usePageCardFields: () => ({ arrange: <T,>(items: T[]) => items }),
  useScopeFromParams: () => ({ tenant: Tenant.OrganizationProject, id: 'org-1:project-1' }),
  useRelationPreview: () => ({}),
}));
vi.mock('./api-key-actions', () => ({ ApiKeyActions: () => null }));
vi.mock('./api-key-create-action', () => ({ ApiKeyCreateAction: () => null }));

const { ApiKeyCards } = await import('./api-key-cards');

function card(name: string) {
  return screen.getByRole('link', { name }).closest('[data-slot="card"]') as HTMLElement;
}

describe('ApiKeyCards', () => {
  it('keeps the client ID out of the card: label left, a copy button right', () => {
    render(<ApiKeyCards />);
    const body = card('Role key');

    expect(body.textContent).not.toContain('client-id-with-a-very-long-value');
    const row = within(body).getByText('user.apiKeys.table.clientId').closest('[data-layout]');
    expect(row).toHaveAttribute('data-layout', 'inline');
    expect(
      within(row as HTMLElement).getByRole('button', { name: 'common.copyClientId' })
    ).toBeInTheDocument();
  });

  it('shows the role and the permissions on separate rows', () => {
    render(<ApiKeyCards />);
    const rowOf = (name: string, label: string) =>
      within(card(name)).getByText(label).closest('[data-layout]') as HTMLElement;

    // A key with a role: its name, and no permissions of its own.
    expect(rowOf('Role key', 'user.apiKeys.table.roleName')).toHaveTextContent('Operator');
    expect(rowOf('Role key', 'user.apiKeys.table.permissions')).toHaveTextContent('common.none');
    // A key with permissions: no role, and the count chip.
    expect(rowOf('Scopes key', 'user.apiKeys.table.roleName')).toHaveTextContent('common.none');
    expect(rowOf('Scopes key', 'user.apiKeys.table.permissions')).toHaveTextContent(
      'user.apiKeys.permissionsCount 2'
    );
  });

  it('ends with Created and Updated rows and has no footer', () => {
    render(<ApiKeyCards />);
    const body = card('Role key');
    const labels = Array.from(body.querySelectorAll('[data-layout]')).map(
      (row) => row.firstElementChild?.textContent
    );

    expect(labels.slice(-2)).toEqual(['common.audit.created', 'common.audit.updated']);
    expect(body.querySelector('[data-slot="card-footer"]')).toBeNull();
    // The ID is not on the card any more: Copy ID lives in the menu.
    expect(body.textContent).not.toContain('key-role');
  });
});
