// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PermissionLabel } from './permission-label';

const catalogue: Record<string, string> = {
  'resources.names.organizationMember': 'Organization Member',
  'resources.names.projectSyncJob': 'Import/Export Job',
};

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) =>
    Object.assign((key: string) => catalogue[key] ?? `${namespace ? `${namespace}.` : ''}${key}`, {
      has: (key: string) => key in catalogue,
    }),
}));

describe('PermissionLabel', () => {
  it('shows the resource and the action, not the permission name', () => {
    render(
      <PermissionLabel
        permission={{ name: 'Brokers', action: 'policyGet', resource: { name: 'Policy' } }}
      />
    );
    expect(screen.getByText('Policy')).toBeDefined();
    expect(screen.getByTestId('permission-label-action').textContent).toBe('policyGet');
    expect(screen.queryByText('Brokers')).toBeNull();
    expect(screen.getByTitle('Policy · policyGet')).toBeDefined();
  });

  it('shows the name and the action for a permission without a resource', () => {
    render(
      <PermissionLabel permission={{ name: 'Read reports', action: 'read', resource: null }} />
    );
    expect(screen.getByText('Read reports')).toBeDefined();
    expect(screen.getByTestId('permission-label-action').textContent).toBe('read');
  });

  it('marks a permission that has a condition, and only then', () => {
    const { rerender } = render(
      <PermissionLabel
        permission={{
          name: 'Brokers',
          action: 'policyGet',
          resource: { name: 'Policy' },
          condition: { StringEquals: { 'resource.partnerId': '{{session.partnerId}}' } },
        }}
      />
    );
    expect(screen.getByRole('img', { name: 'permissions.conditionChip.has' })).toBeDefined();

    rerender(
      <PermissionLabel
        permission={{
          name: 'Brokers',
          action: 'policyGet',
          resource: { name: 'Policy' },
          condition: {},
        }}
      />
    );
    expect(screen.queryByTestId('permission-label-condition')).toBeNull();
  });

  it('translates a catalogue resource named by its i18n key, whatever its casing', () => {
    render(
      <PermissionLabel
        permission={{
          name: 'permissions.names.OrganizationMember.Query',
          action: 'Query',
          resource: { name: 'resources.names.organizationMember' },
        }}
      />
    );
    expect(screen.getByText('Organization Member')).toBeDefined();
    expect(screen.getByTitle('Organization Member · Query')).toBeDefined();
    expect(screen.queryByText(/resources\.names/)).toBeNull();

    render(
      <PermissionLabel
        permission={{
          name: 'x',
          action: 'Update',
          resource: { name: 'resources.names.ProjectSyncJob' },
        }}
      />
    );
    expect(screen.getByTitle('Import/Export Job · Update')).toBeDefined();
  });
});
