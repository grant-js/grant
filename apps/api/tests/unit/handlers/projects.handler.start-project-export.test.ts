/**
 * Unit tests for ProjectHandler.startProjectExport: default job name,
 * idempotency, merge strategy, and worker dispatch.
 */
import {
  CdmModeStrategy,
  CdmOnConflict,
  ProjectSyncJobOperation,
  ProjectSyncJobStatus,
  Tenant,
} from '@grantjs/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProjectHandler } from '@/handlers/projects.handler';
import { ValidationError } from '@/lib/errors';

const projectId = '00000000-0000-4000-8000-000000000011';
const accountId = '00000000-0000-4000-8000-000000000020';
const userId = '30000000-0000-4000-8000-000000000099';
const projectDisplayName = 'My Project';

function buildExportJob(jobName: string | null) {
  return {
    id: '40000000-0000-4000-8000-000000000088',
    projectId,
    status: ProjectSyncJobStatus.Pending,
    cdmVersion: 1,
    jobName,
    operation: ProjectSyncJobOperation.Export,
    modeStrategy: 'merge',
    result: null,
    warnings: [],
    errorMessage: null,
    enqueuedAt: new Date(),
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    hasSnapshot: false,
    snapshotTakenAt: null,
    snapshotSizeBytes: null,
  };
}

function createHandler(opts: {
  jobsAdapter?: { enqueue: ReturnType<typeof vi.fn> } | null;
  syncJobs: {
    create: ReturnType<typeof vi.fn>;
    findActiveByJobKey: ReturnType<typeof vi.fn>;
    getPayload?: ReturnType<typeof vi.fn>;
  };
  projects?: { getProjects: ReturnType<typeof vi.fn> };
  scheduleAfterCommit?: (fn: () => void | Promise<void>) => void;
}) {
  return new ProjectHandler(
    {} as never,
    {} as never,
    (opts.projects ?? { getProjects: vi.fn() }) as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    opts.syncJobs as never,
    opts.jobsAdapter as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    opts.scheduleAfterCommit
  );
}

