// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PermissionLabel } from './permission-label';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    `${namespace ? `${namespace}.` : ''}${key}`,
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
});
