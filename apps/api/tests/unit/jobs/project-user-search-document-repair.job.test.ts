import { describe, expect, it, vi } from 'vitest';

import ProjectUserSearchDocumentRepairJob from '@/jobs/project-user-search-document-repair.job';
import { repairProjectUserSearchDocument } from '@/lib/sync-project-user-search-document.lib';

vi.mock('@/lib/transaction-manager.lib', () => ({
  DrizzleTransactionalConnection: class {
    async withTransaction<T>(operation: (transaction: unknown) => Promise<T>): Promise<T> {
      return operation({});
    }
  },
}));

vi.mock('@/constants/project-user-search-document-repair.constants', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  // Two rows per page, so the paging is exercised with a handful of rows.
  PROJECT_USER_SEARCH_DOCUMENT_REPAIR_PAGE_SIZE: 2,
}));

const projectA = '20000000-0000-4000-8000-00000000000a';
const projectB = '20000000-0000-4000-8000-00000000000b';
const userAda = '30000000-0000-4000-8000-0000000000a1';
const userBob = '30000000-0000-4000-8000-0000000000b2';
const userCy = '30000000-0000-4000-8000-0000000000c3';

const ADA_ADDRESS = 'ada@example.test';

type Row = {
  id: string;
  projectId: string;
  userId: string;
  metadata: object;
  searchDocument: string;
};

/** In-memory repositories: the real build and persist helper runs over them. */
function setup(rows: Row[]) {
  const updates: Array<{ projectId: string; userId: string }> = [];
  const names: Record<string, string> = {
    [userAda]: 'Ada Example',
    [userBob]: 'Bob Example',
    [userCy]: 'Cy Example',
  };
  const addresses: Record<string, string[]> = {
    [userAda]: [ADA_ADDRESS],
    [userBob]: [],
    [userCy]: [],
  };

  const projectUserRepo = {
    getProjectUsers: vi.fn(async (p: { projectId?: string; userId?: string }) =>
      rows.filter(
        (r) => (!p.projectId || r.projectId === p.projectId) && (!p.userId || r.userId === p.userId)
      )
    ),
    updateProjectUserSearchDocument: vi.fn(
      async (p: {
        projectId: string;
        userId: string;
        searchDocument: string;
        expectedCurrent?: string;
      }) => {
        const row = rows.find((r) => r.projectId === p.projectId && r.userId === p.userId)!;
        if (p.expectedCurrent !== undefined && row.searchDocument !== p.expectedCurrent) {
          return null;
        }
        row.searchDocument = p.searchDocument;
        updates.push({ projectId: p.projectId, userId: p.userId });
        return row;
      }
    ),
  };
  const userRepo = {
    getUsers: vi.fn(async (p: { ids: string[] }) => ({
      users: [{ id: p.ids[0], name: names[p.ids[0]] }],
    })),
  };
  const authRepo = {
    getUserAuthenticationMethods: vi.fn(async (p: { userId: string }) =>
      addresses[p.userId].map((providerId) => ({ provider: 'email', providerId }))
    ),
  };

  const projectUsers = {
    listProjectUserKeys: vi.fn(
      async (p: { afterId?: string; limit: number; projectId?: string; userId?: string }) =>
        rows
          .filter(
            (r) =>
              (!p.afterId || r.id > p.afterId) &&
              (!p.projectId || r.projectId === p.projectId) &&
              (!p.userId || r.userId === p.userId)
          )
          .sort((a, b) => a.id.localeCompare(b.id))
          .slice(0, p.limit)
          .map(({ id, projectId, userId }) => ({ id, projectId, userId }))
    ),
    repairProjectUserSearchDocument: (
      p: { projectId: string; userId: string; dryRun: boolean },
      tx?: unknown
    ) =>
      repairProjectUserSearchDocument(
        projectUserRepo as never,
        userRepo as never,
        p,
        tx as never,
        authRepo as never
      ),
  };

  const logger = {
    trace: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
    child: vi.fn(),
  };
  const job = new ProjectUserSearchDocumentRepairJob({
    db: {},
    services: { projectUsers },
  } as never);
  job.setLogger(logger);
  return { job, rows, updates, logger, projectUsers, projectUserRepo };
}

const context = (payload?: unknown) => ({
  jobId: 'run-1',
  scheduledAt: new Date(),
  startedAt: new Date(),
  payload,
});

/** The text a current row holds, built through the same helper. */
async function currentText(userId: string): Promise<string> {
  const s = setup([
    { id: 'r', projectId: projectA, userId, metadata: {}, searchDocument: 'stale' },
  ]);
  await s.job.execute(context({}));
  return s.rows[0].searchDocument;
}

