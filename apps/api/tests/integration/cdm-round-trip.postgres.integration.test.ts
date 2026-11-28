/**
 * CDM export -> import -> export against a real PostgreSQL: the round trip the mocked
 * `cdm-round-trip.integration.test.ts` cannot show.
 *
 * Project A is seeded from `fullCoverageCdm` (every field the importer reads) plus rows made
 * outside CDM through Drizzle (a role with two groups, a linked catalog permission). Then:
 *
 *   export E1 (A) -> import into empty project B (replace) -> export E2 (B)
 *                 -> import E2 into B (replace)            -> export E3 (B)
 *
 * and the normalised documents are compared (`normaliseCdmExport`: no row ids, generated
 * keys labelled, arrays sorted). What this slice (E1) fixes is asserted with `it`; what a
 * later slice fixes is written as `it.fails('[En] ...')`, so that slice flips its own case to
 * `it` and the suite stays green until then. A case that starts passing makes `it.fails`
 * itself fail, which is the prompt to flip it.
 *
 * Runs only when `GRANT_TEST_DATABASE_URL` points at a database with every migration applied
 * and a login role that is a member of the RLS restricted role. It writes its own rows (all
 * named with a per-run tag) and removes them.
 *
 *   GRANT_TEST_DATABASE_URL=postgres://user:pass@localhost:5432/grant \
 *     pnpm --filter grant-api exec vitest run tests/integration/cdm-round-trip.postgres.integration.test.ts
 */
