/**
 * `updateProjectUserSearchDocument` with `expectedCurrent` against a real PostgreSQL: the
 * compare-and-set that keeps a stale repair from overwriting newer search text, including
 * two writers racing on the same row.
 *
 * Runs only when `GRANT_TEST_DATABASE_URL` points at a database with every migration
 * applied. Without the variable the file is skipped, so `pnpm test` stays database-free.
 *
 *   GRANT_TEST_DATABASE_URL=postgres://user:pass@localhost:5433/grant_e2e \
 *     pnpm --filter grant-api exec vitest run tests/integration/project-user-search-document-conditional-write.postgres.integration.test.ts
 */
import { projects, projectUsers, schema, users } from '@grantjs/database';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ProjectUserRepository } from '@/repositories/project-users.repository';

const url = process.env.GRANT_TEST_DATABASE_URL;

describe.skipIf(!url)('project user search document conditional write on PostgreSQL', () => {
  const client = postgres(url ?? 'postgres://unused', { max: 10, onnotice: () => {} });
  const db = drizzle(client, { schema });
  const repo = new ProjectUserRepository(db as never);
  const tag = Date.now().toString(36);

  let projectId: string;
  let userId: string;

  const textOf = async (): Promise<string> => {
    const [row] = await db
      .select({ searchDocument: projectUsers.searchDocument })
      .from(projectUsers)
      .where(and(eq(projectUsers.projectId, projectId), eq(projectUsers.userId, userId)));
    return row.searchDocument;
  };
  const reset = (text: string) =>
    db
      .update(projectUsers)
      .set({ searchDocument: text, deletedAt: null })
      .where(and(eq(projectUsers.projectId, projectId), eq(projectUsers.userId, userId)));

  beforeAll(async () => {
    const [project] = await db
      .insert(projects)
      .values({ name: `cas-${tag}`, slug: `cas-${tag}` })
      .returning({ id: projects.id });
    projectId = project.id;
    const [user] = await db
      .insert(users)
      .values({ name: `cas-user-${tag}` })
      .returning({ id: users.id });
    userId = user.id;
    await db.insert(projectUsers).values({ projectId, userId, searchDocument: 'v0' });
  });

  afterAll(async () => {
    await db.delete(projectUsers).where(eq(projectUsers.projectId, projectId));
    await db.delete(projects).where(eq(projects.id, projectId));
    await db.delete(users).where(eq(users.id, userId));
    await client.end();
  });

  it('writes when the column still holds the expected text', async () => {
    await reset('v0');
    const written = await repo.updateProjectUserSearchDocument({
      projectId,
      userId,
      searchDocument: 'v1',
      expectedCurrent: 'v0',
    });
    expect(written).not.toBeNull();
    expect(await textOf()).toBe('v1');
  });

  it('writes nothing and returns null when the text changed after the read', async () => {
    await reset('v2');
    const written = await repo.updateProjectUserSearchDocument({
      projectId,
      userId,
      searchDocument: 'stale',
      expectedCurrent: 'v0',
    });
    expect(written).toBeNull();
    expect(await textOf()).toBe('v2');
  });

  it('matches an empty expected text, and writes nothing for a soft-deleted row', async () => {
    await reset('');
    expect(
      await repo.updateProjectUserSearchDocument({
        projectId,
        userId,
        searchDocument: 'filled',
        expectedCurrent: '',
      })
    ).not.toBeNull();

    await db
      .update(projectUsers)
      .set({ deletedAt: new Date() })
      .where(and(eq(projectUsers.projectId, projectId), eq(projectUsers.userId, userId)));
    expect(
      await repo.updateProjectUserSearchDocument({
        projectId,
        userId,
        searchDocument: 'x',
        expectedCurrent: 'filled',
      })
    ).toBeNull();
    await reset('v0');
  });

  it('lets exactly one of two racing writers that read the same text win', async () => {
    for (let round = 0; round < 10; round++) {
      await reset(`base-${round}`);
      const results = await Promise.all(
        ['a', 'b', 'c', 'd'].map((who) =>
          repo.updateProjectUserSearchDocument({
            projectId,
            userId,
            searchDocument: `${who}-${round}`,
            expectedCurrent: `base-${round}`,
          })
        )
      );
      expect(results.filter((r) => r !== null)).toHaveLength(1);
      expect(await textOf()).toMatch(/^[abcd]-/);
    }
  });

  it('still writes unconditionally without expectedCurrent', async () => {
    await reset('v9');
    await repo.updateProjectUserSearchDocument({ projectId, userId, searchDocument: 'forced' });
    expect(await textOf()).toBe('forced');
  });
});
