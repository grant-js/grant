// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LoadedCountChip, RelationCountChip } from './relation-count-chip';

const preview = {
  load: vi.fn(),
  items: undefined as
    | Array<{
        id: string;
        name: string;
        color?: string;
        authenticationMethods?: Array<{ provider: string; providerId: string }>;
        action?: string;
        resource?: { id: string; name: string } | null;
        condition?: unknown;
      }>
    | undefined,
  loading: false,
  error: false,
  called: false,
};

vi.mock('@/hooks/common', () => ({ useRelationPreview: () => preview }));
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
const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `r-${i + 1}`, name: `Role ${i + 1}` }));

const chip = () => screen.getByRole('button', { name: '3 roles' });

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(preview, { items: undefined, loading: false, error: false, called: false });
  preview.load.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('RelationCountChip', () => {
  it('is a plain badge with nothing to preview when the count is zero', () => {
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={0}>
        0 roles
      </RelationCountChip>
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('0 roles')).toBeDefined();
  });

  it('fetches nothing until hovered, then opens after the delay and fetches once', () => {
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={3}>
        3 roles
      </RelationCountChip>
    );
    expect(preview.load).not.toHaveBeenCalled();

    fireEvent.mouseEnter(chip());
    act(() => vi.advanceTimersByTime(299));
    expect(preview.load).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(preview.load).toHaveBeenCalledTimes(1);
    expect(screen.getByText('common.loading')).toBeDefined();
  });

  it('opens at once on keyboard focus, and does not fetch again once called', () => {
    preview.called = true;
    preview.items = items(2);
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={3}>
        3 roles
      </RelationCountChip>
    );
    fireEvent.focus(chip());
    expect(preview.load).not.toHaveBeenCalled();
    expect(screen.getByText('Role 1')).toBeDefined();
  });

  it('links each related item to its detail page', () => {
    preview.called = true;
    preview.items = items(2);
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={3}>
        3 roles
      </RelationCountChip>
    );
    fireEvent.focus(chip());
    expect(screen.getByText('Role 2').closest('a')?.getAttribute('href')).toBe(`${BASE}/roles/r-2`);
  });

  it('links each user of a group or permission to the user page', () => {
    preview.called = true;
    preview.items = [{ id: 'u-7', name: 'Ada' }];
    render(
      <RelationCountChip entity="group" relation="users" entityId="g-1" count={1}>
        1 user
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '1 user' }));
    expect(screen.getByText('Ada').closest('a')?.getAttribute('href')).toBe(`${BASE}/users/u-7`);
  });

  it('lists each user with their email, telling apart two users of the same name', () => {
    preview.called = true;
    preview.items = [
      {
        id: 'u-1',
        name: 'Sam Lee',
        authenticationMethods: [{ provider: 'email', providerId: 'sam.lee@example.test' }],
      },
      {
        id: 'u-2',
        name: 'Sam Lee',
        authenticationMethods: [{ provider: 'email', providerId: 'sam.lee2@example.test' }],
      },
      {
        id: 'u-3',
        name: 'No Email',
        authenticationMethods: [{ provider: 'github', providerId: '42' }],
      },
    ];
    render(
      <RelationCountChip entity="permission" relation="users" entityId="p-1" count={3}>
        3 users
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '3 users' }));

    const emails = screen.getAllByTestId('user-label-email').map((el) => el.textContent);
    expect(emails).toEqual(['sam.lee@example.test', 'sam.lee2@example.test']);
    expect(screen.getAllByText('Sam Lee')[1].closest('a')?.getAttribute('href')).toBe(
      `${BASE}/users/u-2`
    );
    expect(screen.getByText('No Email')).toBeDefined();
  });

  it('lists a group’s permissions by resource and action, sorted, not by their shared name', () => {
    preview.called = true;
    preview.items = [
      {
        id: 'p-1',
        name: 'Brokers',
        action: 'policyGet',
        resource: { id: 'res-p', name: 'Policy' },
      },
      { id: 'p-2', name: 'Brokers', action: 'claimGet', resource: { id: 'res-c', name: 'Claim' } },
      {
        id: 'p-3',
        name: 'Brokers',
        action: 'policyCancel',
        resource: { id: 'res-p', name: 'Policy' },
        condition: { StringEquals: { 'resource.partnerId': 'p-1' } },
      },
    ];
    render(
      <RelationCountChip entity="group" relation="permissions" entityId="g-1" count={3}>
        3 permissions
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '3 permissions' }));
    const rows = screen.getByTestId('relation-items').querySelectorAll('li');
    expect(Array.from(rows, (li) => li.querySelector('[title]')?.getAttribute('title'))).toEqual([
      'Claim · claimGet',
      'Policy · policyCancel',
      'Policy · policyGet',
    ]);
    expect(screen.queryByText('Brokers')).toBeNull();
    expect(screen.getAllByTestId('permission-label-condition')).toHaveLength(1);
    expect(rows[1]?.querySelector('a')?.getAttribute('href')).toBe(`${BASE}/permissions/p-3`);
  });

  it('shows no email next to roles, groups or permissions', () => {
    preview.called = true;
    preview.items = [{ id: 'r-1', name: 'Editor' }];
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={1}>
        1 role
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '1 role' }));
    expect(screen.queryByTestId('user-label-email')).toBeNull();
  });

  it('shows tags as chips, without links', () => {
    preview.called = true;
    preview.items = [{ id: 't-1', name: 'Finance', color: 'blue' }];
    render(
      <RelationCountChip entity="user" relation="tags" entityId="u-1" count={1}>
        1 tag
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '1 tag' }));
    expect(screen.getByText('Finance').closest('a')).toBeNull();
  });

  it('lists ten and links "View all" to the entity’s card for the relation when there are more', () => {
    preview.called = true;
    preview.items = items(12);
    render(
      <RelationCountChip entity="role" relation="groups" entityId="role-9" count={12}>
        12 groups
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '12 groups' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    const viewAll = screen.getByText('common.relationPreview.viewAll 12');
    expect(viewAll.closest('a')?.getAttribute('href')).toBe(`${BASE}/roles/role-9#groups`);
  });

  it('lands "View all" of a group’s users on its Members card', () => {
    preview.called = true;
    preview.items = Array.from({ length: 11 }, (_, i) => ({ id: `u-${i}`, name: `User ${i}` }));
    render(
      <RelationCountChip entity="group" relation="users" entityId="g-1" count={11}>
        11 users
      </RelationCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '11 users' }));
    const viewAll = screen.getByText('common.relationPreview.viewAll 11');
    expect(viewAll.closest('a')?.getAttribute('href')).toBe(`${BASE}/groups/g-1#users`);
  });

  it('says "Not available" when the fetch fails', () => {
    preview.called = true;
    preview.error = true;
    render(
      <RelationCountChip entity="user" relation="roles" entityId="u-1" count={3}>
        3 roles
      </RelationCountChip>
    );
    fireEvent.focus(chip());
    expect(screen.getByText('common.relationPreview.notAvailable')).toBeDefined();
  });
});

