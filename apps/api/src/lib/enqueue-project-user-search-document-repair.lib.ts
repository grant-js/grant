import type { ILogger } from '@grantjs/core';

import { PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID } from '@/constants/project-user-search-document-repair.constants';
import type { ScheduleAfterCommit } from '@/lib/after-commit.lib';
import { getJobAdapter } from '@/lib/jobs/initialize';

/**
 * After an address write commits, hand the user to the search text repair job so the user's
 * memberships in the projects the request could not see (row-level security) are rebuilt.
 *
 * Same shape as the other after-commit enqueues (`ProjectHandler`, the event publisher):
 * queued until the transaction commits, so a rolled-back write enqueues nothing; returned to
 * the after-commit runner so the enqueue finishes before the response is flushed; with no
 * after-commit hook (no surrounding transaction) it is awaited here. The adapter is read
 * when the callback runs. A failed enqueue is logged (error class only) and never fails the
 * request: the inline rebuild of the current project's row already ran, and the repair job
 * can be run by hand for the rest.
 */
export async function enqueueProjectUserSearchDocumentRepairAfterCommit(params: {
  userId: string;
  logger: ILogger;
  scheduleAfterCommit?: ScheduleAfterCommit;
}): Promise<void> {
  const { userId, logger, scheduleAfterCommit } = params;
  const run = async (): Promise<void> => {
    const jobs = getJobAdapter();
    if (!jobs?.enqueue) {
      return;
    }
    try {
      await jobs.enqueue(PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID, { payload: { userId } });
    } catch (err: unknown) {
      logger.warn(
        {
          jobId: PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID,
          errorName: err instanceof Error ? err.name : typeof err,
        },
        'Failed to enqueue the project user search document repair'
      );
    }
  };
  if (scheduleAfterCommit) {
    scheduleAfterCommit(run, PROJECT_USER_SEARCH_DOCUMENT_REPAIR_JOB_ID);
    return;
  }
  await run();
}
