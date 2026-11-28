/**
 * CDM import of a `findBy: id` user that this instance does not know, against a real PostgreSQL.
 *
 * An export names a user without this project's import marker by Grant user id. Imported on
 * another instance, that id exists nowhere. The import then creates the user as a keyed user
 * under the same value, and the marker of the keyed path makes a second import reuse it:
 *
 * - an unknown id creates one keyed user, links its role and group, and is counted;
 * - the same document again creates nobody (`usersCreated: 0`, still one user);
 * - a soft-deleted id refuses the whole import and writes nothing;
 * - a live id, even of someone outside the project, behaves as before and is not counted;
 * - an unknown id and a keyed entry with the same value are refused by position.
 *
 * The real `ProjectImportService` runs in a transaction under the restricted RLS role with
 * the importing project as tenant, as the sync job runs it. Runs only when
 * `GRANT_TEST_DATABASE_URL` points at a database with every migration applied; otherwise the
 * file is skipped. It writes its own rows and removes them.
 *
 *   GRANT_TEST_DATABASE_URL=postgres://user:pass@localhost:5432/grant \
 *     pnpm --filter grant-api exec vitest run tests/integration/project-import-unknown-user-id.postgres.integration.test.ts
 */
import { GrantAuth } from '@grantjs/core';
import {
  groups,
  permissions,
  projects,
  projectUsers,
  resources,
  roles,
  schema,
  userGroups,
  userRoles,
  users,
} from '@grantjs/database';
import {
  CdmFindBy,
  CdmModeStrategy,
  type Scope,
  type SyncProjectResult,
  Tenant,
} from '@grantjs/schema';
import { and, eq, inArray, isNull, like, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import { ValidationError } from '@/lib/errors';
import { scopeToRlsContext, setRlsContext } from '@/lib/rls';
import { createRepositories } from '@/repositories';
import { createServices } from '@/services';

const url = process.env.GRANT_TEST_DATABASE_URL;

type UserRow = CdmDocumentInput['users'][number];

describe.skipIf(!url)('CDM import of an unknown findBy id user on PostgreSQL', () => {
  const client = postgres(url ?? 'postgres://unused', { max: 10, onnotice: () => {} });
  const db = drizzle(client, { schema });
  const tag = Date.now().toString(36);
  const accountId = crypto.randomUUID();
  const cleanupUsers: string[] = [];
  const cleanupProjects: string[] = [];
  let projectId: string;
  let actorId: string;

  const scopeOf = (id: string): Scope => ({
    tenant: Tenant.AccountProject,
    id: `${accountId}:${id}`,
  });

  async function createProject(label: string): Promise<string> {
    const [row] = await db
      .insert(projects)
      .values({ name: `unknown-id-${label}`, slug: `unknown-id-${label}-${tag}` })
      .returning({ id: projects.id });
    cleanupProjects.push(row.id);
    return row.id;
  }

  async function createPerson(label: string, deleted = false): Promise<string> {
    const [row] = await db
      .insert(users)
      .values({ name: `Existing ${label} ${tag}`, deletedAt: deleted ? new Date() : null })
      .returning({ id: users.id });
    cleanupUsers.push(row.id);
    return row.id;
  }

  const assigned = (key: UserRow['key'], name: string): UserRow => ({
    key,
    name,
    roles: [`viewer-${tag}`],
    groups: [`editors-${tag}`],
    permissions: [],
    tags: [],
    primaryTag: null,
    apiKeys: [],
    metadata: null,
  });

  const document = (userRows: UserRow[]): CdmDocumentInput => ({
    version: 1,
    id: null,
    mode: { strategy: CdmModeStrategy.Merge, onConflict: null, confirmDestructive: false },
    roles: [
      {
        key: `viewer-${tag}`,
        name: `Viewer ${tag}`,
        permissions: [`perm-${tag}`],
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    users: userRows,
    resources: [
      {
        key: `res-${tag}`,
        slug: `documents-${tag}`,
        name: `Documents ${tag}`,
        description: null,
        actions: ['read'],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    permissions: [
      {
        key: `perm-${tag}`,
        resource: `res-${tag}`,
        action: 'read',
        name: `Documents:read ${tag}`,
        description: null,
        condition: null,
        groups: [],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    groups: [
      {
        key: `editors-${tag}`,
        name: `Editors ${tag}`,
        description: null,
        permissions: [`perm-${tag}`],
        tags: [],
        primaryTag: null,
        metadata: null,
      },
    ],
    tags: [],
  });

  /** One import as the sync job runs it: one transaction, restricted role, project tenant. */
  async function importInto(
    id: string,
    userRows: UserRow[]
  ): Promise<{ result: SyncProjectResult; input: CdmDocumentInput }> {
    return importDocument(id, document(userRows));
  }

  /** The same, for a document the caller built (an export, for instance). */
  async function importDocument(
    id: string,
    input: CdmDocumentInput
  ): Promise<{ result: SyncProjectResult; input: CdmDocumentInput }> {
    const scope = scopeOf(id);
    const result = await db.transaction(async (tx) => {
      await setRlsContext(tx as never, scopeToRlsContext(scope));
      const cache = new Proxy(
        {},
        { get: () => ({ delete: async () => undefined, keys: async () => [] }) }
      );
      const services = createServices(
        createRepositories(tx as never),
        { userId: actorId } as unknown as GrantAuth,
        tx as never,
        cache as never,
        {} as never,
        { baseDb: db }
      );
      return services.projectImport.importProjectCdm({ projectId: id, scope, input }, tx as never);
    });
    return { result, input };
  }

  /** Users an import of this project created: they carry its marker (the name is just "User"). */
  /** An export of a project, as the export job runs it: same transaction setup. */
  async function exportFrom(id: string): Promise<CdmDocumentInput> {
    const scope = scopeOf(id);
    return db.transaction(async (tx) => {
      await setRlsContext(tx as never, scopeToRlsContext(scope));
      const cache = new Proxy(
        {},
        { get: () => ({ delete: async () => undefined, keys: async () => [] }) }
      );
      const services = createServices(
        createRepositories(tx as never),
        { userId: actorId } as unknown as GrantAuth,
        tx as never,
        cache as never,
        {} as never,
        { baseDb: db }
      );
      return (await services.projectExport.exportProjectCdm(
        { projectId: id, scope },
        tx as never
      )) as CdmDocumentInput;
    });
  }

  /** Remove a person and everything that hangs on them, so their id names nobody any more. */
  async function eraseUsers(ids: string[]): Promise<void> {
    await db.delete(userRoles).where(inArray(userRoles.userId, ids));
    await db.delete(userGroups).where(inArray(userGroups.userId, ids));
    await db.delete(projectUsers).where(inArray(projectUsers.userId, ids));
    await db.delete(users).where(inArray(users.id, ids));
  }

  const importedUsers = () =>
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(sql`${users.metadata}->'cdmImport'->>'projectId' = ${projectId}`);

  beforeAll(async () => {
    projectId = await createProject('a');
    const [row] = await db
      .insert(users)
      .values({ name: `Actor ${tag}` })
      .returning({ id: users.id });
    actorId = row.id;
    cleanupUsers.push(row.id);
  });

  afterAll(async () => {
    await db.delete(userRoles).where(inArray(userRoles.userId, await allUserIds()));
    await db.delete(userGroups).where(inArray(userGroups.userId, await allUserIds()));
    await db.delete(projectUsers).where(inArray(projectUsers.projectId, cleanupProjects));
    await db.delete(roles).where(like(roles.name, `%${tag}`));
    await db.delete(groups).where(like(groups.name, `%${tag}`));
    await db.delete(permissions).where(like(permissions.name, `%${tag}`));
    await db.delete(resources).where(like(resources.name, `%${tag}`));
    await db.delete(users).where(inArray(users.id, await allUserIds()));
    await db.delete(projects).where(inArray(projects.id, cleanupProjects));
    await client.end();
  });

  async function allUserIds(): Promise<string[]> {
    const created = await importedUsers();
    return [...cleanupUsers, ...created.map((u) => u.id)];
  }

  it('runs as the restricted role with the project as tenant', async () => {
    let seen: Record<string, unknown> | undefined;
    await db.transaction(async (tx) => {
      await setRlsContext(tx as never, scopeToRlsContext(scopeOf(projectId)));
      [seen] = await tx.execute(
        sql`SELECT current_user AS who, current_setting('app.current_project_id', true) AS project`
      );
    });
    expect(seen).toEqual({ who: 'grant_app_restricted', project: projectId });
  });

  it('creates one keyed user for an unknown id, links its role and group, and reuses it on a second import', async () => {
    const unknownId = crypto.randomUUID();
    const row = assigned({ value: unknownId, findBy: CdmFindBy.Id }, `Imported unknown ${tag}`);

    const first = await importInto(projectId, [row]);

    expect(first.result.usersKeyedFromUnknownId).toBe(1);
    expect(first.result.usersCreated).toBe(1);
    expect(first.result.warnings.filter((w) => w.includes('findBy id reference'))).toHaveLength(1);
    expect(JSON.stringify(first.result.warnings)).not.toContain(unknownId);
    // The caller's document is not changed.
    expect(first.input.users[0].key.findBy).toBe(CdmFindBy.Id);

    const created = await importedUsers();
    expect(created).toHaveLength(1);
    // The user is a new one: nothing was created under the id the document named.
    expect(created[0].id).not.toBe(unknownId);
    const [byId] = await db.select({ id: users.id }).from(users).where(eq(users.id, unknownId));
    expect(byId).toBeUndefined();

    const userId = created[0].id;
    const roleRows = await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(and(eq(userRoles.userId, userId), isNull(userRoles.deletedAt)));
    expect(roleRows.map((r) => r.name)).toContain(`Viewer ${tag}`);
    const groupRows = await db
      .select({ name: groups.name })
      .from(userGroups)
      .innerJoin(groups, eq(groups.id, userGroups.groupId))
      .where(and(eq(userGroups.userId, userId), isNull(userGroups.deletedAt)));
    expect(groupRows.map((g) => g.name)).toContain(`Editors ${tag}`);
    const members = await db
      .select({ userId: projectUsers.userId })
      .from(projectUsers)
      .where(and(eq(projectUsers.projectId, projectId), isNull(projectUsers.deletedAt)));
    expect(members.map((m) => m.userId)).toContain(userId);

    const second = await importInto(projectId, [row]);

    expect(second.result.usersCreated).toBe(0);
    expect(second.result.usersKeyedFromUnknownId).toBe(1);
    expect(await importedUsers()).toHaveLength(1);
  });

  it('refuses a soft-deleted id by position, without naming it, and writes nothing', async () => {
    const deletedId = await createPerson('deleted', true);
    const before = (await importedUsers()).length;
    const membersBefore = await db
      .select({ id: projectUsers.id })
      .from(projectUsers)
      .where(eq(projectUsers.projectId, projectId));

    const failure = await importInto(projectId, [
      assigned({ value: crypto.randomUUID(), findBy: CdmFindBy.Id }, `Imported fresh ${tag}`),
      assigned({ value: deletedId, findBy: CdmFindBy.Id }, `Imported gone ${tag}`),
    ]).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ValidationError);
    expect((failure as Error).message).toBe('users[1]: findBy id names a deleted user');
    expect((failure as Error).message).not.toContain(deletedId);
    expect(await importedUsers()).toHaveLength(before);
    const membersAfter = await db
      .select({ id: projectUsers.id })
      .from(projectUsers)
      .where(eq(projectUsers.projectId, projectId));
    expect(membersAfter).toHaveLength(membersBefore.length);
  });

  it('leaves a live id alone: the person is assigned as before and nothing is counted', async () => {
    const liveId = await createPerson('live');

    const { result } = await importInto(projectId, [
      assigned({ value: liveId, findBy: CdmFindBy.Id }, `Imported ignored ${tag}`),
    ]);

    expect(result.usersKeyedFromUnknownId).toBe(0);
    expect(result.usersCreated).toBe(0);
    expect(result.warnings.some((w) => w.includes('findBy id reference'))).toBe(false);
    const roleRows = await db
      .select({ id: userRoles.id })
      .from(userRoles)
      .where(and(eq(userRoles.userId, liveId), isNull(userRoles.deletedAt)));
    expect(roleRows.length).toBeGreaterThan(0);
  });

  it('refuses an unknown id and a keyed entry with the same value, by position', async () => {
    const value = crypto.randomUUID();

    const failure = await importInto(projectId, [
      assigned({ value, findBy: CdmFindBy.Id }, `Imported dup-id ${tag}`),
      assigned({ value, findBy: CdmFindBy.Key }, `Imported dup-key ${tag}`),
    ]).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ValidationError);
    expect((failure as Error).message).toMatch(/^users\[0\]: /);
    expect((failure as Error).message).not.toContain(value);
  });

  it('round trips the project name of an assigned user: export from A, import where the ids are unknown', async () => {
    const source = await createProject('source');
    const target = await createProject('target');
    const withDisplay = await createPerson('with-display');
    const withoutDisplay = await createPerson('without-display');
    // The same people, named by this project: one has a project display name, one does not.
    await db
      .update(users)
      .set({ name: `Global One ${tag}` })
      .where(eq(users.id, withDisplay));
    await db
      .update(users)
      .set({ name: `Global Two ${tag}` })
      .where(eq(users.id, withoutDisplay));
    await db.insert(projectUsers).values([
      { projectId: source, userId: withDisplay, displayName: `Project One ${tag}` },
      { projectId: source, userId: withoutDisplay },
    ]);
    await importInto(source, [
      assigned({ value: withDisplay, findBy: CdmFindBy.Id }, 'Ignored'),
      assigned({ value: withoutDisplay, findBy: CdmFindBy.Id }, 'Ignored'),
    ]);

    const exported = await exportFrom(source);

    const byId = new Map(exported.users.map((u) => [u.key.value, u.name]));
    expect(byId.get(withDisplay)).toBe(`Project One ${tag}`);
    expect(byId.get(withoutDisplay)).toBe(`Global Two ${tag}`);

    // On the same instance the ids are live: the names are not written back over anyone.
    const sameInstance = await importDocument(target, exported);
    expect(sameInstance.result.usersKeyedFromUnknownId).toBe(0);

    // Now the ids name nobody, as on another instance.
    await db.delete(projectUsers).where(eq(projectUsers.projectId, target));
    await eraseUsers([withDisplay, withoutDisplay]);
    const other = await createProject('other');
    const { result } = await importDocument(other, exported);

    expect(result.usersKeyedFromUnknownId).toBe(2);
    const members = await db
      .select({ displayName: projectUsers.displayName })
      .from(projectUsers)
      .where(and(eq(projectUsers.projectId, other), isNull(projectUsers.deletedAt)));
    expect(members.map((m) => m.displayName).sort()).toEqual(
      [`Global Two ${tag}`, `Project One ${tag}`].sort()
    );
  });
});