describe('LoadedCountChip', () => {
  const tags = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `t-${i + 1}`, name: `Tag ${i + 1}` }));

  it('lists the tags the list already loaded, at once and without fetching', () => {
    render(
      <LoadedCountChip items={tags(2)} count={2}>
        2 tags
      </LoadedCountChip>
    );
    fireEvent.mouseEnter(screen.getByRole('button', { name: '2 tags' }));
    act(() => vi.advanceTimersByTime(300));
    expect(preview.load).not.toHaveBeenCalled();
    expect(screen.getByText('Tag 2').closest('a')).toBeNull();
    expect(screen.queryByTestId('relation-loading')).toBeNull();
  });

  it('lists every tag, with no "View all" to fetch the rest from', () => {
    render(
      <LoadedCountChip items={tags(12)} count={12}>
        12 tags
      </LoadedCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: '12 tags' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(12);
    expect(screen.queryByText(/viewAll/)).toBeNull();
  });

  it('is a plain badge when there are no tags', () => {
    render(
      <LoadedCountChip items={[]} count={0}>
        0 tags
      </LoadedCountChip>
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('LoadedCountChip with linked items', () => {
  it('lists an API key’s permissions by resource and action when told they are permissions', () => {
    render(
      <LoadedCountChip
        items={[
          {
            id: 'p-2',
            name: 'Key scope',
            action: 'read',
            resource: { id: 'r-2', name: 'Reports' },
          },
          {
            id: 'p-1',
            name: 'Key scope',
            action: 'read',
            resource: { id: 'r-1', name: 'Invoices' },
          },
        ]}
        count={2}
        linkTo="permissions"
        kind="permission"
      >
        Permissions (2)
      </LoadedCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: 'Permissions (2)' }));
    const titles = Array.from(
      screen.getByTestId('relation-items').querySelectorAll('li [title]'),
      (el) => el.getAttribute('title')
    );
    expect(titles).toEqual(['Invoices · read', 'Reports · read']);
    expect(screen.queryByText('Key scope')).toBeNull();
  });

  it('links each item to its detail page (an API key’s permissions)', () => {
    render(
      <LoadedCountChip
        items={[{ id: 'p-1', name: 'Read invoices' }]}
        count={1}
        linkTo="permissions"
      >
        Permissions (1)
      </LoadedCountChip>
    );
    fireEvent.focus(screen.getByRole('button', { name: 'Permissions (1)' }));
    expect(screen.getByText('Read invoices').closest('a')?.getAttribute('href')).toBe(
      `${BASE}/permissions/p-1`
    );
    expect(preview.load).not.toHaveBeenCalled();
  });
});