describe('ProjectHandler.startProjectExport', () => {
  let create: ReturnType<typeof vi.fn>;
  let findActiveByJobKey: ReturnType<typeof vi.fn>;
  let enqueue: ReturnType<typeof vi.fn>;
  let getProjects: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    create = vi.fn();
    findActiveByJobKey = vi.fn();
    enqueue = vi.fn().mockResolvedValue(undefined);
    getProjects = vi.fn().mockResolvedValue({
      projects: [{ id: projectId, name: projectDisplayName }],
      totalCount: 1,
      hasNextPage: false,
    });
  });

  it('defaults jobName to project display name and stores merge strategy', async () => {
    const job = buildExportJob(projectDisplayName);
    create.mockResolvedValue(job);

    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey },
      projects: { getProjects },
    });

    const result = await handler.startProjectExport({
      id: projectId,
      scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
      input: { version: 1 },
      enqueuedById: userId,
    });

    expect(result).toBe(job);
    expect(getProjects).toHaveBeenCalledWith({
      ids: [projectId],
      page: 1,
      limit: 1,
      requestedFields: ['name'],
    });
    expect(findActiveByJobKey).toHaveBeenCalledWith({
      projectId,
      operation: 'export',
      jobName: projectDisplayName,
      statuses: ['pending', 'running'],
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        jobName: projectDisplayName,
        operation: 'export',
        modeStrategy: 'merge',
        payload: expect.objectContaining({
          mode: {
            strategy: 'merge',
            onConflict: null,
            confirmDestructive: false,
          },
        }),
      })
    );
  });

  it('persists custom mode in payload and job row modeStrategy', async () => {
    const job = buildExportJob('custom-export');
    create.mockResolvedValue(job);
    findActiveByJobKey.mockResolvedValue(null);

    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey },
      projects: { getProjects },
    });

    await handler.startProjectExport({
      id: projectId,
      scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
      input: {
        version: 1,
        jobName: 'custom-export',
        mode: {
          strategy: CdmModeStrategy.Replace,
          onConflict: CdmOnConflict.Fail,
          confirmDestructive: true,
        },
      },
      enqueuedById: userId,
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        modeStrategy: 'replace',
        payload: expect.objectContaining({
          mode: {
            strategy: 'replace',
            onConflict: CdmOnConflict.Fail,
            confirmDestructive: true,
          },
        }),
      })
    );
  });

  it('rejects replace mode without confirmDestructive', async () => {
    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey },
      projects: { getProjects },
    });

    await expect(
      handler.startProjectExport({
        id: projectId,
        scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
        input: {
          version: 1,
          mode: { strategy: CdmModeStrategy.Replace, confirmDestructive: false },
        },
        enqueuedById: userId,
      })
    ).rejects.toThrow(ValidationError);
  });

  it('returns in-flight export when a pending or running job matches jobName', async () => {
    const inflight = buildExportJob(projectDisplayName);
    findActiveByJobKey.mockResolvedValueOnce(inflight);
    const getPayload = vi.fn().mockResolvedValue({ payload: { version: 1 } });

    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey, getPayload },
      projects: { getProjects },
    });

    const result = await handler.startProjectExport({
      id: projectId,
      scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
      input: { version: 1, jobName: projectDisplayName },
      enqueuedById: userId,
    });

    expect(result).toBe(inflight);
    expect(findActiveByJobKey).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
  });

  describe('identity options', () => {
    const scopeOf = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };

    it('stores only the flags in the job payload, and nothing when they are off', async () => {
      create.mockResolvedValue(buildExportJob('names'));
      findActiveByJobKey.mockResolvedValue(null);
      const handler = createHandler({
        jobsAdapter: { enqueue },
        syncJobs: { create, findActiveByJobKey },
        projects: { getProjects },
      });

      await handler.startProjectExport({
        id: projectId,
        scope: scopeOf,
        input: { version: 1, jobName: 'names' },
        enqueuedById: userId,
      });
      const off = create.mock.calls[0][0].payload;
      expect(off).not.toHaveProperty('includeUserEmails');
      expect(off).not.toHaveProperty('includePasswordHashes');

      await handler.startProjectExport({
        id: projectId,
        scope: scopeOf,
        input: {
          version: 1,
          jobName: 'names',
          includeUserEmails: true,
          includePasswordHashes: true,
        },
        enqueuedById: userId,
      });
      expect(create.mock.calls[1][0].payload).toEqual(
        expect.objectContaining({ includeUserEmails: true, includePasswordHashes: true })
      );
    });

    it('refuses hashes without addresses', async () => {
      const handler = createHandler({
        jobsAdapter: { enqueue },
        syncJobs: { create, findActiveByJobKey },
        projects: { getProjects },
      });
      await expect(
        handler.startProjectExport({
          id: projectId,
          scope: scopeOf,
          input: { version: 1, includePasswordHashes: true },
          enqueuedById: userId,
        })
      ).rejects.toThrow(ValidationError);
      expect(create).not.toHaveBeenCalled();
    });

    it('does not hand back a running export that has other identity options', async () => {
      findActiveByJobKey.mockResolvedValueOnce(buildExportJob('names'));
      const getPayload = vi
        .fn()
        .mockResolvedValue({ payload: { version: 1, includeUserEmails: true } });
      const handler = createHandler({
        jobsAdapter: { enqueue },
        syncJobs: { create, findActiveByJobKey, getPayload },
        projects: { getProjects },
      });

      await expect(
        handler.startProjectExport({
          id: projectId,
          scope: scopeOf,
          input: { version: 1, jobName: 'names' },
          enqueuedById: userId,
        })
      ).rejects.toThrow(/different identity options/);
      expect(create).not.toHaveBeenCalled();
    });
  });

  it('creates a new export with the same jobName when a completed export already used the project name', async () => {
    const job = buildExportJob(projectDisplayName);
    create.mockResolvedValue(job);
    findActiveByJobKey.mockResolvedValueOnce(null);

    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey },
      projects: { getProjects },
    });

    await handler.startProjectExport({
      id: projectId,
      scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
      input: { version: 1 },
      enqueuedById: userId,
    });

    expect(findActiveByJobKey).toHaveBeenCalledTimes(1);
    expect(findActiveByJobKey).toHaveBeenCalledWith(
      expect.objectContaining({
        jobName: projectDisplayName,
        statuses: ['pending', 'running'],
      })
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        jobName: projectDisplayName,
        operation: 'export',
      })
    );
  });

  it('hands the after-commit runner a promise that settles only once the enqueue has', async () => {
    const job = buildExportJob(projectDisplayName);
    create.mockResolvedValue(job);
    let finishEnqueue!: () => void;
    enqueue.mockReturnValue(
      new Promise<void>((resolve) => {
        finishEnqueue = resolve;
      })
    );
    const deferred: Array<() => void | Promise<void>> = [];

    const handler = createHandler({
      jobsAdapter: { enqueue },
      syncJobs: { create, findActiveByJobKey },
      projects: { getProjects },
      scheduleAfterCommit: (fn) => {
        deferred.push(fn);
      },
    });
    await handler.startProjectExport({
      id: projectId,
      scope: { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` },
      input: { version: 1 },
      enqueuedById: userId,
    });

    expect(enqueue).not.toHaveBeenCalled();
    let settled = false;
    const running = Promise.resolve(deferred[0]?.()).then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);

    finishEnqueue();
    await running;
    expect(settled).toBe(true);
  });
});
