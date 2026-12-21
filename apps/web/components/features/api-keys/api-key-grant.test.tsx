// @vitest-environment jsdom
import type { ApiKey } from '@grantjs/schema';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';

import { ApiKeyGrant, ApiKeyPermissions, ApiKeyRole } from './api-key-grant';

const messages = { en, de } as const;
let locale: keyof typeof messages = 'en';

function lookup(key: string): string | undefined {
  const value = key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages[locale]
    );
  return typeof value === 'string' ? value : undefined;
}

// The real web messages: a catalogue resource's i18n key must resolve in both locales.
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => {
    const full = (key: string) => (namespace ? `${namespace}.${key}` : key);
    return Object.assign(
      (key: string, values?: Record<string, unknown>) =>
        `${lookup(full(key)) ?? full(key)}${values ? ` ${Object.values(values).join(' ')}` : ''}`,
      { has: (key: string) => lookup(full(key)) !== undefined }
    );
  },
}));
vi.mock('@/lib/constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/constants')>()),
  getDocsUrl: () => 'https://docs.example.com/docs',
}));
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

type KeyPermission = NonNullable<ApiKey['permissions']>[number];

function permission(
  id: string,
  action: string,
  resource: { slug: string; name: string }
): KeyPermission {
  return {
    id,
    name: `permissions.names.${resource.slug}.${action}`,
    action,
    description: null,
    resource: { id: `r-${id}`, ...resource },
  } as unknown as KeyPermission;
}

// A key with two Grant scopes (from the standard roles) and one project scope.
const apiKey = {
  role: null,
  permissions: [
    permission('p-user', 'Query', { slug: 'User', name: 'resources.names.user' }),
    permission('p-export', 'ExportCredentials', {
      slug: 'ProjectUser',
      name: 'resources.names.projectUser',
    }),
    permission('p-invoice', 'read', { slug: 'invoice', name: 'Invoice' }),
  ],
} as unknown as Pick<ApiKey, 'role' | 'permissions'>;

function openPreview() {
  render(<ApiKeyGrant apiKey={apiKey} />);
  fireEvent.focus(screen.getByRole('button'));
  return within(screen.getByTestId('relation-items'));
}

beforeEach(() => {
  locale = 'en';
});

describe('ApiKeyGrant permissions preview', () => {
  it('names Grant scopes by their translated resource, never by an i18n key', () => {
    const items = openPreview();
    expect(items.getByTitle('User · Query')).toBeDefined();
    expect(items.getByTitle('Project User · ExportCredentials')).toBeDefined();
    expect(items.getByTitle('Invoice · read')).toBeDefined();
    expect(items.queryByText(/resources\.names/)).toBeNull();
  });

  it('names them in German too', () => {
    locale = 'de';
    const items = openPreview();
    expect(items.getByTitle('Benutzer · Query')).toBeDefined();
    expect(items.getByTitle('Projektbenutzer · ExportCredentials')).toBeDefined();
  });

  it('links a Grant scope to its resource in the docs, in a new tab', () => {
    const items = openPreview();
    const link = items.getByTitle('User · Query').closest('a');
    expect(link?.getAttribute('href')).toBe(
      'https://docs.example.com/docs/core-concepts/api-keys.html#grant-scope-user'
    );
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(
      items.getByTitle('Project User · ExportCredentials').closest('a')?.getAttribute('href')
    ).toBe('https://docs.example.com/docs/core-concepts/api-keys.html#grant-scope-project-user');
  });

  it('links a project scope to its permission page in the app', () => {
    const link = openPreview().getByTitle('Invoice · read').closest('a');
    expect(link?.getAttribute('href')).toBe(
      '/dashboard/organizations/org-1/projects/project-1/permissions/p-invoice'
    );
    expect(link?.getAttribute('target')).toBeNull();
  });
});

describe('ApiKeyRole', () => {
  it('names the role', () => {
    render(<ApiKeyRole apiKey={{ role: { name: 'Operator' } } as never} />);
    expect(screen.getByText('Operator')).toBeDefined();
  });

  it('says None when no role is attached', () => {
    render(<ApiKeyRole apiKey={apiKey} />);
    expect(screen.getByText('None')).toBeDefined();
  });

  it('says None in German too', () => {
    locale = 'de';
    render(<ApiKeyRole apiKey={apiKey} />);
    expect(screen.getByText('Keine')).toBeDefined();
  });
});

describe('ApiKeyPermissions', () => {
  it('shows the count chip, which lists the permissions on focus', () => {
    render(<ApiKeyPermissions apiKey={apiKey} />);
    const chip = screen.getByRole('button');
    expect(chip.textContent).toContain('Permissions ({count}) 3');
    fireEvent.focus(chip);
    expect(within(screen.getByTestId('relation-items')).getAllByRole('listitem')).toHaveLength(3);
  });

  it('says None for a key with a role and no permissions of its own', () => {
    render(<ApiKeyPermissions apiKey={{ permissions: null } as never} />);
    expect(screen.getByText('None')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says None for an empty list', () => {
    render(<ApiKeyPermissions apiKey={{ permissions: [] } as never} />);
    expect(screen.getByText('None')).toBeDefined();
  });
});

describe('ApiKeyGrant (detail page)', () => {
  it('keeps showing the role of a key that has one, and the chip for one that has permissions', () => {
    const { unmount } = render(<ApiKeyGrant apiKey={{ role: { name: 'Operator' } } as never} />);
    expect(screen.getByText('Operator')).toBeDefined();
    unmount();
    render(<ApiKeyGrant apiKey={apiKey} />);
    expect(screen.getByRole('button').textContent).toContain('Permissions ({count}) 3');
  });
});
