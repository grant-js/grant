// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@/components/ui/tooltip';

import { GroupCreatePermissions } from './group-create-permissions';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    `${namespace ? `${namespace}.` : ''}${key}`,
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ organizationId: 'org-1', projectId: 'project-1' }),
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/dashboard',
}));
vi.mock('@/hooks/common', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/common')>()),
  useScopeFromParams: () => ({ tenant: 'organizationProject', id: 'org-1:project-1' }),
}));
vi.mock('@/hooks/permissions', () => ({
  usePermissions: () => ({
    permissions: [
      {
        id: 'p-1',
        name: 'Brokers',
        action: 'policyget',
        resource: { id: 'r-1', name: 'Policy', slug: 'policy' },
        condition: { StringEquals: { 'resource.partnerId': 'partner-a' } },
        tags: [],
      },
      {
        id: 'p-2',
        name: 'Export legacy data',
        action: 'export',
        resource: null,
        condition: null,
        tags: [],
      },
    ],
    loading: false,
    error: undefined,
    totalCount: 2,
  }),
}));

function WithForm({ children }: { children: ReactNode }) {
  const form = useForm({ defaultValues: { permissionIds: [] as string[] } });
  return (
    <TooltipProvider>
      <FormProvider {...form}>{children}</FormProvider>
    </TooltipProvider>
  );
}

beforeEach(() => {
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

describe('GroupCreatePermissions', () => {
  it('shows the resource, action and condition of each permission by default', () => {
    render(
      <WithForm>
        <GroupCreatePermissions />
      </WithForm>
    );
    for (const header of ['table.resource', 'table.action', 'table.condition']) {
      expect(screen.getByText(`group.permissions.${header}`)).toBeDefined();
    }
    expect(screen.queryByText('group.permissions.table.tags')).toBeNull();

    expect(screen.getByText('Policy')).toBeDefined();
    expect(screen.getByText('policyget')).toBeDefined();
    expect(screen.getByRole('button', { name: 'permissions.conditionChip.has' })).toBeDefined();
    expect(screen.getByTitle('permissions.conditionChip.none')).toBeDefined();
  });
});
