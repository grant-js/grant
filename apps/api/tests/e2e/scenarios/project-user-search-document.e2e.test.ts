/**
 * E2E: the project user list search follows the address writes.
 *
 * The project-scoped user list matches `project_users.search_document` only. The text
 * holds the user's addresses and names, so it must be rebuilt after create with an email,
 * set email, an identity link, and the self-service add and remove of an address.
 * Everything goes through the user list search (GraphQL `users` with `search`), the way the
 * console searches; addresses are synthetic. The project-scoped requests run under the
 * restricted database role (row-level security on `app.current_project_id`), so they rebuild
 * only their own project's row; the user's other memberships are rebuilt by the repair job
 * the writers enqueue after the commit.
 */
import {
  CreateMyUserAuthenticationMethodDocument,
  CreateUserDocument,
  DeleteMyUserAuthenticationMethodDocument,
  GetUsersListDocument,
  LinkProjectUserIdentityDocument,
  SetProjectUserEmailDocument,
  Tenant,
  UserAuthenticationMethodProvider,
} from '@grantjs/schema';
import { print } from 'graphql';
import { afterAll, describe, expect, it } from 'vitest';

import {
  addProjectUserForE2e,
  closeDbHelper,
  getOrganizationRoleIdByName,
  query,
} from '../helpers/db-tokens';
import { graphqlRequest } from '../helpers/graphql';
import { TestUser } from '../helpers/test-user';

interface IdBody {
  data?: { id: string };
}

afterAll(async () => {
  await closeDbHelper();
});