describe('ProjectUserSearchDocumentRepairJob', () => {
  it('rebuilds a row whose address was set after creation (stale text)', async () => {
    const s = setup([
      {
        id: '1',
        projectId: projectA,
        userId: userAda,
        metadata: {},
        searchDocument: 'ada example',
      },
    ]);
    const result = await s.job.execute(context({}));
    expect(result).toMatchObject({ success: true, data: { scanned: 1, changed: 1, failed: 0 } });
    expect(s.rows[0].searchDocument).toContain(ADA_ADDRESS);
  });

  it('rebuilds a linked row that still carries the shell text', async () => {
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: 'shellzork' },
    ]);
    await s.job.execute(context({}));
    expect(s.rows[0].searchDocument).not.toContain('shellzork');
    expect(s.rows[0].searchDocument.toLowerCase()).toContain('ada example');
  });

  it('rebuilds an empty row (as before the column existed)', async () => {
    const s = setup([
      { id: '1', projectId: projectB, userId: userBob, metadata: {}, searchDocument: '' },
    ]);
    const result = await s.job.execute(context({}));
    expect(result.data).toMatchObject({ changed: 1 });
    expect(s.rows[0].searchDocument.toLowerCase()).toContain('bob example');
  });

  it('leaves an up-to-date row unchanged, and a second run changes nothing', async () => {
    const ada = await currentText(userAda);
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: ada },
      { id: '2', projectId: projectA, userId: userBob, metadata: {}, searchDocument: '' },
    ]);
    const first = await s.job.execute(context({}));
    expect(first.data).toMatchObject({ scanned: 2, changed: 1 });
    expect(s.updates).toEqual([{ projectId: projectA, userId: userBob }]);

    s.updates.length = 0;
    const second = await s.job.execute(context({}));
    expect(second.data).toMatchObject({ scanned: 2, changed: 0, failed: 0 });
    expect(s.updates).toEqual([]);
  });

  it('dry run counts what would change and writes nothing', async () => {
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: '' },
      { id: '2', projectId: projectB, userId: userBob, metadata: {}, searchDocument: '' },
    ]);
    const result = await s.job.execute(context({ dryRun: true }));
    expect(result.data).toEqual({
      dryRun: true,
      scanned: 2,
      changed: 2,
      conflicts: 0,
      failed: 0,
    });
    expect(s.updates).toEqual([]);
    expect(s.rows.map((r) => r.searchDocument)).toEqual(['', '']);
  });

  it('leaves a row another writer changed after the read, and counts it as a conflict', async () => {
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: 'old' },
      { id: '2', projectId: projectA, userId: userBob, metadata: {}, searchDocument: '' },
    ]);
    const write = s.projectUserRepo.updateProjectUserSearchDocument.getMockImplementation()!;
    // Ada's row is rewritten by someone else on every attempt, between this run's read and write.
    s.projectUserRepo.updateProjectUserSearchDocument.mockImplementation(async (p) => {
      if (p.userId === userAda) {
        s.rows[0].searchDocument = `newer ${Math.random()}`;
      }
      return write(p);
    });
    const result = await s.job.execute(context({}));
    expect(result).toMatchObject({
      success: true,
      data: { scanned: 2, changed: 1, conflicts: 1, failed: 0 },
    });
    expect(s.rows[0].searchDocument).toContain('newer');
    expect(s.rows[1].searchDocument.toLowerCase()).toContain('bob example');
  });

  it('pages through the rows and narrows by project or by user', async () => {
    const rows: Row[] = [
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: '' },
      { id: '2', projectId: projectB, userId: userAda, metadata: {}, searchDocument: '' },
      { id: '3', projectId: projectA, userId: userBob, metadata: {}, searchDocument: '' },
      { id: '4', projectId: projectB, userId: userCy, metadata: {}, searchDocument: '' },
      { id: '5', projectId: projectA, userId: userCy, metadata: {}, searchDocument: '' },
    ];
    const all = setup(structuredClone(rows));
    expect((await all.job.execute(context({}))).data).toMatchObject({ scanned: 5, changed: 5 });
    // Page size 2: three reads, the last one short.
    expect(all.projectUsers.listProjectUserKeys).toHaveBeenCalledTimes(3);

    const byUser = setup(structuredClone(rows));
    expect((await byUser.job.execute(context({ userId: userAda }))).data).toMatchObject({
      scanned: 2,
    });
    const byProject = setup(structuredClone(rows));
    expect((await byProject.job.execute(context({ projectId: projectB }))).data).toMatchObject({
      scanned: 2,
    });
  });

  it('counts a failing row and carries on with the rest', async () => {
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: '' },
      { id: '2', projectId: projectA, userId: userBob, metadata: {}, searchDocument: '' },
    ]);
    const original = s.projectUsers.repairProjectUserSearchDocument;
    s.projectUsers.repairProjectUserSearchDocument = vi.fn(async (p, tx) => {
      if (p.userId === userAda) {
        throw new Error(`insert failed for ${ADA_ADDRESS}`);
      }
      return original(p, tx);
    });
    const result = await s.job.execute(context({}));
    expect(result).toMatchObject({ success: false, data: { scanned: 2, changed: 1, failed: 1 } });
  });

  it('puts no address, name or search text in the result or the logs', async () => {
    const s = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: '' },
    ]);
    s.projectUsers.repairProjectUserSearchDocument = vi.fn(async () => {
      throw new Error(`insert failed for ${ADA_ADDRESS}`);
    });
    const failed = await s.job.execute(context({}));
    const ok = setup([
      { id: '1', projectId: projectA, userId: userAda, metadata: {}, searchDocument: '' },
    ]);
    const okResult = await ok.job.execute(context({}));

    const everything = JSON.stringify([
      failed,
      okResult,
      Object.values(s.logger).map((f) => (f as ReturnType<typeof vi.fn>).mock.calls),
      Object.values(ok.logger).map((f) => (f as ReturnType<typeof vi.fn>).mock.calls),
    ]);
    expect(everything).not.toContain('example');
    expect(everything).not.toContain('Ada');
  });

  it('refuses a payload with unknown keys or a non-uuid id', async () => {
    const s = setup([]);
    await expect(s.job.execute(context({ userId: 'not-a-uuid' }))).rejects.toThrow();
    await expect(s.job.execute(context({ email: ADA_ADDRESS }))).rejects.toThrow();
  });

  it('is enqueue-only, so no recurring rule is provisioned for it', () => {
    const { job } = setup([]);
    expect(job.config).toMatchObject({ schedule: '', enqueueOnly: true });
  });
});
