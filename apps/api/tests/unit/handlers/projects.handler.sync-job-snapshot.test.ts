/**
 * ProjectHandler.getProjectSyncJobSnapshot: says whether the snapshot is an export that was asked
 * to carry password hashes, so the transport can hold it back from a caller without
 * `ProjectUser:ExportCredentials`.
 */
import { ProjectSyncJobOperation, ProjectSyncJobStatus, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { ProjectHandler } from '@/handlers/projects.handler';

const projectId = '00000000-0000-4000-8000-000000000011';
const accountId = '00000000-0000-4000-8000-000000000020';
const jobId = '40000000-0000-4000-8000-000000000088';
const scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };

function createHandler(opts: { operation: ProjectSyncJobOperation; payload: unknown }) {
  const syncJobs = {
    getById: vi.fn().mockResolvedValue({
      id: jobId,
      projectId,
      operation: opts.operation,
      status: ProjectSyncJobStatus.Completed,
    }),
    getSnapshot: vi.fn().mockResolvedValue({
      snapshot: { version: 1 },
      takenAt: new Date(),
      sizeBytes: 1,
    }),
    getPayload: vi.fn().mockResolvedValue({ payload: opts.payload }),
  };
  const args = [
    ...Array.from({ length: 10 }, () => ({})),
    syncJobs,
    null,
    ...Array.from({ length: 4 }, () => ({})),
  ] as unknown as ConstructorParameters<typeof ProjectHandler>;
  const handler = new ProjectHandler(...args);
  return { handler, syncJobs };
}

describe('ProjectHandler.getProjectSyncJobSnapshot', () => {
  it('flags an export that was asked to carry password hashes', async () => {
    const { handler } = createHandler({
      operation: ProjectSyncJobOperation.Export,
      payload: { version: 1, includeUserEmails: true, includePasswordHashes: true },
    });
    const result = await handler.getProjectSyncJobSnapshot({ id: projectId, jobId, scope });
    expect(result.holdsPasswordHashes).toBe(true);
  });

  it('does not flag an export without hashes, even one with addresses', async () => {
    const { handler } = createHandler({
      operation: ProjectSyncJobOperation.Export,
      payload: { version: 1, includeUserEmails: true },
    });
    const result = await handler.getProjectSyncJobSnapshot({ id: projectId, jobId, scope });
    expect(result.holdsPasswordHashes).toBe(false);
  });

  it('never flags a rollback snapshot, and does not read the payload of an import', async () => {
    const { handler, syncJobs } = createHandler({
      operation: ProjectSyncJobOperation.Import,
      payload: { users: [{ password: { hash: 'not-read' } }] },
    });
    const result = await handler.getProjectSyncJobSnapshot({ id: projectId, jobId, scope });
    expect(result.holdsPasswordHashes).toBe(false);
    expect(syncJobs.getPayload).not.toHaveBeenCalled();
  });
});
