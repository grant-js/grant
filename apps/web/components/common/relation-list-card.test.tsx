// @vitest-environment jsdom
import { SortOrder } from '@grantjs/schema';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';
import type { RelationPageSort } from '@/hooks/common/use-relation-preview';

import { RelationListCard, type RelationListCardProps } from './relation-list-card';

const page = {
  items: undefined as
    | Array<{
        id: string;
        name: string;
        description?: string | null;
        authenticationMethods?: Array<{ provider: string; providerId: string }>;
      }>
    | undefined,
  totalCount: 0,
  loading: false,
  error: false,
  refetch: vi.fn(),
};
const useRelationPage = vi.fn((..._args: unknown[]) => page);

vi.mock('@/hooks/common/use-relation-preview', () => ({
  useRelationPage: (...args: unknown[]) => useRelationPage(...args),
}));
vi.mock('@/hooks/common/use-current-user-id', () => ({ useCurrentUserId: () => 'viewer' }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ organizationId: 'org-1', projectId: 'project-1' }),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) =>
    `${namespace ? `${namespace}.` : ''}${key}${values ? ` ${Object.values(values).join(' ')}` : ''}`,
}));

const BASE = '/dashboard/organizations/org-1/projects/project-1';
const users = (n: number, offset = 0) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u-${offset + i + 1}`,
    name: `User ${offset + i + 1}`,
  }));

/** Stands in for the list's sorter: shows the card's sort and sorts by name, descending. */
const sorter = (
  sort: RelationPageSort,
  onSortChange: (field: string, order: SortOrder) => void
) => (
  <button type="button" onClick={() => onSortChange('name', SortOrder.Desc)}>
    {`sorter ${sort.field} ${sort.order}`}
  </button>
);

type CardTarget = Pick<RelationListCardProps, 'entity' | 'relation' | 'entityId' | 'messages'>;

const renderCard = (
  target: CardTarget = {
    entity: 'group',
    relation: 'users',
    entityId: 'g-1',
    messages: 'group.members',
  } as CardTarget
) =>
  render(
    <TooltipProvider>
      <RelationListCard {...(target as RelationListCardProps)} icon={null} sorter={sorter} />
    </TooltipProvider>
  );

const lastCall = () => useRelationPage.mock.calls.at(-1);

beforeEach(() => {
  Object.assign(page, { items: undefined, totalCount: 0, loading: false, error: false });
  page.refetch.mockClear();
  useRelationPage.mockClear();
  window.localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

describe('RelationListCard', () => {
  it('lists the related users, each linked to the user page, and nothing to edit', () => {
    Object.assign(page, { items: users(2), totalCount: 2 });
    renderCard();

    expect(screen.getByText('User 1')).toBeDefined();
    expect(
      screen.getByLabelText('common.openEntity.user User 2').closest('a')?.getAttribute('href')
    ).toBe(`${BASE}/users/u-2`);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('pads the avatar column as a table without checkboxes does', () => {
    Object.assign(page, { items: users(1), totalCount: 1 });
    renderCard();

    const avatarCell = screen.getByText('User 1').closest('tr')?.querySelector('td');
    expect(avatarCell?.className).toContain('pl-2');
  });

  it('shows users’ name and email in two columns, and "—" without an email sign-in', () => {
    Object.assign(page, {
      items: [
        {
          id: 'u-1',
          name: 'Sam Lee',
          authenticationMethods: [{ provider: 'email', providerId: 'sam.lee@example.test' }],
        },
        { id: 'u-2', name: 'Sam Lee' },
      ],
      totalCount: 2,
    });
    renderCard();

    expect(screen.getByText('users.table.email')).toBeDefined();
    expect(screen.getAllByText('Sam Lee')).toHaveLength(2);
    expect(screen.getAllByTestId('relation-list-email').map((el) => el.textContent)).toEqual([
      'sam.lee@example.test',
      '—',
    ]);
  });

  it('shows groups with their description column hidden by default, and no email', () => {
    Object.assign(page, {
      items: [{ id: 'g-1', name: 'Finance', description: 'Pays invoices' }],
      totalCount: 1,
    });
    renderCard({
      entity: 'permission',
      relation: 'groups',
      entityId: 'p-1',
      messages: 'permission.groups',
    } as CardTarget);

    expect(screen.getByText('Finance')).toBeDefined();
    expect(screen.queryByText('Pays invoices')).toBeNull();
    expect(screen.queryByTestId('relation-list-email')).toBeNull();
  });

  it('lists the roles that include a group, each linked to the role page', () => {
    Object.assign(page, { items: [{ id: 'r-1', name: 'Finance lead' }], totalCount: 1 });
    renderCard({
      entity: 'group',
      relation: 'roles',
      entityId: 'g-1',
      messages: 'group.roles',
    } as CardTarget);

    expect(lastCall()).toEqual([
      { entity: 'group', relation: 'roles' },
      'g-1',
      { page: 1, limit: 10, search: '', sort: { field: 'name', order: SortOrder.Asc } },
    ]);
    expect(
      screen
        .getByLabelText('common.openEntity.role Finance lead')
        .closest('a')
        ?.getAttribute('href')
    ).toBe(`${BASE}/roles/r-1`);
    expect(screen.getByPlaceholderText('roles.search.placeholder')).toBeDefined();
  });

  it('asks for the first page of ten and pages through the rest', () => {
    Object.assign(page, { items: users(10), totalCount: 23 });
    renderCard();
    expect(lastCall()?.[2]).toMatchObject({ page: 1, limit: 10 });

    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(lastCall()?.[2]).toMatchObject({ page: 2, limit: 10 });
  });

  it('searches in the API and starts again from the first page', async () => {
    Object.assign(page, { items: users(10), totalCount: 23 });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(lastCall()?.[2]).toMatchObject({ page: 2 });

    fireEvent.change(screen.getByPlaceholderText('users.search.placeholder'), {
      target: { value: 'sam' },
    });
    await waitFor(() => expect(lastCall()?.[2]).toMatchObject({ page: 1, search: 'sam' }));
  });

  it('sorts in the API with the list’s sorter and starts again from the first page', () => {
    Object.assign(page, { items: users(10), totalCount: 23 });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    fireEvent.click(screen.getByRole('button', { name: `sorter name ${SortOrder.Asc}` }));
    expect(lastCall()?.[2]).toMatchObject({
      page: 1,
      sort: { field: 'name', order: SortOrder.Desc },
    });
    expect(screen.getByRole('button', { name: `sorter name ${SortOrder.Desc}` })).toBeDefined();
  });

  it('refreshes the page it shows', () => {
    Object.assign(page, { items: users(1), totalCount: 1 });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'common.actions.refresh' }));
    expect(page.refetch).toHaveBeenCalledTimes(1);
  });

  it('says "Not available", with no toolbar, when the viewer may not list the related entities', () => {
    Object.assign(page, { error: true, totalCount: 0 });
    renderCard();
    expect(screen.getByTestId('relation-list-unavailable').textContent).toBe(
      'common.relationPreview.notAvailable'
    );
    expect(screen.queryByPlaceholderText('users.search.placeholder')).toBeNull();
  });

  it('shows its empty state when nothing is related', () => {
    Object.assign(page, { items: [], totalCount: 0 });
    renderCard();
    expect(screen.getByText('group.members.empty')).toBeDefined();
  });
});
