import { z } from 'zod';

import {
  PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID,
  PROJECT_USER_SEARCH_DOCUMENT_REPAIR_PAGE_SIZE,
} from '@/constants/project-user-search-document-repair.constants';
import { ValidationError } from '@/lib/errors';
import type { JobExecutionContext, JobResult, ScheduledJob } from '@/lib/jobs';
import { Job } from '@/lib/jobs/base/job';
import { DrizzleTransactionalConnection } from '@/lib/transaction-manager.lib';

const payloadSchema = z
  .object({
    dryRun: z.boolean().optional(),
    projectId: z.uuid().optional(),
    userId: z.uuid().optional(),
  })
  .strict();

export type ProjectUserSearchDocumentRepairInput = z.infer<typeof payloadSchema>;

/** Counts only. Never names, addresses or search text. */
export interface ProjectUserSearchDocumentRepairCounts {
  dryRun: boolean;
  /** Membership rows read. */
  scanned: number;
  /** Rows whose text differed: rewritten, or in a dry run, rows that would be. */
  changed: number;
  /** Rows another writer changed between this run's read and write; left to that writer. */
  conflicts: number;
  /** Rows that could not be rebuilt (the rest of the run continues). */
  failed: number;
}

/**
 * Rebuilds `project_users.search_document` from the current names and addresses (enqueue-only).
 *
 * Enqueued with `{ userId }` after an address write commits, so the user's memberships in the
 * projects the request could not see (row-level security) are rebuilt; run by hand, with
 * `dryRun` first, to repair rows written before the text followed address writes.
 *
 * Runs on the pooled connection's owner role, like the event relay, so every project's row is
 * visible. It goes through the same build and persist-if-changed helper as the inline
 * rebuild, one transaction per row, so a second run changes nothing and a failing row does
 * not stop the others. The rows are keyset-paged, never loaded at once.
 */
export default class ProjectUserSearchDocumentRepairJob extends Job {
  readonly config: ScheduledJob = {
    id: PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID,
    schedule: '',
    enabled: true,
    enqueueOnly: true,
  };

  async execute(context: JobExecutionContext): Promise<JobResult> {
    const parsed = payloadSchema.safeParse(context.payload ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        'The payload takes only dryRun (boolean), projectId (uuid) and userId (uuid).'
      );
    }
    const data = await this.apply(parsed.data);
    return {
      success: data.failed === 0,
      message: data.failed === 0 ? undefined : `${data.failed} rows could not be rebuilt`,
      data,
    };
  }

  /** The work. Called by `execute()` and by the standalone entry. */
  public async apply(
    input: ProjectUserSearchDocumentRepairInput
  ): Promise<ProjectUserSearchDocumentRepairCounts> {
    const dryRun = input.dryRun ?? false;
    const { projectUsers } = this.appContext.services;
    const txConn = new DrizzleTransactionalConnection(this.appContext.db);
    const counts: ProjectUserSearchDocumentRepairCounts = {
      dryRun,
      scanned: 0,
      changed: 0,
      conflicts: 0,
      failed: 0,
    };

    let afterId: string | undefined;
    for (;;) {
      const page = await projectUsers.listProjectUserKeys({
        afterId,
        limit: PROJECT_USER_SEARCH_DOCUMENT_REPAIR_PAGE_SIZE,
        projectId: input.projectId,
        userId: input.userId,
      });
      for (const key of page) {
        counts.scanned++;
        try {
          const outcome = await txConn.withTransaction((tx) =>
            projectUsers.repairProjectUserSearchDocument(
              { projectId: key.projectId, userId: key.userId, dryRun },
              tx
            )
          );
          if (outcome === 'changed') {
            counts.changed++;
          } else if (outcome === 'conflict') {
            counts.conflicts++;
          }
        } catch (err: unknown) {
          counts.failed++;
          // The error class only: a database message can carry the row's values.
          this.logger.warn({
            msg: 'Could not rebuild a project user search document',
            errorName: err instanceof Error ? err.name : typeof err,
          });
        }
      }
      if (page.length < PROJECT_USER_SEARCH_DOCUMENT_REPAIR_PAGE_SIZE) {
        break;
      }
      afterId = page[page.length - 1].id;
    }

    this.logger.info({ msg: 'Project user search document repair finished', ...counts });
    return counts;
  }
}