import { GrantAuth } from '@grantjs/core';
import {
  apiKeys,
  groupPermissions,
  groups,
  permissions,
  projectGroups,
  projectPermissions,
  projectResources,
  projectRoles,
  projects,
  projectTags,
  projectUserApiKeys,
  projectUsers,
  resources,
  roleGroups,
  roles,
  roleTags,
  schema,
  tags,
  userAuthenticationMethods,
  users,
} from '@grantjs/database';
import { CdmFindBy, CdmOnConflict, type Scope, Tenant } from '@grantjs/schema';
import { and, eq, inArray, isNull, like, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import { parseCdmDocument, validateSyncInput } from '@/lib/cdm/cdm-document.schemas';
import { buildExternalKey } from '@/lib/cdm/identity.lib';
import { scopeToRlsContext, setRlsContext } from '@/lib/rls';
import { createRepositories } from '@/repositories';
import { createServices } from '@/services';

import { normaliseCdmExport, withApiKeySecrets } from '../helpers/cdm-round-trip-normalise';
import {
  FULL_COVERAGE_API_KEY_SECRETS,
  FULL_COVERAGE_KEYS,
  fullCoverageCdm,
  mergeMode,
  replaceMode,
} from '../helpers/cdm-sync-fixtures';

const url = process.env.GRANT_TEST_DATABASE_URL;

type RawExport = Awaited<
  ReturnType<ReturnType<typeof createServices>['projectExport']['exportProjectCdm']>
>;
/** An export always carries every section it was asked for; the schema type says "maybe". */
type ExportedDoc = RawExport & {
  roles: NonNullable<RawExport['roles']>;
  users: NonNullable<RawExport['users']>;
  groups: NonNullable<RawExport['groups']>;
  tags: NonNullable<RawExport['tags']>;
  resources: NonNullable<RawExport['resources']>;
  permissions: NonNullable<RawExport['permissions']>;
};

describe.skipIf(!url)('CDM round trip on PostgreSQL', () => {
  const client = postgres(url ?? 'postgres://unused', { max: 10, onnotice: () => {} });
  const db = drizzle(client, { schema });
  const tag = Date.now().toString(36);
  const accountId = crypto.randomUUID();
  const cleanupUsers: string[] = [];
  const cleanupProjects: string[] = [];
  let actorId: string;
  let linkedUserId: string;
  let byIdUserId: string;

  const emailOf = (label: string) => `round-trip-${label}-${tag}@example.test`;
  const scopeOf = (projectId: string): Scope => ({
    tenant: Tenant.AccountProject,
    id: `${accountId}:${projectId}`,
  });

  async function createProject(label: string): Promise<string> {
    const [row] = await db
      .insert(projects)
      .values({ name: `round-trip-${label} ${tag}`, slug: `round-trip-${label}-${tag}` })
      .returning({ id: projects.id });
    cleanupProjects.push(row.id);
    return row.id;
  }

  async function createPerson(label: string): Promise<string> {
    const [row] = await db
      .insert(users)
      .values({ name: `Existing ${label} ${tag}` })
      .returning({ id: users.id });
    cleanupUsers.push(row.id);
    await db.insert(userAuthenticationMethods).values({
      userId: row.id,
      provider: 'email',
      providerId: emailOf(`existing-${label}`),
      providerData: {},
      isVerified: true,
    });
    return row.id;
  }

  /** Run `fn` as a scoped request of the project: one transaction, restricted role. */
  async function asProject<T>(
    projectId: string,
    fn: (services: ReturnType<typeof createServices>, tx: typeof db) => Promise<T>
  ): Promise<T> {
    return db.transaction(async (tx) => {
      await setRlsContext(tx as never, scopeToRlsContext(scopeOf(projectId)));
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
      return fn(services, tx as unknown as typeof db);
    });
  }

  const exportOf = (
    projectId: string,
    sections?: readonly ('roles' | 'users' | 'groups' | 'resources' | 'permissions' | 'tags')[]
  ): Promise<ExportedDoc> =>
    asProject(
      projectId,
      (services, tx) =>
        services.projectExport.exportProjectCdm(
          {
            projectId,
            scope: scopeOf(projectId),
            ...(sections ? { sections: sections as never } : {}),
          },
          tx as never
        ) as Promise<ExportedDoc>
    );

  /** What a file would carry: the export serialised, parsed and validated as the sync job does. */
  function viaFile(exported: unknown): CdmDocumentInput {
    const parsed = parseCdmDocument(JSON.parse(JSON.stringify(exported)));
    validateSyncInput(parsed, { redactUserKeys: true });
    return parsed as unknown as CdmDocumentInput;
  }

  const importInto = (projectId: string, input: CdmDocumentInput) =>
    asProject(projectId, (services, tx) =>
      services.projectImport.importProjectCdm(
        { projectId, scope: scopeOf(projectId), input },
        tx as never
      )
    );

  /** An export as an import into a project: its secrets restored, replace mode. */
  const asReplaceImport = (exported: unknown): CdmDocumentInput =>
    ({
      ...viaFile(withApiKeySecrets(exported, FULL_COVERAGE_API_KEY_SECRETS)),
      mode: replaceMode(true),
    }) as CdmDocumentInput;

  /**
   * Rows made outside CDM, as the UI makes them: a role with two groups, and a catalog
   * resource + permission linked to the project. Named with the run tag for cleanup.
   */
  async function addRowsOutsideCdm(projectId: string, label: string) {
    const [role] = await db
      .insert(roles)
      .values({ name: `Ui role ${label} ${tag}` })
      .returning({ id: roles.id });
    const [groupOne, groupTwo] = await db
      .insert(groups)
      .values([{ name: `Ui group one ${label} ${tag}` }, { name: `Ui group two ${label} ${tag}` }])
      .returning({ id: groups.id });
    await db.insert(projectRoles).values({ projectId, roleId: role.id });
    await db.insert(projectGroups).values([
      { projectId, groupId: groupOne.id },
      { projectId, groupId: groupTwo.id },
    ]);
    await db.insert(roleGroups).values([
      { roleId: role.id, groupId: groupOne.id },
      { roleId: role.id, groupId: groupTwo.id },
    ]);
    const [catalogResource] = await db
      .insert(resources)
      .values({
        name: `Catalog ${label} ${tag}`,
        slug: `catalog-${label}-${tag}`,
        actions: ['read'],
      })
      .returning({ id: resources.id });
    const [catalogPermission] = await db
      .insert(permissions)
      .values({
        name: `Catalog:read ${label} ${tag}`,
        action: 'read',
        resourceId: catalogResource.id,
      })
      .returning({ id: permissions.id });
    await db.insert(projectResources).values({ projectId, resourceId: catalogResource.id });
    await db.insert(projectPermissions).values({ projectId, permissionId: catalogPermission.id });
    return { roleId: role.id, groupIds: [groupOne.id, groupTwo.id] };
  }

  /** A project seeded like project A: the full-coverage document plus rows outside CDM. */
  async function seedProject(label: string): Promise<string> {
    const projectId = await createProject(label);
    await importInto(projectId, fullCoverageCdm(fixtureOptions()));
    await addRowsOutsideCdm(projectId, label);
    return projectId;
  }

  const fixtureOptions = () => ({
    tag,
    linkedUserId,
    byIdUserId,
    emailAddress: emailOf('email-user'),
  });

  /** Live users carrying a `user` import marker of `projectId`: what an import created. */
  async function usersImportedBy(projectId: string): Promise<string[]> {
    const rows = await db
      .select({ key: sql<string>`${users.metadata} -> 'cdmImport' ->> 'externalKey'` })
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          sql`${users.metadata} -> 'cdmImport' ->> 'projectId' = ${projectId}`,
          sql`${users.metadata} -> 'cdmImport' ->> 'kind' = 'user'`
        )
      );
    return rows.map((r) => r.key).sort();
  }

  const userKeys = (doc: { users: { key: { value: string; findBy: string } }[] }) =>
    doc.users.map((u) => `${u.key.findBy}:${u.key.value}`).sort();

  let projectA: string;
  let projectB: string;
  let e1: ExportedDoc;
  let e2: ExportedDoc;
  let e3: ExportedDoc;

  beforeAll(async () => {
    const [actor] = await db
      .insert(users)
      .values({ name: `Actor ${tag}` })
      .returning({ id: users.id });
    actorId = actor.id;
    cleanupUsers.push(actor.id);
    linkedUserId = await createPerson('linked');
    byIdUserId = await createPerson('by-id');

    projectA = await seedProject('a');
    projectB = await createProject('b');

    e1 = await exportOf(projectA);
    await importInto(projectB, asReplaceImport(e1));
    e2 = await exportOf(projectB);
    await importInto(projectB, asReplaceImport(e2));
    e3 = await exportOf(projectB);
  }, 120_000);

  afterAll(async () => {
    // Pivots first, then the rows named with this run's tag.
    await db
      .delete(projectUserApiKeys)
      .where(inArray(projectUserApiKeys.projectId, cleanupProjects));
    await db.delete(apiKeys).where(like(apiKeys.name, `%${tag}`));
    await db.delete(projectUsers).where(inArray(projectUsers.projectId, cleanupProjects));
    await db.delete(roles).where(like(roles.name, `%${tag}`));
    await db.delete(groups).where(like(groups.name, `%${tag}`));
    await db.delete(tags).where(like(tags.name, `%${tag}`));
    await db.delete(permissions).where(like(permissions.name, `%${tag}`));
    await db.delete(resources).where(like(resources.name, `%${tag}`));
    await db
      .delete(userAuthenticationMethods)
      .where(like(userAuthenticationMethods.providerId, `%-${tag}@example.test`));
    await db.delete(users).where(like(users.name, `% ${tag}`));
    await db.delete(users).where(inArray(users.id, cleanupUsers));
    await db.delete(projects).where(inArray(projects.id, cleanupProjects));
    await client.end();
  }, 60_000);

  describe('E1: users', () => {
    const K = FULL_COVERAGE_KEYS;

    it('exports each user once, under its importer key: no bare duplicate of an assigned user', () => {
      const keys = userKeys(e1 as never);
      expect(new Set(keys).size).toBe(keys.length);
      expect(JSON.stringify(e1.users)).not.toMatch(/cdm-user-/);
      expect(keys).toEqual(
        [
          `key:${K.users.ada}`,
          `key:${K.users.grace}`,
          `key:${K.users.bare}`,
          `key:${K.users.linked}`,
          // An e-mail user comes out keyed by its address until E5 writes `findBy: email`.
          `key:${emailOf('email-user')}`,
          `id:${byIdUserId}`,
        ].sort()
      );
      const ada = e1.users.find((u) => u.key.value === K.users.ada);
      expect(ada?.roles).toHaveLength(1);
      expect(ada?.apiKeys).toHaveLength(2);
    });

    it('keeps user keys stable across export, import and export (raw, not normalised)', () => {
      expect(userKeys(e2 as never)).toEqual(userKeys(e1 as never));
      expect(userKeys(e3 as never)).toEqual(userKeys(e1 as never));
    });

    it('creates no duplicate or orphan user across the cycle', async () => {
      // Five keyed users (ada, grace, bare, the e-mail user as a key, linked); the by-id user
      // is an existing account and is never recreated.
      const afterFirstImport = await usersImportedBy(projectB);
      expect(afterFirstImport).toEqual(
        [K.users.ada, K.users.grace, K.users.bare, K.users.linked, emailOf('email-user')].sort()
      );
      // A's own users are untouched by the later imports.
      expect(await usersImportedBy(projectA)).toEqual(
        [K.users.ada, K.users.grace, K.users.bare, emailOf('email-user')].sort()
      );
    });

    it('names a user matched through grantUserId by its key, not by id (membership marker)', () => {
      expect(
        e1.users.some((u) => u.key.findBy === CdmFindBy.Id && u.key.value === linkedUserId)
      ).toBe(false);
      expect(e1.users.some((u) => u.key.value === K.users.linked)).toBe(true);
    });

    it('never names a soft-deleted user', async () => {
      const projectC = await createProject('deleted');
      await importInto(projectC, fullCoverageCdm(fixtureOptions()));
      const before = await exportOf(projectC);
      expect(before.users.some((u) => u.key.value === K.users.ada)).toBe(true);

      const [deleted] = await db
        .update(users)
        .set({ deletedAt: new Date() })
        .where(
          and(
            sql`${users.metadata} -> 'cdmImport' ->> 'projectId' = ${projectC}`,
            sql`${users.metadata} -> 'cdmImport' ->> 'externalKey' = ${K.users.ada}`
          )
        )
        .returning({ id: users.id });
      const after = await exportOf(projectC);

      // Neither by key nor by id (an import refuses a soft-deleted id).
      expect(after.users.some((u) => u.key.value === K.users.ada)).toBe(false);
      expect(after.users.some((u) => u.key.value === deleted.id)).toBe(false);
      expect(after.users.length).toBe(before.users.length - 1);
    });

    it('exports equal users, normalised, across the cycle', () => {
      expect(normaliseCdmExport(e2, ['users'])).toEqual(normaliseCdmExport(e1, ['users']));
      expect(normaliseCdmExport(e3, ['users'])).toEqual(normaliseCdmExport(e2, ['users']));
    });
  });

  describe('E1: permissions', () => {
    it('exports permission metadata without groups, tags or primaryTag copies', () => {
      for (const doc of [e1, e2, e3]) {
        for (const p of doc.permissions) {
          const md = (p.metadata ?? {}) as Record<string, unknown>;
          expect(md).not.toHaveProperty('groups');
          expect(md).not.toHaveProperty('tags');
          expect(md).not.toHaveProperty('primaryTag');
        }
      }
    });

    it('stores no such copies in the permission rows an import writes', async () => {
      const rows = await db
        .select({ metadata: permissions.metadata })
        .from(permissions)
        .where(like(permissions.name, `Docs:%${tag}`));
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        const source = ((row.metadata as Record<string, unknown>).cdmSource ?? {}) as Record<
          string,
          unknown
        >;
        expect(source).not.toHaveProperty('groups');
        expect(source).not.toHaveProperty('tags');
        expect(source).not.toHaveProperty('primaryTag');
      }
    });

    it('cleans rows an earlier import wrote: stale tag and group copies do not come out', async () => {
      const projectC = await createProject('stale');
      await importInto(projectC, fullCoverageCdm(fixtureOptions()));
      const staleCopy = { groups: ['gone-group'], tags: ['gone-tag'], primaryTag: 'gone-tag' };
      const linked = await db
        .select({ id: projectPermissions.permissionId })
        .from(projectPermissions)
        .where(eq(projectPermissions.projectId, projectC));
      for (const { id } of linked) {
        await db
          .update(permissions)
          .set({
            metadata: sql`jsonb_set(${permissions.metadata}, '{cdmSource}', coalesce(${permissions.metadata} -> 'cdmSource', '{}'::jsonb) || ${JSON.stringify(staleCopy)}::jsonb)`,
          })
          .where(eq(permissions.id, id));
      }

      const exported = await exportOf(projectC);
      const tagKeys = new Set(exported.tags.map((t) => t.key));

      for (const p of exported.permissions) {
        expect(JSON.stringify(p.metadata ?? {})).not.toContain('gone-');
        for (const t of p.tags ?? []) expect(tagKeys.has(t)).toBe(true);
        expect(p.groups ?? []).not.toContain('gone-group');
      }
      // And the cleaned export imports again.
      await importInto(await createProject('stale-import'), asReplaceImport(exported));
    });

    it('exports equal permissions, normalised, across the cycle', () => {
      expect(normaliseCdmExport(e2, ['permissions'])).toEqual(
        normaliseCdmExport(e1, ['permissions'])
      );
      expect(normaliseCdmExport(e3, ['permissions'])).toEqual(
        normaliseCdmExport(e2, ['permissions'])
      );
    });
  });

  describe('E2: stable keys and role groups', () => {
    const K = FULL_COVERAGE_KEYS;
    const keysOf = (rows: { key: string }[]) => rows.map((r) => r.key).sort();

    it('[E2] tag keys survive a replace round trip', () => {
      expect(keysOf(e1.tags)).toEqual(Object.values(K.tags).sort());
      expect(keysOf(e2.tags)).toEqual(keysOf(e1.tags));
      expect(keysOf(e3.tags)).toEqual(keysOf(e1.tags));
    });

    it('[E2] resource and permission keys survive a replace round trip', () => {
      for (const next of [e2, e3]) {
        expect(keysOf(next.resources)).toEqual(keysOf(e1.resources));
        expect(keysOf(next.permissions)).toEqual(keysOf(e1.permissions));
      }
      // Rows the document named keep its keys; a catalog row (made outside CDM) has a generated one.
      expect(keysOf(e1.resources)).toEqual(expect.arrayContaining(['res-docs', 'res-billing']));
      expect(keysOf(e1.permissions)).toEqual(
        expect.arrayContaining(['perm-docs-read', 'perm-docs-write', 'perm-billing-read'])
      );
    });

    it('[E2] references to tags, resources and permissions use those keys', () => {
      const tagKeys = new Set(keysOf(e2.tags));
      const permissionKeys = new Set(keysOf(e2.permissions));
      const resourceKeys = new Set(keysOf(e2.resources));
      const refsOf = (entries: { tags?: string[] | null }[]) =>
        entries.flatMap((entry) => entry.tags ?? []);
      for (const tagKey of [
        ...refsOf(e2.roles),
        ...refsOf(e2.groups),
        ...refsOf(e2.users),
        ...refsOf(e2.resources),
        ...refsOf(e2.permissions),
      ]) {
        expect(tagKeys.has(tagKey)).toBe(true);
      }
      for (const permission of e2.permissions) {
        expect(resourceKeys.has(permission.resource)).toBe(true);
      }
      for (const entry of [...e2.roles, ...e2.groups]) {
        for (const ref of entry.permissions ?? []) {
          // `permissionKey`, or `slug:action` for a row the document does not declare.
          expect(permissionKeys.has(ref) || ref.includes(':')).toBe(true);
        }
      }
      const editorPermissions = e2.roles.find((r) => r.key === K.roles.editor)?.permissions;
      expect(editorPermissions).toEqual(
        expect.arrayContaining(['perm-docs-read', 'perm-docs-write'])
      );
      const ada = e2.users.find((u) => u.name.startsWith('Ada'));
      expect(ada?.permissions).toEqual(['perm-billing-read']);
      expect(ada?.tags).toEqual([K.tags.gamma]);
    });

    it('[E2] a role linked to two groups exports both links', () => {
      const uiRole = e1.roles.find((r) => r.name.startsWith('Ui role'));
      expect(uiRole?.groups).toHaveLength(2);
      const groupNames = (uiRole?.groups ?? []).map(
        (key) => e1.groups.find((g) => g.key === key)?.name
      );
      expect(groupNames.every((n) => n?.startsWith('Ui group'))).toBe(true);
      // Sorted by group key, and the same after a cycle.
      expect(uiRole?.groups).toEqual([...(uiRole?.groups ?? [])].sort());
      const again = e3.roles.find((r) => r.name.startsWith('Ui role'));
      expect(again?.groups).toEqual(uiRole?.groups);
    });

    it('[E2] a role keeps its document group key and the group is not duplicated', () => {
      for (const next of [e1, e2, e3]) {
        expect(next.groups.map((g) => g.key)).toContain(K.groups.support);
        expect(next.roles.find((r) => r.key === K.roles.editor)?.groups).toEqual([
          K.groups.support,
        ]);
        expect(next.groups.filter((g) => g.name.startsWith('Support'))).toHaveLength(1);
      }
      expect(keysOf(e2.groups)).toEqual(keysOf(e1.groups));
      expect(keysOf(e3.groups)).toEqual(keysOf(e1.groups));
    });

    it('[E2] a group keeps its own metadata and exports its cdmSource next to grantGroupId', () => {
      const support = e2.groups.find((g) => g.key === K.groups.support);
      expect(support?.metadata).toMatchObject({ tier: 1 });
      expect(support?.metadata).toHaveProperty('grantGroupId');
      expect(support?.searchable).toEqual({ team: 'support' });
      // The role's own metadata did not leak onto the group, as it did when the group was paired by role key.
      expect(support?.metadata).not.toHaveProperty('origin');
    });

    it('[E2] a group two roles name is created once and linked to each', async () => {
      const document = fullCoverageCdm(fixtureOptions());
      const shared = {
        ...document,
        roles: document.roles.map((r) =>
          r.key === K.roles.viewer ? { ...r, groups: [K.groups.support] } : r
        ),
      };
      const projectId = await createProject('shared-group');
      await importInto(projectId, shared);
      const exported = await exportOf(projectId);
      expect(exported.groups.filter((g) => g.key === K.groups.support)).toHaveLength(1);
      expect(exported.roles.find((r) => r.key === K.roles.viewer)?.groups).toEqual([
        K.groups.support,
      ]);
      expect(exported.roles.find((r) => r.key === K.roles.editor)?.groups).toEqual([
        K.groups.support,
      ]);
    });

    it('[E2] an unknown roles[].groups key is refused, naming the position', async () => {
      const document = fullCoverageCdm(fixtureOptions());
      const broken = {
        ...document,
        roles: document.roles.map((r, i) => (i === 1 ? { ...r, groups: ['g-nowhere'] } : r)),
      };
      await expect(importInto(await createProject('unknown-group'), broken)).rejects.toThrow(
        /roles\[1\]\.groups\[0\].*g-nowhere/
      );
    });

    it('[E2] a role keeps a rename-proof generated key, and a renamed tag keeps its key', async () => {
      const projectId = await seedProject('rename');
      const before = await exportOf(projectId);
      await db
        .update(tags)
        .set({ name: `Renamed ${tag}`, color: 'purple' })
        .where(
          inArray(
            tags.id,
            before.tags.map((t) => (t.metadata as { grantTagId: string }).grantTagId)
          )
        );
      const after = await exportOf(projectId);
      expect(keysOf(after.tags)).toEqual(keysOf(before.tags));
      const ui = (doc: ExportedDoc) => doc.roles.find((r) => r.name.startsWith('Ui role'))?.key;
      await db
        .update(roles)
        .set({ name: `Ui renamed ${tag}` })
        .where(like(roles.name, `Ui role rename ${tag}`));
      const renamed = await exportOf(projectId);
      expect(renamed.roles.find((r) => r.name.startsWith('Ui renamed'))?.key).toBe(ui(before));
    });
  });

  describe('E3: merge by key, adoption, duplicates', () => {
    const K = FULL_COVERAGE_KEYS;

    /** Live rows the project owns, by kind, and the links between them: what a merge must not grow. */
    async function rowCounts(projectId: string) {
      const count = async (query: Promise<{ n: number }[]>) => (await query)[0].n;
      const n = sql<number>`count(*)::int`;
      return {
        roles: await count(
          db
            .select({ n })
            .from(projectRoles)
            .innerJoin(roles, eq(roles.id, projectRoles.roleId))
            .where(
              and(
                eq(projectRoles.projectId, projectId),
                isNull(projectRoles.deletedAt),
                isNull(roles.deletedAt)
              )
            )
        ),
        groups: await count(
          db
            .select({ n })
            .from(projectGroups)
            .innerJoin(groups, eq(groups.id, projectGroups.groupId))
            .where(
              and(
                eq(projectGroups.projectId, projectId),
                isNull(projectGroups.deletedAt),
                isNull(groups.deletedAt)
              )
            )
        ),
        tags: await count(
          db
            .select({ n })
            .from(projectTags)
            .innerJoin(tags, eq(tags.id, projectTags.tagId))
            .where(
              and(
                eq(projectTags.projectId, projectId),
                isNull(projectTags.deletedAt),
                isNull(tags.deletedAt)
              )
            )
        ),
        resources: await count(
          db
            .select({ n })
            .from(projectResources)
            .innerJoin(resources, eq(resources.id, projectResources.resourceId))
            .where(
              and(
                eq(projectResources.projectId, projectId),
                isNull(projectResources.deletedAt),
                isNull(resources.deletedAt)
              )
            )
        ),
        permissions: await count(
          db
            .select({ n })
            .from(projectPermissions)
            .innerJoin(permissions, eq(permissions.id, projectPermissions.permissionId))
            .where(
              and(
                eq(projectPermissions.projectId, projectId),
                isNull(projectPermissions.deletedAt),
                isNull(permissions.deletedAt)
              )
            )
        ),
        roleGroups: await count(
          db
            .select({ n })
            .from(roleGroups)
            .innerJoin(projectRoles, eq(projectRoles.roleId, roleGroups.roleId))
            .where(
              and(
                eq(projectRoles.projectId, projectId),
                isNull(projectRoles.deletedAt),
                isNull(roleGroups.deletedAt)
              )
            )
        ),
        roleTags: await count(
          db
            .select({ n })
            .from(roleTags)
            .innerJoin(projectRoles, eq(projectRoles.roleId, roleTags.roleId))
            .where(
              and(
                eq(projectRoles.projectId, projectId),
                isNull(projectRoles.deletedAt),
                isNull(roleTags.deletedAt)
              )
            )
        ),
        groupPermissions: await count(
          db
            .select({ n })
            .from(groupPermissions)
            .innerJoin(projectGroups, eq(projectGroups.groupId, groupPermissions.groupId))
            .where(
              and(
                eq(projectGroups.projectId, projectId),
                isNull(projectGroups.deletedAt),
                isNull(groupPermissions.deletedAt)
              )
            )
        ),
        projectUsers: await count(
          db
            .select({ n })
            .from(projectUsers)
            .where(and(eq(projectUsers.projectId, projectId), isNull(projectUsers.deletedAt)))
        ),
        apiKeys: await count(
          db
            .select({ n })
            .from(projectUserApiKeys)
            .where(
              and(eq(projectUserApiKeys.projectId, projectId), isNull(projectUserApiKeys.deletedAt))
            )
        ),
      };
    }

    const asMerge = (exported: unknown, onConflict?: CdmOnConflict): CdmDocumentInput => ({
      ...asReplaceImport(exported),
      mode: onConflict ? { ...mergeMode, onConflict } : mergeMode,
    });
    /** A first merge writes the exported Grant ids into each row's cdmSource; later ones are no-ops. */
    const settle = async (projectId: string) => {
      await importInto(projectId, asMerge(await exportOf(projectId)));
      return exportOf(projectId);
    };
    const updatedCounters = (r: Awaited<ReturnType<typeof importInto>>) => [
      r.rolesUpdated,
      r.groupsUpdated,
      r.tagsUpdated,
      r.resourcesUpdated,
      r.permissionsUpdated,
      r.projectUserApiKeysUpdated,
    ];

    it('merges an export into its own project, twice: no row appears, the export stays identical', async () => {
      const projectId = await seedProject('merge-twice');
      const own = await exportOf(projectId);
      const before = await rowCounts(projectId);

      const first = await importInto(projectId, asMerge(own));
      const afterFirst = await rowCounts(projectId);
      const exportAfterFirst = await exportOf(projectId);
      const second = await importInto(projectId, asMerge(exportAfterFirst));
      const afterSecond = await rowCounts(projectId);
      const exportAfterSecond = await exportOf(projectId);

      expect(afterFirst).toEqual(before);
      expect(afterSecond).toEqual(before);
      for (const r of [first, second]) {
        expect([r.rolesCreated, r.groupsCreated, r.tagsCreated, r.resourcesCreated]).toEqual([
          0, 0, 0, 0,
        ]);
        expect([r.permissionsCreated, r.projectUserApiKeysCreated, r.usersCreated]).toEqual([
          0, 0, 0,
        ]);
        expect([r.roleGroupsLinked, r.roleTagsLinked, r.groupTagsLinked, r.userTagsLinked]).toEqual(
          [0, 0, 0, 0]
        );
      }
      // Nothing is rewritten the second time: every row already says what the document says.
      expect(updatedCounters(second)).toEqual([0, 0, 0, 0, 0, 0]);
      expect(normaliseCdmExport(exportAfterSecond)).toEqual(normaliseCdmExport(exportAfterFirst));
      expect(normaliseCdmExport(exportAfterFirst)).toEqual(normaliseCdmExport(own));
      // (The bare user's "skipped" notice is the user step's own and is not about keys.)
      expect(second.warnings.filter((w) => !w.startsWith('userAssignments:'))).toEqual([]);
    });

    it('adopts the rows made outside CDM on a merge: marked, not copied', async () => {
      const projectId = await seedProject('merge-adopt');
      const own = await exportOf(projectId);
      const uiRole = await db
        .select({ id: roles.id, metadata: roles.metadata })
        .from(roles)
        .where(like(roles.name, `Ui role merge-adopt ${tag}`));
      expect(uiRole).toHaveLength(1);
      expect(uiRole[0].metadata).not.toHaveProperty('cdmImport');

      const result = await importInto(projectId, asMerge(own));
      // The role and its two groups were matched by their generated keys, and marked.
      expect(result.rolesUpdated).toBeGreaterThanOrEqual(1);
      expect(result.groupsUpdated).toBeGreaterThanOrEqual(2);
      const [marked] = await db
        .select({ id: roles.id, metadata: roles.metadata })
        .from(roles)
        .where(eq(roles.id, uiRole[0].id));
      expect(marked.metadata).toMatchObject({
        cdmImport: {
          projectId,
          kind: 'role',
          externalKey: buildExternalKey('role', uiRole[0].id),
        },
      });
    });

    it('updates a matched row in place when the document changed its name, condition or tag', async () => {
      const projectId = await seedProject('merge-edit');
      const own = await settle(projectId);
      const ids = async () => ({
        roles: (
          await db
            .select({ id: roles.id })
            .from(roles)
            .where(like(roles.name, `%Editor%${tag}`))
        )
          .map((r) => r.id)
          .sort(),
        tags: (
          await db
            .select({ id: tags.id })
            .from(tags)
            .where(like(tags.name, `Alpha%${tag}`))
        )
          .map((r) => r.id)
          .sort(),
      });
      const idsBefore = await ids();
      const before = await rowCounts(projectId);

      const doc = asMerge(own);
      const editor = doc.roles.find((r) => r.key === K.roles.editor)!;
      editor.name = `Editor edited ${tag}`;
      editor.description = 'Edits more documents';
      const alpha = doc.tags!.find((t) => t.key === K.tags.alpha)!;
      alpha.name = `Alpha edited ${tag}`;
      alpha.color = 'orange';
      const write = doc.permissions!.find((p) => p.key === 'perm-docs-write')!;
      write.condition = { StringEquals: { 'metadata.department': 'engineering' } };
      const support = doc.groups!.find((g) => g.key === K.groups.support)!;
      support.name = `Support edited ${tag}`;
      editor.primaryTag = K.tags.alpha;

      const result = await importInto(projectId, doc);
      expect(result.rolesUpdated).toBe(1);
      expect(result.tagsUpdated).toBe(1);
      expect(result.permissionsUpdated).toBe(1);
      expect(result.groupsUpdated).toBe(1);
      expect([
        result.rolesCreated,
        result.groupsCreated,
        result.tagsCreated,
        result.permissionsCreated,
      ]).toEqual([0, 0, 0, 0]);
      expect(await rowCounts(projectId)).toEqual(before);
      expect(await ids()).toEqual(idsBefore);

      const after = await exportOf(projectId);
      const role = after.roles.find((r) => r.key === K.roles.editor)!;
      expect(role.name).toBe(`Editor edited ${tag}`);
      expect(role.description).toBe('Edits more documents');
      expect(role.primaryTag).toBe(K.tags.alpha);
      expect(after.tags.find((t) => t.key === K.tags.alpha)).toMatchObject({
        name: `Alpha edited ${tag}`,
        color: 'orange',
      });
      expect(after.permissions.find((p) => p.key === 'perm-docs-write')?.condition).toEqual({
        StringEquals: { 'metadata.department': 'engineering' },
      });
      expect(after.groups.find((g) => g.key === K.groups.support)?.name).toBe(
        `Support edited ${tag}`
      );
    });

    it('leaves the links the document dropped: a merge is additive', async () => {
      const projectId = await seedProject('merge-additive');
      const own = await exportOf(projectId);
      const before = await rowCounts(projectId);

      const doc = asMerge(own);
      const editor = doc.roles.find((r) => r.key === K.roles.editor)!;
      expect(editor.groups?.length).toBeGreaterThan(0);
      expect(editor.tags?.length).toBeGreaterThan(1);
      // The document no longer lists the editor's group, its tags, or its direct permissions.
      editor.groups = [];
      editor.tags = [];
      editor.primaryTag = null;
      editor.permissions = [];
      const support = doc.groups!.find((g) => g.key === K.groups.support)!;
      support.permissions = [];
      support.tags = [];

      await importInto(projectId, doc);
      expect(await rowCounts(projectId)).toEqual(before);
      const after = await exportOf(projectId);
      expect(normaliseCdmExport(after, ['roles', 'groups'])).toEqual(
        normaliseCdmExport(own, ['roles', 'groups'])
      );
    });

    it('adds the link a merge document lists and the row lacks', async () => {
      const projectId = await seedProject('merge-add-link');
      const own = await exportOf(projectId);
      const doc = asMerge(own);
      const viewer = doc.roles.find((r) => r.key === K.roles.viewer)!;
      viewer.tags = [K.tags.gamma];
      viewer.primaryTag = K.tags.gamma;
      const before = await rowCounts(projectId);

      const result = await importInto(projectId, doc);
      expect(result.roleTagsLinked).toBe(1);
      expect(await rowCounts(projectId)).toEqual({ ...before, roleTags: before.roleTags + 1 });
      const after = await exportOf(projectId);
      expect(after.roles.find((r) => r.key === K.roles.viewer)?.tags).toEqual([K.tags.gamma]);
    });

    describe('mode.onConflict on a merge', () => {
      it('update (the default, also when omitted) rewrites the matched rows', async () => {
        const projectId = await seedProject('conflict-update');
        const own = await settle(projectId);
        for (const onConflict of [undefined, CdmOnConflict.Update]) {
          const doc = asMerge(own, onConflict);
          doc.roles.find((r) => r.key === K.roles.viewer)!.name =
            `Viewer ${onConflict ?? 'omitted'} ${tag}`;
          const result = await importInto(projectId, doc);
          expect(result.rolesUpdated).toBe(1);
        }
      });

      it('skip leaves every matched row as it is, and still resolves the keys', async () => {
        const projectId = await seedProject('conflict-skip');
        const own = await settle(projectId);
        const doc = asMerge(own, CdmOnConflict.Skip);
        doc.roles.find((r) => r.key === K.roles.viewer)!.name = `Viewer skipped ${tag}`;
        doc.tags!.find((t) => t.key === K.tags.alpha)!.name = `Alpha skipped ${tag}`;
        doc.permissions!.find((p) => p.key === 'perm-docs-write')!.name =
          `Docs:write skipped ${tag}`;
        const before = await rowCounts(projectId);

        const result = await importInto(projectId, doc);
        expect(updatedCounters(result)).toEqual([0, 0, 0, 0, 0, 0]);
        expect(await rowCounts(projectId)).toEqual(before);
        const after = await exportOf(projectId);
        expect(after.roles.find((r) => r.key === K.roles.viewer)?.name).toBe(`Viewer ${tag}`);
        expect(after.tags.find((t) => t.key === K.tags.alpha)?.name).toBe(`Alpha ${tag}`);
      });

      it('fail refuses the import at the first key that names a row, and writes nothing', async () => {
        const projectId = await seedProject('conflict-fail');
        const own = await exportOf(projectId);
        const before = await rowCounts(projectId);
        await expect(importInto(projectId, asMerge(own, CdmOnConflict.Fail))).rejects.toThrow(
          /already exists in the project and mode\.onConflict is fail/
        );
        expect(await rowCounts(projectId)).toEqual(before);
      });

      it('fail passes when no key names a row of the project', async () => {
        const result = await importInto(
          await createProject('conflict-fail-empty'),
          asMerge(await exportOf(projectA), CdmOnConflict.Fail)
        );
        expect(result.rolesCreated).toBeGreaterThan(0);
        expect(result.rolesUpdated).toBe(0);
      });

      it('a replace ignores it: it rebuilds what the document names', async () => {
        const projectId = await seedProject('conflict-replace');
        const own = await exportOf(projectId);
        const result = await importInto(projectId, {
          ...asReplaceImport(own),
          mode: { ...replaceMode(true), onConflict: CdmOnConflict.Fail },
        });
        expect(result.rolesCreated).toBeGreaterThan(0);
      });
    });

    it('matches the oldest of several rows with one key, warns with kind and count, deletes nothing', async () => {
      const projectId = await seedProject('duplicates');
      const own = await exportOf(projectId);
      const [original] = await db
        .select({ id: roles.id, metadata: roles.metadata })
        .from(roles)
        .innerJoin(projectRoles, eq(projectRoles.roleId, roles.id))
        .where(
          and(
            eq(projectRoles.projectId, projectId),
            sql`${roles.metadata} -> 'cdmImport' ->> 'externalKey' = ${K.roles.viewer}`
          )
        );
      // What an earlier merge left: a second, later row with the same marker, linked to the project.
      const [copy] = await db
        .insert(roles)
        .values({ name: `Viewer copy ${tag}`, metadata: original.metadata })
        .returning({ id: roles.id });
      await db.insert(projectRoles).values({ projectId, roleId: copy.id });
      const before = await rowCounts(projectId);

      const doc = asMerge(own);
      doc.roles.find((r) => r.key === K.roles.viewer)!.name = `Viewer renamed ${tag}`;
      const result = await importInto(projectId, doc);

      const warning = result.warnings.find((w) => w.startsWith('roles:'));
      expect(warning).toContain('1 duplicate row(s) for 1 key(s)');
      for (const secret of [K.roles.viewer, `Viewer`, original.id, copy.id, tag]) {
        expect(result.warnings.join('\n')).not.toContain(secret);
      }
      expect(await rowCounts(projectId)).toEqual(before);
      const names = await db
        .select({ id: roles.id, name: roles.name, deletedAt: roles.deletedAt })
        .from(roles)
        .where(inArray(roles.id, [original.id, copy.id]));
      expect(names.find((r) => r.id === original.id)?.name).toBe(`Viewer renamed ${tag}`);
      expect(names.find((r) => r.id === copy.id)?.name).toBe(`Viewer copy ${tag}`);
      expect(names.every((r) => r.deletedAt == null)).toBe(true);
    });

    it('a replace of an export that has rows made outside CDM ends with one row per key', async () => {
      const projectId = await seedProject('replace-once');
      const own = await exportOf(projectId);
      const before = await rowCounts(projectId);
      await importInto(projectId, asReplaceImport(own));
      const after = await exportOf(projectId);

      for (const section of [after.roles, after.groups, after.tags]) {
        const keys = section.map((r) => r.key);
        expect(new Set(keys).size).toBe(keys.length);
      }
      expect(await rowCounts(projectId)).toEqual(before);
      const uiRoles = await db
        .select({ id: roles.id })
        .from(roles)
        .where(like(roles.name, `%replace-once ${tag}`));
      expect(uiRoles).toHaveLength(1);
      const uiGroups = await db
        .select({ id: groups.id })
        .from(groups)
        .where(like(groups.name, `Ui group % replace-once ${tag}`));
      expect(uiGroups).toHaveLength(2);
      // The adopted role keeps both of its groups.
      const linked = await db
        .select({ groupId: roleGroups.groupId })
        .from(roleGroups)
        .where(and(eq(roleGroups.roleId, uiRoles[0].id), isNull(roleGroups.deletedAt)));
      expect(linked).toHaveLength(2);
    });

    it('a replace tears down only marked rows: an unmarked row the document does not name stays', async () => {
      const projectId = await seedProject('replace-keeps');
      const own = await exportOf(projectId);
      const added = await addRowsOutsideCdm(projectId, 'later-ui');

      await importInto(projectId, asReplaceImport(own));

      const [role] = await db.select().from(roles).where(eq(roles.id, added.roleId));
      expect(role.deletedAt).toBeNull();
      expect(role.metadata).not.toHaveProperty('cdmImport');
      const groupRows = await db.select().from(groups).where(inArray(groups.id, added.groupIds));
      expect(groupRows.every((g) => g.deletedAt == null)).toBe(true);
      const [link] = await db
        .select({ deletedAt: projectRoles.deletedAt })
        .from(projectRoles)
        .where(and(eq(projectRoles.projectId, projectId), eq(projectRoles.roleId, added.roleId)));
      expect(link.deletedAt).toBeNull();
    });

    it('adopts only rows of its own project: another project keeps its role, the import creates a copy', async () => {
      // `e1` names project A's role made outside CDM by its generated key; B never adopted it.
      const aRoles = await db
        .select({ id: roles.id, metadata: roles.metadata, name: roles.name })
        .from(roles)
        .innerJoin(projectRoles, eq(projectRoles.roleId, roles.id))
        .where(and(eq(projectRoles.projectId, projectA), like(roles.name, `Ui role a ${tag}`)));
      expect(aRoles).toHaveLength(1);
      expect(aRoles[0].metadata).not.toHaveProperty('cdmImport');
      const key = buildExternalKey('role', aRoles[0].id);
      expect(e1.roles.some((r) => r.key === key)).toBe(true);
      const inB = await db
        .select({ id: roles.id })
        .from(roles)
        .innerJoin(projectRoles, eq(projectRoles.roleId, roles.id))
        .where(
          and(
            eq(projectRoles.projectId, projectB),
            isNull(projectRoles.deletedAt),
            like(roles.name, `Ui role a ${tag}`)
          )
        );
      expect(inB).toHaveLength(1);
      expect(inB[0].id).not.toBe(aRoles[0].id);
    });
  });

  describe('E3b: exports from Grant 1.32 and earlier', () => {
    /** The document of an export from 1.32.0: every user also listed as a bare generated duplicate. */
    function withLegacyDuplicates(document: CdmDocumentInput): {
      document: CdmDocumentInput;
      legacyCount: number;
    } {
      const legacy = document.users.map((u, i) => ({
        key: {
          value: buildExternalKey('user', `legacy-${tag}-${i}`, u.name),
          findBy: CdmFindBy.Key,
        },
        name: u.name,
        roles: [],
        groups: [],
        permissions: [],
        tags: [],
        primaryTag: null,
        apiKeys: [],
        metadata: { grantUserId: crypto.randomUUID() },
      })) as unknown as CdmDocumentInput['users'];
      return {
        document: { ...document, users: [...document.users, ...legacy] },
        legacyCount: legacy.length,
      };
    }

    it('skips the legacy entries: no extra users, one counted warning, a second import is a no-op', async () => {
      const base = asReplaceImport(e1);
      const { document, legacyCount } = withLegacyDuplicates(base);
      expect(legacyCount).toBe(base.users.length);

      const plain = await createProject('legacy-plain');
      const plainResult = await importInto(plain, base);
      const plainUsers = await usersImportedBy(plain);

      const legacyProject = await createProject('legacy-dups');
      const first = await importInto(legacyProject, document);

      expect(first.usersSkippedLegacyExportEntry).toBe(legacyCount);
      expect(first.usersCreated).toBe(plainResult.usersCreated);
      expect(await usersImportedBy(legacyProject)).toEqual(plainUsers);
      const aggregated = first.warnings.filter((w) => w.includes('older export'));
      expect(aggregated).toEqual([
        `users: ${legacyCount} entries from an older export (generated key, no assignments) were skipped`,
      ]);
      // Only what the document's real entries cause: no warning per legacy entry.
      expect(first.warnings.filter((w) => w.includes('roleTemplateKeys'))).toHaveLength(
        plainResult.warnings.filter((w) => w.includes('roleTemplateKeys')).length
      );
      expect(first.warnings).toHaveLength(plainResult.warnings.length + 1);
      expect(first.warnings.join('\n')).not.toMatch(/cdm-user-/);

      const second = await importInto(legacyProject, document);
      expect(second.usersCreated).toBe(0);
      expect(second.usersSkippedLegacyExportEntry).toBe(legacyCount);
      expect(await usersImportedBy(legacyProject)).toEqual(plainUsers);

      // The real, assigned users come out exactly as without the duplicates.
      const exported = await exportOf(legacyProject);
      expect(JSON.stringify(exported.users)).not.toMatch(/cdm-user-/);
      expect(normaliseCdmExport(exported, ['users'])).toEqual(
        normaliseCdmExport(await exportOf(plain), ['users'])
      );
    });
  });

  describe('later slices (each flips its own case from it.fails to it)', () => {
    it('[E3] merge of an export into its own project changes no counts', async () => {
      const projectC = await seedProject('merge');
      const own = await exportOf(projectC);
      const result = await importInto(projectC, {
        ...asReplaceImport(own),
        mode: mergeMode,
      });
      expect(result.rolesCreated).toBe(0);
      expect(result.groupsCreated).toBe(0);
      expect(result.tagsCreated).toBe(0);
      expect(result.resourcesCreated).toBe(0);
      expect(result.permissionsCreated).toBe(0);
      expect(result.projectUserApiKeysCreated).toBe(0);
    });

    it('[E3] replace import of an export does not copy the roles made outside CDM', async () => {
      const projectC = await seedProject('replace-copy');
      const own = await exportOf(projectC);
      await importInto(projectC, asReplaceImport(own));
      const named = await db
        .select({ roleId: projectRoles.roleId })
        .from(projectRoles)
        .innerJoin(roles, eq(roles.id, projectRoles.roleId))
        .where(
          and(
            eq(projectRoles.projectId, projectC),
            isNull(projectRoles.deletedAt),
            isNull(roles.deletedAt),
            like(roles.name, `%Ui role replace-copy ${tag}`)
          )
        );
      expect(named).toHaveLength(1);
    });

    it.fails('[E4] a foreign instance import binds catalog rows by slug', async () => {
      const foreign = JSON.parse(JSON.stringify(e1)) as CdmDocumentInput;
      const randomId = () => crypto.randomUUID();
      for (const section of [foreign.resources, foreign.permissions]) {
        for (const row of section ?? []) {
          const md = (row.metadata ?? {}) as Record<string, unknown>;
          if (md.grantResourceId) md.grantResourceId = randomId();
          if (md.grantPermissionId) md.grantPermissionId = randomId();
        }
      }
      await importInto(await createProject('foreign'), asReplaceImport(foreign));
    });

    it.fails('[E4] a partial export (roles only) imports into an empty project', async () => {
      const partial = await exportOf(projectA, ['roles']);
      await importInto(await createProject('partial-roles'), asReplaceImport(partial));
    });

    it.fails('[E4] a partial export (users only) imports into an empty project', async () => {
      const partial = await exportOf(projectA, ['users']);
      await importInto(await createProject('partial-users'), asReplaceImport(partial));
    });

    it.fails('[E5] an email user exports as findBy email', () => {
      expect(
        e1.users.some(
          (u) => u.key.findBy === CdmFindBy.Email && u.key.value === emailOf('email-user')
        )
      ).toBe(true);
    });
  });
});
