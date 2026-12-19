import { describe, expect, it, vi } from 'vitest';

import {
  buildProjectUserSearchDocument,
  syncProjectUserSearchDocument,
  syncUserProjectSearchDocuments,
} from '@/lib/sync-project-user-search-document.lib';

const userId = '30000000-0000-4000-8000-0000000000bb';
const projectA = '20000000-0000-4000-8000-00000000000a';
const projectB = '20000000-0000-4000-8000-00000000000b';

function setup(rows: Array<Record<string, unknown>>) {
  const updateProjectUserSearchDocument = vi.fn().mockResolvedValue({});
  const getProjectUsers = vi.fn(async (params: { projectId?: string; userId?: string }) =>
    rows.filter((r) => !params.projectId || r.projectId === params.projectId)
  );
  const projectUsers = { getProjectUsers, updateProjectUserSearchDocument } as never;
  const users = {
    getUsers: vi.fn().mockResolvedValue({ users: [{ id: userId, name: 'Ada Example' }] }),
  } as never;
  const authMethods = {
    getUserAuthenticationMethods: vi
      .fn()
      .mockResolvedValue([{ provider: 'email', providerId: 'Ada@Example.Test' }]),
  } as never;
  return { projectUsers, users, authMethods, updateProjectUserSearchDocument };
}

describe('syncProjectUserSearchDocument', () => {
  it('builds the text from the name and the lowercased address without writing', async () => {
    const s = setup([{ projectId: projectA, userId, metadata: {}, searchDocument: '' }]);
    const built = await buildProjectUserSearchDocument(
      s.projectUsers,
      s.users,
      { projectId: projectA, userId },
      undefined,
      s.authMethods
    );
    expect(built?.searchDocument).toContain('ada@example.test');
    expect(built?.searchDocument.toLowerCase()).toContain('ada example');
    expect(s.updateProjectUserSearchDocument).not.toHaveBeenCalled();
  });

  it('returns null when the transaction sees no membership row', async () => {
    const s = setup([]);
    expect(
      await buildProjectUserSearchDocument(s.projectUsers, s.users, { projectId: projectA, userId })
    ).toBeNull();
  });

  it('writes a stale row, then leaves an up-to-date row alone', async () => {
    const stale = setup([{ projectId: projectA, userId, metadata: {}, searchDocument: 'old' }]);
    await syncProjectUserSearchDocument(
      stale.projectUsers,
      stale.users,
      { projectId: projectA, userId },
      undefined,
      stale.authMethods
    );
    expect(stale.updateProjectUserSearchDocument).toHaveBeenCalledTimes(1);
    const written = stale.updateProjectUserSearchDocument.mock.calls[0][0].searchDocument;

    const fresh = setup([{ projectId: projectA, userId, metadata: {}, searchDocument: written }]);
    await syncProjectUserSearchDocument(
      fresh.projectUsers,
      fresh.users,
      { projectId: projectA, userId },
      undefined,
      fresh.authMethods
    );
    expect(fresh.updateProjectUserSearchDocument).not.toHaveBeenCalled();
  });

  it('writes when the row does not carry the column', async () => {
    const s = setup([{ projectId: projectA, userId, metadata: {} }]);
    await syncProjectUserSearchDocument(s.projectUsers, s.users, { projectId: projectA, userId });
    expect(s.updateProjectUserSearchDocument).toHaveBeenCalledTimes(1);
  });
});

describe('syncUserProjectSearchDocuments', () => {
  it('rebuilds every membership the transaction returns, and only those', async () => {
    const s = setup([
      { projectId: projectA, userId, metadata: {}, searchDocument: '' },
      { projectId: projectB, userId, metadata: {}, searchDocument: '' },
    ]);
    await syncUserProjectSearchDocuments(
      s.projectUsers,
      s.users,
      { userId },
      undefined,
      s.authMethods
    );
    expect(s.updateProjectUserSearchDocument.mock.calls.map((c) => c[0].projectId)).toEqual([
      projectA,
      projectB,
    ]);
  });

  it('rebuilds the one visible row under a project-scoped transaction', async () => {
    const s = setup([{ projectId: projectA, userId, metadata: {}, searchDocument: '' }]);
    await syncUserProjectSearchDocuments(
      s.projectUsers,
      s.users,
      { userId },
      undefined,
      s.authMethods
    );
    expect(s.updateProjectUserSearchDocument).toHaveBeenCalledTimes(1);
  });
});
