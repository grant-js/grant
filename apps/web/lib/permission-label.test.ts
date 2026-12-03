import { describe, expect, it } from 'vitest';

import {
  comparePermissionLabels,
  hasPermissionCondition,
  permissionLabelParts,
  permissionLabelText,
  withTranslatedResource,
} from './permission-label';

const policy = { name: 'Brokers', action: 'policyGet', resource: { name: 'Policy' } };

describe('permissionLabelParts', () => {
  it('shows the resource and the action, never the name, for a permission on a resource', () => {
    expect(permissionLabelParts(policy)).toEqual({ primary: 'Policy', secondary: 'policyGet' });
    expect(permissionLabelText(policy)).toBe('Policy · policyGet');
  });

  it('shows the name with the action when the permission has no resource', () => {
    const p = { name: 'Read reports', action: 'read', resource: null };
    expect(permissionLabelParts(p)).toEqual({ primary: 'Read reports', secondary: 'read' });
  });

  it('shows the name alone when there is no resource and no distinct action', () => {
    expect(permissionLabelText({ name: 'export', action: 'export', resource: null })).toBe(
      'export'
    );
    expect(permissionLabelText({ name: 'Legacy', action: null })).toBe('Legacy');
  });

  it('falls back to the name when the resource has a blank name', () => {
    expect(permissionLabelText({ name: 'Brokers', action: 'read', resource: { name: ' ' } })).toBe(
      'Brokers · read'
    );
  });
});

describe('hasPermissionCondition', () => {
  it('is false for null, undefined and an empty object, true otherwise', () => {
    expect(hasPermissionCondition(null)).toBe(false);
    expect(hasPermissionCondition(undefined)).toBe(false);
    expect(hasPermissionCondition({})).toBe(false);
    expect(hasPermissionCondition({ StringEquals: { 'resource.partnerId': 'p-1' } })).toBe(true);
  });
});

describe('comparePermissionLabels', () => {
  it('orders by resource, then action, then name, and puts permissions without a resource last', () => {
    const items = [
      { name: 'z', action: 'read', resource: null },
      { name: 'b', action: 'policyGet', resource: { name: 'Policy' } },
      { name: 'a', action: 'claimGet', resource: { name: 'Claim' } },
      { name: 'a', action: 'policyGet', resource: { name: 'Policy' } },
      { name: 'c', action: 'policyCancel', resource: { name: 'Policy' } },
      { name: 'a', action: 'write', resource: null },
    ];
    expect([...items].sort(comparePermissionLabels).map(permissionLabelText)).toEqual([
      'Claim · claimGet',
      'Policy · policyCancel',
      'Policy · policyGet',
      'Policy · policyGet',
      'a · write',
      'z · read',
    ]);
    const policyGet = [...items]
      .sort(comparePermissionLabels)
      .filter((p) => p.action === 'policyGet');
    expect(policyGet.map((p) => p.name)).toEqual(['a', 'b']);
  });
});

describe('withTranslatedResource', () => {
  const catalogue: Record<string, string> = {
    'resources.names.user': 'User',
    'resources.names.organizationMember': 'Organization Member',
  };
  const translateName = (name: string) => catalogue[name] ?? name;

  it('names a catalogue resource by its translation instead of its i18n key', () => {
    const query = {
      name: 'permissions.names.User.Query',
      action: 'Query',
      resource: { name: 'resources.names.user' },
    };
    expect(permissionLabelText(withTranslatedResource(query, translateName))).toBe('User · Query');
  });

  it('keeps a custom resource name, and the same object, when there is nothing to translate', () => {
    expect(withTranslatedResource(policy, translateName)).toBe(policy);
    const bare = { name: 'Legacy', action: null, resource: null };
    expect(withTranslatedResource(bare, translateName)).toBe(bare);
  });

  it('sorts catalogue and custom resources together by what the labels read', () => {
    const items = [
      { name: 'a', action: 'Query', resource: { name: 'resources.names.user' } },
      { name: 'b', action: 'policyGet', resource: { name: 'Policy' } },
      { name: 'c', action: 'Query', resource: { name: 'resources.names.organizationMember' } },
    ].map((p) => withTranslatedResource(p, translateName));
    expect([...items].sort(comparePermissionLabels).map(permissionLabelText)).toEqual([
      'Organization Member · Query',
      'Policy · policyGet',
      'User · Query',
    ]);
  });
});