describe('Project user search follows address writes', () => {
  let owner: TestUser;
  let holder: TestUser;
  let org: { id: string; name: string; slug: string };
  let projectId: string;
  let otherProjectId: string;
  let stamp: string;
  let memberId: string;

  const scopeOf = (id: string) => ({ tenant: Tenant.OrganizationProject, id: `${org.id}:${id}` });

  const gql = <T>(
    document: Parameters<typeof print>[0],
    variables: Record<string, unknown>,
    token = owner.accessToken
  ) => graphqlRequest<T>({ query: print(document), accessToken: token, variables });

  /** Ids the project's user list search returns for `search`. */
  async function searchIds(project: string, search: string): Promise<string[]> {
    const res = await gql<{ users: { users: Array<{ id: string }> } }>(GetUsersListDocument, {
      scope: scopeOf(project),
      search,
      limit: 50,
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    return res.body.data!.users.users.map((u) => u.id);
  }

  async function rowUpdatedAt(project: string, userId: string): Promise<string> {
    const rows = await query<{ updated_at: string }>`
      SELECT updated_at::text AS updated_at FROM project_users
      WHERE project_id = ${project}::uuid AND user_id = ${userId}::uuid AND deleted_at IS NULL
    `;
    return rows[0].updated_at;
  }

  /** The invited member's global name is the local part of the invited address. */
  const holderName = () => holder.email.split('@')[0];

  async function userIdOf(email: string): Promise<string> {
    const rows = await query<{ user_id: string }>`
      SELECT user_id::text AS user_id FROM user_authentication_methods
      WHERE provider = 'email' AND provider_id = ${email.toLowerCase()} AND deleted_at IS NULL
    `;
    return rows[0].user_id;
  }

  it('Setup: organization, two projects, an organization member who can be linked', async () => {
    stamp = `${Date.now()}`;
    owner = await TestUser.create({ withOrgAccount: true });
    org = await owner.createOrganization('E2E Search Document Org');
    const first = await owner.tryCreateProject(org.id, 'E2E Search Document Project');
    expect(first.status).toBe(201);
    projectId = (first.body as IdBody).data!.id;
    const second = await owner.tryCreateProject(org.id, 'E2E Search Document Other');
    expect(second.status).toBe(201);
    otherProjectId = (second.body as IdBody).data!.id;

    const roleId = await getOrganizationRoleIdByName(org.id, 'roles.names.organizationViewer');
    expect(roleId).toBeTruthy();
    const email = `e2e-search-holder-${stamp}@test.grant.dev`;
    await owner.inviteMember(org.id, email, roleId!);
    holder = await TestUser.create({ email, withOrgAccount: true });
    await holder.acceptInvitation(org.id);
  });

  it('create with an email: the new user is found by the address', async () => {
    const address = `created-${stamp}@example.test`;
    const res = await gql<{ createUser: { id: string } }>(CreateUserDocument, {
      input: { name: 'E2E Search Created', scope: scopeOf(projectId), email: address },
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    memberId = res.body.data!.createUser.id;
    expect(await searchIds(projectId, address)).toContain(memberId);
  });

  it('set email: found by the new address, no longer by the replaced one', async () => {
    const replaced = `created-${stamp}@example.test`;
    const next = `replaced-${stamp}@example.test`;
    const res = await gql(SetProjectUserEmailDocument, {
      input: { userId: memberId, email: next, scope: scopeOf(projectId) },
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();

    expect(await searchIds(projectId, next)).toContain(memberId);
    expect(await searchIds(projectId, replaced)).not.toContain(memberId);
  });

  it("set email: the user's membership in a second project is rebuilt by the enqueued repair job", async () => {
    // A second membership of the same user, written without a rebuild. A project-scoped
    // request cannot see it (row-level security), so the request rebuilds only its own
    // project's row; the job enqueued after the commit rebuilds the other one. The e2e API
    // runs the node-cron adapter, which dispatches an enqueued job in-process, so the job
    // runs in this scenario and the row is polled until it is rebuilt.
    await addProjectUserForE2e(otherProjectId, memberId);
    const next = `second-${stamp}@example.test`;
    const otherText = async () =>
      (
        await query<{ search_document: string }>`
          SELECT search_document FROM project_users
          WHERE project_id = ${otherProjectId}::uuid AND user_id = ${memberId}::uuid AND deleted_at IS NULL
        `
      )[0].search_document;
    expect(await otherText()).toBe('');

    const res = await gql(SetProjectUserEmailDocument, {
      input: { userId: memberId, email: next, scope: scopeOf(projectId) },
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();

    expect(await searchIds(projectId, next)).toContain(memberId);
    await expect
      .poll(async () => (await otherText()).includes(next), { timeout: 15_000, interval: 250 })
      .toBe(true);
    expect(await searchIds(otherProjectId, next)).toContain(memberId);
  });

  it('set email with the same address does not rewrite the row', async () => {
    const before = await rowUpdatedAt(projectId, memberId);
    const res = await gql(SetProjectUserEmailDocument, {
      input: {
        userId: memberId,
        email: `second-${stamp}@example.test`,
        scope: scopeOf(projectId),
      },
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    expect(await rowUpdatedAt(projectId, memberId)).toBe(before);
  });

  it('link: the moved row is no longer found by the shell name, found by the holder name and address', async () => {
    const shellRes = await gql<{ createUser: { id: string } }>(CreateUserDocument, {
      input: { name: `Shellzork${stamp}`, scope: scopeOf(projectId) },
    });
    expect(shellRes.body.errors, JSON.stringify(shellRes.body.errors)).toBeUndefined();
    const shellId = shellRes.body.data!.createUser.id;
    expect(await searchIds(projectId, `Shellzork${stamp}`)).toContain(shellId);

    const holderId = await userIdOf(holder.email);
    const res = await gql<{ linkProjectUserIdentity: { id: string } }>(
      LinkProjectUserIdentityDocument,
      { input: { userId: shellId, email: holder.email, scope: scopeOf(projectId) } }
    );
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    expect(res.body.data!.linkProjectUserIdentity.id).toBe(holderId);

    expect(await searchIds(projectId, `Shellzork${stamp}`)).not.toContain(holderId);
    expect(await searchIds(projectId, holderName())).toContain(holderId);
    expect(await searchIds(projectId, holder.email)).toContain(holderId);
  });

  it('self-service remove and add of an address rebuild every membership of the user', async () => {
    const holderId = await userIdOf(holder.email);
    // A second membership, written without a rebuild: its text is the column default.
    await addProjectUserForE2e(otherProjectId, holderId);
    expect(await searchIds(otherProjectId, holder.email)).not.toContain(holderId);

    const methods = await query<{ id: string }>`
      SELECT id::text AS id FROM user_authentication_methods
      WHERE user_id = ${holderId}::uuid AND provider = 'email' AND deleted_at IS NULL
    `;
    // Like an OAuth-first user: a Google method (no address in its data) is primary, so the
    // address is not the last method and can be removed, and a new one can be added.
    await query`
      UPDATE user_authentication_methods SET is_primary = false WHERE id = ${methods[0].id}::uuid
    `;
    await query`
      INSERT INTO user_authentication_methods (user_id, provider, provider_id, provider_data, is_verified, is_primary)
      VALUES (${holderId}::uuid, 'google', ${`e2e-google-${stamp}`}, '{}'::jsonb, true, true)
    `;
    const removed = await gql(
      DeleteMyUserAuthenticationMethodDocument,
      { id: methods[0].id },
      holder.accessToken
    );
    expect(removed.body.errors, JSON.stringify(removed.body.errors)).toBeUndefined();
    // Both rows were rebuilt without the removed address; the name still matches.
    expect(await searchIds(projectId, holder.email)).not.toContain(holderId);
    expect(await searchIds(otherProjectId, holder.email)).not.toContain(holderId);
    expect(await searchIds(otherProjectId, holderName())).toContain(holderId);

    const address = `selfservice-${stamp}@example.test`;
    const created = await gql(
      CreateMyUserAuthenticationMethodDocument,
      {
        input: {
          provider: UserAuthenticationMethodProvider.Email,
          providerId: address,
          providerData: { action: 'connect', password: 'Xe9#mK2!vQ7z' },
        },
      },
      holder.accessToken
    );
    expect(created.body.errors, JSON.stringify(created.body.errors)).toBeUndefined();
    expect(await searchIds(projectId, address)).toContain(holderId);
    expect(await searchIds(otherProjectId, address)).toContain(holderId);
  });
});
