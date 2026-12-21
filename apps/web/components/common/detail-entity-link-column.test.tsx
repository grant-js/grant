// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';

import { DetailEntityLink } from './detail-entity-link-column';

let mockParams: Record<string, string | undefined> = {};

vi.mock('next/navigation', () => ({
  useParams: () => mockParams,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href, ...rest }: { children: ReactNode; href: string }) =>
    createElement('a', { href, ...rest }, children),
}));

function renderLink() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <DetailEntityLink entity="resource" entityId="resource-1" name="Invoice" />
    </NextIntlClientProvider>
  );
}

describe('DetailEntityLink', () => {
  beforeEach(() => {
    mockParams = {};
  });

  it('links to the entity page in an organization project, labelled with its type and name', () => {
    mockParams = { organizationId: 'org-1', projectId: 'project-1' };
    renderLink();

    expect(screen.getByRole('link', { name: 'Open resource Invoice' })).toHaveAttribute(
      'href',
      '/dashboard/organizations/org-1/projects/project-1/resources/resource-1'
    );
  });

  it('links to the personal-account project route', () => {
    mockParams = { accountId: 'account-1', projectId: 'project-1' };
    renderLink();

    expect(screen.getByRole('link', { name: 'Open resource Invoice' })).toHaveAttribute(
      'href',
      '/dashboard/accounts/account-1/projects/project-1/resources/resource-1'
    );
  });

  it('renders nothing where the route has no scope', () => {
    renderLink();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('has the same labels in English and German', () => {
    expect(Object.keys(de.common.openEntity).sort()).toEqual(
      Object.keys(en.common.openEntity).sort()
    );
  });
});
