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
  groups,
  permissions,
  projectGroups,
  projectPermissions,
  projectResources,
  projectRoles,
  projects,
  projectUserApiKeys,
  projectUsers,
  resources,
  roleGroups,
  roles,
  schema,
  tags,
  userAuthenticationMethods,
  users,
} from '@grantjs/database';
import { CdmFindBy, type Scope, Tenant } from '@grantjs/schema';
import { and, eq, inArray, isNull, like, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import { parseCdmDocument, validateSyncInput } from '@/lib/cdm/cdm-document.schemas';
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

  describe('later slices (each flips its own case from it.fails to it)', () => {
    it.fails('[E3] merge of an export into its own project changes no counts', async () => {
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

    it.fails(
      '[E3] replace import of an export does not copy the roles made outside CDM',
      async () => {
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
      }
    );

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
