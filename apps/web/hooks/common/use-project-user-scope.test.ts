import { Tenant } from '@grantjs/schema';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useProjectUserScope } from './use-project-user-scope';

const params: { current: Record<string, string> } = { current: {} };

vi.mock('next/navigation', () => ({ useParams: () => params.current }));

describe('useProjectUserScope', () => {
  beforeEach(() => {
    params.current = {};
  });

  it('returns the organization project scope on a member detail route', () => {
    params.current = { organizationId: 'org-1', projectId: 'project-1', userId: 'user-1' };
    const { result } = renderHook(() => useProjectUserScope());
    expect(result.current).toEqual({ tenant: Tenant.OrganizationProject, id: 'org-1:project-1' });
  });

  it('returns the account project scope on a member detail route', () => {
    params.current = { accountId: 'acc-1', projectId: 'project-1', userId: 'user-1' };
    const { result } = renderHook(() => useProjectUserScope());
    expect(result.current).toEqual({ tenant: Tenant.AccountProject, id: 'acc-1:project-1' });
  });

  it('returns the same project scope on the users list route', () => {
    params.current = { organizationId: 'org-1', projectId: 'project-1' };
    const { result } = renderHook(() => useProjectUserScope());
    expect(result.current).toEqual({ tenant: Tenant.OrganizationProject, id: 'org-1:project-1' });
  });

  it('returns null outside a project', () => {
    params.current = { organizationId: 'org-1' };
    const { result } = renderHook(() => useProjectUserScope());
    expect(result.current).toBeNull();
  });
});
