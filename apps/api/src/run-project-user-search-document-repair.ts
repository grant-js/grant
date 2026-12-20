/**
 * Standalone entry for the project user search text repair, for Docker and Kubernetes
 * deployments (no jobs function to invoke there).
 *
 *   node dist/run-project-user-search-document-repair.js --dry-run
 *   node dist/run-project-user-search-document-repair.js
 *   node dist/run-project-user-search-document-repair.js [--project-id <uuid>] [--user-id <uuid>]
 *
 * Runs `ProjectUserSearchDocumentRepairJob.apply()` once with the same input the job takes
 * (`--dry-run` is `dryRun`), prints the counts as one JSON line (scanned, changed, conflicts, failed:
 * never names, addresses or search text) and exits. Idempotent: a second run changes nothing.
 *
 * Exit codes: 0 when every row was rebuilt or already current, 1 on a failed row or any
 * other failure, so a Kubernetes Job or a compose run reports it.
 */

import { parseArgs } from 'node:util';

import { closeDatabase, initializeDBConnection } from '@grantjs/database';

import { config, validateConfig } from '@/config';
import ProjectUserSearchDocumentRepairJob, {
  type ProjectUserSearchDocumentRepairInput,
} from '@/jobs/project-user-search-document-repair.job';
import { createAppContext } from '@/lib/app-context.lib';
import { CacheFactory } from '@/lib/cache';
import { logger, loggerFactory } from '@/lib/logger';
import { resolveDatabaseConnectionString } from '@/lib/secrets';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readInput(argv: string[]): ProjectUserSearchDocumentRepairInput {
  const { values } = parseArgs({
    args: argv,
    options: {
      'dry-run': { type: 'boolean' },
      'project-id': { type: 'string' },
      'user-id': { type: 'string' },
    },
    strict: true,
  });
  for (const id of [values['project-id'], values['user-id']]) {
    if (id !== undefined && !UUID.test(id)) {
      throw new Error('--project-id and --user-id must be UUIDs.');
    }
  }
  return {
    dryRun: values['dry-run'] ?? false,
    ...(values['project-id'] ? { projectId: values['project-id'] } : {}),
    ...(values['user-id'] ? { userId: values['user-id'] } : {}),
  };
}

async function run(): Promise<boolean> {
  validateConfig();
  const input = readInput(process.argv.slice(2));

  const db = initializeDBConnection({
    connectionString: await resolveDatabaseConnectionString(),
    max: config.db.poolMax,
    idleTimeout: config.db.idleTimeout,
    connectTimeout: config.db.connectionTimeout,
    logger: loggerFactory.createLogger('DatabaseConnection'),
  });
  // Memory, not Redis: this process rebuilds text and exits, and needs nothing shared.
  const cache = CacheFactory.createEntityCache({ strategy: 'memory' }, loggerFactory);

  try {
    const job = new ProjectUserSearchDocumentRepairJob(createAppContext(db, cache));
    job.setLogger(loggerFactory.createLogger(job.config.id));
    const counts = await job.apply(input);
    process.stdout.write(`${JSON.stringify(counts)}\n`);
    return counts.failed === 0;
  } finally {
    await CacheFactory.disconnect(cache);
    await closeDatabase();
  }
}

run()
  .then((ok) => {
    process.exit(ok ? 0 : 1);
  })
  .catch((error: unknown) => {
    logger.fatal({ msg: 'project user search text repair failed', err: error });
    process.exit(1);
  });
