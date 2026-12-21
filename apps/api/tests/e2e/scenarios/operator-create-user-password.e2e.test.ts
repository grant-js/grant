/**
 * E2E: an optional project password on user create (GraphQL `createUser`, REST `POST /api/users`).
 *
 * The credential is written inside the create transaction through the same call as the
 * operator set-password write (`admin-set`). `ProjectUser:SetPassword` is required in addition
 * to `User:Create`: Dev may create a user but not give one a password, and a refused create
 * writes no user, membership or credential. The password never reaches a response, an event,
 * an audit row or a log; `project.user_password_set` carries ids and source only.
 */
import { CreateUserDocument, SetProjectUserEmailDocument, Tenant } from '@grantjs/schema';
import { print } from 'graphql';
import { afterAll, describe, expect, it } from 'vitest';

import { apiClient } from '../helpers/api-client';
import { containerLogsAvailable, readContainerLogs } from '../helpers/container-logs';
import { closeDbHelper, getOrganizationRoleIdByName, query } from '../helpers/db-tokens';
import { graphqlRequest } from '../helpers/graphql';
import { TestUser } from '../helpers/test-user';

/** Sentinels: none of these strings may appear anywhere but the credential row's hash input. */
const SENTINEL_PASSWORD = 'Sentinel-Passw0rd-Zq81!';
const REST_PASSWORD = 'Rest-Create-Passw0rd-4!';
const WEAK_PASSWORD = 'weak-sentinel-pw';

const ROLE_ADMIN = 'roles.names.organizationAdmin';
const ROLE_DEV = 'roles.names.organizationDev';

interface IdBody {
  data?: { id: string };
}

interface CredentialRow extends Record<string, unknown> {
  hash: string;
  source: string;
}

interface EventRow extends Record<string, unknown> {
  type: string;
  payload: { data?: { after?: Record<string, unknown> } & Record<string, unknown> };
}

afterAll(async () => {
  await closeDbHelper();
});

type GqlErrors = {
  body: { errors?: Array<{ message: string; extensions?: Record<string, unknown> }> };
};

function isForbidden(res: GqlErrors): boolean {
  return Boolean(
    res.body.errors?.some((e) => e.message === 'Forbidden' || e.extensions?.code === 'FORBIDDEN')
  );
}

describe('Operator create user with a password', () => {
  let owner: TestUser;
  let dev: TestUser;
  let org: { id: string; name: string; slug: string };
  let projectId: string;
  let uniqueStamp: string;

  const projectScope = () => ({ tenant: Tenant.OrganizationProject, id: `${org.id}:${projectId}` });

  const gqlCreate = (token: string, input: Record<string, unknown>) =>
    graphqlRequest<{ createUser?: { id: string } }>({
      query: print(CreateUserDocument),
      accessToken: token,
      variables: { input: { scope: projectScope(), ...input } },
    });

  async function credentialOf(userId: string): Promise<CredentialRow | undefined> {
    const rows = await query<CredentialRow>`
      SELECT hash, source
      FROM project_user_credentials
      WHERE project_id = ${projectId}::uuid AND user_id = ${userId}::uuid AND deleted_at IS NULL
    `;
    return rows[0];
  }

  async function userCountNamed(name: string): Promise<number> {
    const rows = await query<{ n: string }>`
      SELECT COUNT(*)::text AS n FROM users WHERE name = ${name} AND deleted_at IS NULL
    `;
    return Number(rows[0]?.n ?? 0);
  }

  async function eventsOf(userId: string): Promise<EventRow[]> {
    return query<EventRow>`
      SELECT type, payload FROM event_log
      WHERE subject_user_id = ${userId}::uuid
      ORDER BY sequence ASC
    `;
  }

  async function auditRowsOf(userId: string): Promise<unknown[]> {
    return query`
      SELECT a.action, a.old_values, a.new_values, a.metadata
      FROM project_user_credential_audit_logs a
      INNER JOIN project_user_credentials c ON c.id = a.project_user_credential_id
      WHERE c.user_id = ${userId}::uuid
    `;
  }

  it('Setup: org, project, roles', async () => {
    uniqueStamp = `${Date.now()}`;
    owner = await TestUser.create({ withOrgAccount: true });
    org = await owner.createOrganization('E2E Create Password Org');
    const projectRes = await owner.tryCreateProject(org.id, 'E2E Create Password Project');
    expect(projectRes.status).toBe(201);
    projectId = (projectRes.body as IdBody).data!.id;

    const devRoleId = await getOrganizationRoleIdByName(org.id, ROLE_DEV);
    const adminRoleId = await getOrganizationRoleIdByName(org.id, ROLE_ADMIN);
    expect(devRoleId && adminRoleId).toBeTruthy();
    const devEmail = `e2e-create-pw-dev-${uniqueStamp}@test.grant.dev`;
    await owner.inviteMember(org.id, devEmail, devRoleId!);
    dev = await TestUser.create({ email: devEmail, withOrgAccount: true });
    await dev.acceptInvitation(org.id);
  });

  it('the stack is fresh: the seeded Dev group does not hold ProjectUser:SetPassword', async () => {
    const rows = await query<{ n: string }>`
      SELECT count(*)::text AS n
      FROM role_groups rg
      INNER JOIN roles r ON r.id = rg.role_id AND r.deleted_at IS NULL AND r.name = ${ROLE_DEV}
      INNER JOIN organization_roles orl
        ON orl.role_id = r.id AND orl.deleted_at IS NULL AND orl.organization_id = ${org.id}::uuid
      INNER JOIN group_permissions gp ON gp.group_id = rg.group_id AND gp.deleted_at IS NULL
      INNER JOIN permissions p ON p.id = gp.permission_id AND p.deleted_at IS NULL
      WHERE rg.deleted_at IS NULL
        AND p.name = ${'permissions.names.ProjectUser.SetPassword'}
    `;
    expect(
      Number(rows[0]!.n),
      'an earlier scenario (operator-set-password) left a grant on the shared Dev group: run this file on a fresh stack'
    ).toBe(0);
  });

  it('GraphQL: Owner creates a user with a password; it is stored admin-set and never returned', async () => {
    const name = 'E2E Create Password Member';
    const res = await gqlCreate(owner.accessToken, { name, password: SENTINEL_PASSWORD });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    const id = res.body.data!.createUser!.id;
    expect(JSON.stringify(res.body)).not.toContain(SENTINEL_PASSWORD);

    const credential = await credentialOf(id);
    expect(credential?.source).toBe('admin-set');
    expect(credential?.hash).toMatch(/^\$2[aby]\$/);
    expect(credential?.hash).not.toContain(SENTINEL_PASSWORD);

    const events = await eventsOf(id);
    const passwordSet = events.filter((e) => e.type === 'project.user_password_set');
    expect(passwordSet).toHaveLength(1);
    expect(passwordSet[0]!.payload.data?.after).toEqual({
      projectId,
      userId: id,
      source: 'admin-set',
    });
    expect(events.some((e) => e.type === 'project.user_added')).toBe(true);
  });

  it('GraphQL: email and password together both land; either alone works', async () => {
    const email = `e2e-create-pw-both-${uniqueStamp}@test.grant.dev`;
    const both = await gqlCreate(owner.accessToken, {
      name: 'E2E Create Both',
      email,
      password: SENTINEL_PASSWORD,
    });
    expect(both.body.errors, JSON.stringify(both.body.errors)).toBeUndefined();
    const bothId = both.body.data!.createUser!.id;
    expect((await credentialOf(bothId))?.source).toBe('admin-set');
    const methods = await query<{ n: string }>`
      SELECT COUNT(*)::text AS n FROM user_authentication_methods
      WHERE user_id = ${bothId}::uuid AND provider = 'email' AND provider_id = ${email}
        AND deleted_at IS NULL
    `;
    expect(Number(methods[0]?.n)).toBe(1);

    const emailOnly = await gqlCreate(owner.accessToken, {
      name: 'E2E Create Email Only',
      email: `e2e-create-pw-email-${uniqueStamp}@test.grant.dev`,
    });
    expect(emailOnly.body.errors, JSON.stringify(emailOnly.body.errors)).toBeUndefined();
    expect(await credentialOf(emailOnly.body.data!.createUser!.id)).toBeUndefined();

    const neither = await gqlCreate(owner.accessToken, { name: 'E2E Create Neither' });
    expect(neither.body.errors, JSON.stringify(neither.body.errors)).toBeUndefined();
    expect(await credentialOf(neither.body.data!.createUser!.id)).toBeUndefined();
  });

  it('REST: POST /api/users with a password creates the credential', async () => {
    const res = await apiClient()
      .post('/api/users')
      .set('Authorization', owner.authHeader)
      .send({ name: 'E2E Create Rest Member', scope: projectScope(), password: REST_PASSWORD });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(JSON.stringify(res.body)).not.toContain(REST_PASSWORD);
    const id = (res.body as IdBody).data!.id;
    const credential = await credentialOf(id);
    expect(credential?.source).toBe('admin-set');
    expect(credential?.hash).not.toContain(REST_PASSWORD);
  });

  it('Dev has User:Create but not ProjectUser:SetPassword: refused (GraphQL and REST), nothing written', async () => {
    const gqlName = 'E2E Create Dev Denied Gql';
    const gql = await gqlCreate(dev.accessToken, { name: gqlName, password: SENTINEL_PASSWORD });
    expect(isForbidden(gql), JSON.stringify(gql.body)).toBe(true);
    expect(JSON.stringify(gql.body)).not.toContain(SENTINEL_PASSWORD);
    expect(await userCountNamed(gqlName)).toBe(0);

    const restName = 'E2E Create Dev Denied Rest';
    const rest = await apiClient()
      .post('/api/users')
      .set('Authorization', dev.authHeader)
      .send({ name: restName, scope: projectScope(), password: REST_PASSWORD });
    expect(rest.status).toBe(403);
    expect(JSON.stringify(rest.body)).not.toContain(REST_PASSWORD);
    expect(await userCountNamed(restName)).toBe(0);

    // The same actor can still create without a password.
    const plain = await gqlCreate(dev.accessToken, { name: 'E2E Create Dev Plain' });
    expect(plain.body.errors, JSON.stringify(plain.body.errors)).toBeUndefined();
  });

  it('refuses a body scope that differs from the authorized scope (organization headers, project body)', async () => {
    const name = 'E2E Create Scope Mismatch';
    const res = await apiClient()
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .set('Authorization', owner.authHeader)
      .set('x-scope-tenant', Tenant.Organization)
      .set('x-scope-id', org.id)
      .send({
        query: print(CreateUserDocument),
        variables: { input: { name, scope: projectScope(), password: SENTINEL_PASSWORD } },
      });
    expect(isForbidden({ body: res.body })).toBe(true);
    expect(await userCountNamed(name)).toBe(0);

    const rest = await apiClient()
      .post('/api/users')
      .set('Authorization', owner.authHeader)
      .set('x-scope-tenant', Tenant.Organization)
      .set('x-scope-id', org.id)
      .send({ name, scope: projectScope(), password: REST_PASSWORD });
    expect(rest.status).toBe(403);
    expect(await userCountNamed(name)).toBe(0);
  });

  it('refuses a password outside a project scope', async () => {
    const name = 'E2E Create Org Scope Password';
    const adminRoleId = await getOrganizationRoleIdByName(org.id, ROLE_ADMIN);
    const res = await graphqlRequest<{ createUser?: { id: string } }>({
      query: print(CreateUserDocument),
      accessToken: owner.accessToken,
      variables: {
        input: {
          name,
          scope: { tenant: Tenant.Organization, id: org.id },
          roleIds: [adminRoleId],
          password: SENTINEL_PASSWORD,
        },
      },
    });
    expect(res.body.data?.createUser).toBeFalsy();
    expect(res.body.errors?.length).toBeGreaterThan(0);
    expect(JSON.stringify(res.body)).not.toContain(SENTINEL_PASSWORD);
    expect(await userCountNamed(name)).toBe(0);
  });

  it('refuses a password the policy rejects without echoing it, and writes nothing', async () => {
    const name = 'E2E Create Weak Password';
    const gql = await gqlCreate(owner.accessToken, { name, password: WEAK_PASSWORD });
    expect(gql.body.data?.createUser).toBeFalsy();
    expect(gql.body.errors?.length).toBeGreaterThan(0);
    expect(JSON.stringify(gql.body)).not.toContain(WEAK_PASSWORD);
    expect(await userCountNamed(name)).toBe(0);

    const rest = await apiClient()
      .post('/api/users')
      .set('Authorization', owner.authHeader)
      .send({ name, scope: projectScope(), password: WEAK_PASSWORD });
    expect(rest.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(rest.body)).not.toContain(WEAK_PASSWORD);
    expect(await userCountNamed(name)).toBe(0);
  });

  it('an email conflict with a password rolls back the whole create and leaves no credential', async () => {
    const taken = `e2e-create-pw-taken-${uniqueStamp}@test.grant.dev`;
    // The holder is in a SECOND project, so the up-front member refusal does not apply and the
    // conflict is raised inside the transaction, after the user and membership were written.
    const secondProject = await owner.tryCreateProject(org.id, 'E2E Create Rollback Project');
    expect(secondProject.status).toBe(201);
    const secondProjectId = (secondProject.body as IdBody).data!.id;
    const holder = await graphqlRequest<{ createUser?: { id: string } }>({
      query: print(CreateUserDocument),
      accessToken: owner.accessToken,
      variables: {
        input: {
          name: 'E2E Create Holder',
          scope: { tenant: Tenant.OrganizationProject, id: `${org.id}:${secondProjectId}` },
          email: taken,
        },
      },
    });
    expect(holder.body.errors, JSON.stringify(holder.body.errors)).toBeUndefined();

    const name = 'E2E Create Conflict Loser';
    const credentialsBefore = await query<{ n: string }>`
      SELECT COUNT(*)::text AS n FROM project_user_credentials
      WHERE project_id = ${projectId}::uuid AND deleted_at IS NULL
    `;
    const res = await gqlCreate(owner.accessToken, {
      name,
      email: taken,
      password: SENTINEL_PASSWORD,
    });
    expect(res.body.data?.createUser).toBeFalsy();
    expect(res.body.errors?.[0]?.extensions?.code).toBe('CONFLICT');
    expect(res.body.errors?.[0]?.extensions?.reason).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(SENTINEL_PASSWORD);
    expect(await userCountNamed(name)).toBe(0);

    const credentialsAfter = await query<{ n: string }>`
      SELECT COUNT(*)::text AS n FROM project_user_credentials
      WHERE project_id = ${projectId}::uuid AND deleted_at IS NULL
    `;
    expect(credentialsAfter[0]?.n).toBe(credentialsBefore[0]?.n);
  });

  describe('an address already held by a member of this project', () => {
    const REASON = 'EMAIL_HELD_BY_PROJECT_MEMBER';
    let holderId: string;
    let heldAddress: string;

    type GqlFail = {
      body: { errors?: Array<{ message: string; extensions?: Record<string, unknown> }> };
    };
    const reasonOf = (res: GqlFail) => res.body.errors?.[0]?.extensions?.reason;

    it('Setup: a member holds an address', async () => {
      heldAddress = `e2e-create-pw-held-${uniqueStamp}@test.grant.dev`;
      const res = await gqlCreate(owner.accessToken, {
        name: 'E2E Create Address Holder',
        email: heldAddress,
      });
      expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
      holderId = res.body.data!.createUser!.id;
    });

    it('GraphQL create: refused with the stable reason; no user, email or credential is written', async () => {
      const name = 'E2E Create Held Gql';
      const res = await gqlCreate(owner.accessToken, {
        name,
        email: heldAddress,
        password: SENTINEL_PASSWORD,
      });
      expect(res.body.data?.createUser).toBeFalsy();
      expect(reasonOf(res), JSON.stringify(res.body.errors)).toBe(REASON);
      expect(res.body.errors?.[0]?.extensions?.code).toBe('CONFLICT');
      expect(JSON.stringify(res.body)).not.toContain(holderId);
      expect(JSON.stringify(res.body)).not.toContain(SENTINEL_PASSWORD);
      expect(await userCountNamed(name)).toBe(0);
    });

    it('REST create: 409 with the stable reason and nothing written', async () => {
      const name = 'E2E Create Held Rest';
      const res = await apiClient()
        .post('/api/users')
        .set('Authorization', owner.authHeader)
        .send({ name, scope: projectScope(), email: heldAddress, password: REST_PASSWORD });
      expect(res.status, JSON.stringify(res.body)).toBe(409);
      expect((res.body as { extensions?: { reason?: string } }).extensions?.reason).toBe(REASON);
      expect(JSON.stringify(res.body)).not.toContain(holderId);
      expect(await userCountNamed(name)).toBe(0);
    });

    it('Set email (GraphQL and REST) to that address gets the same answer', async () => {
      const other = await gqlCreate(owner.accessToken, { name: 'E2E Create Held Setter' });
      expect(other.body.errors, JSON.stringify(other.body.errors)).toBeUndefined();
      const otherId = other.body.data!.createUser!.id;

      const gql = await graphqlRequest({
        query: print(SetProjectUserEmailDocument),
        accessToken: owner.accessToken,
        variables: { input: { userId: otherId, email: heldAddress, scope: projectScope() } },
      });
      expect(reasonOf(gql), JSON.stringify(gql.body)).toBe(REASON);

      const rest = await apiClient()
        .put(`/api/users/${otherId}/email`)
        .set('Authorization', owner.authHeader)
        .send({ scope: projectScope(), email: heldAddress });
      expect(rest.status, JSON.stringify(rest.body)).toBe(409);
      expect((rest.body as { extensions?: { reason?: string } }).extensions?.reason).toBe(REASON);

      const methods = await query<{ n: string }>`
        SELECT COUNT(*)::text AS n FROM user_authentication_methods
        WHERE user_id = ${otherId}::uuid AND provider = 'email' AND deleted_at IS NULL
      `;
      expect(Number(methods[0]?.n)).toBe(0);
    });

    it('a holder who is not a member of this project keeps the generic conflict (link offer possible)', async () => {
      const second = await owner.tryCreateProject(org.id, 'E2E Create Password Project B');
      expect(second.status).toBe(201);
      const otherProjectId = (second.body as IdBody).data!.id;
      const elsewhere = `e2e-create-pw-elsewhere-${uniqueStamp}@test.grant.dev`;
      const created = await graphqlRequest<{ createUser?: { id: string } }>({
        query: print(CreateUserDocument),
        accessToken: owner.accessToken,
        variables: {
          input: {
            name: 'E2E Create Elsewhere Holder',
            scope: { tenant: Tenant.OrganizationProject, id: `${org.id}:${otherProjectId}` },
            email: elsewhere,
          },
        },
      });
      expect(created.body.errors, JSON.stringify(created.body.errors)).toBeUndefined();

      const name = 'E2E Create Elsewhere Loser';
      const res = await gqlCreate(owner.accessToken, { name, email: elsewhere });
      expect(res.body.data?.createUser).toBeFalsy();
      expect(res.body.errors?.[0]?.extensions?.code).toBe('CONFLICT');
      expect(reasonOf(res)).toBeUndefined();
      expect(await userCountNamed(name)).toBe(0);
    });
  });

  describe('a project API key whose permissions decide', () => {
    let keyToken: string;

    const permissionId = async (resource: string, action: string): Promise<string> => {
      const rows = await query<{ id: string }>`
        SELECT id FROM permissions
        WHERE name = ${`permissions.names.${resource}.${action}`} AND deleted_at IS NULL LIMIT 1
      `;
      expect(rows[0]?.id, `seeded permission ${resource}.${action}`).toBeDefined();
      return rows[0]!.id;
    };

    it('Setup: a key that holds User:Create but not ProjectUser:SetPassword', async () => {
      const created = await apiClient()
        .post('/api/api-keys')
        .set('Authorization', owner.authHeader)
        .send({
          name: `E2E create-user key ${uniqueStamp}`,
          scope: projectScope(),
          permissionIds: [await permissionId('User', 'Create')],
        });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const credentials = (created.body as { data: { clientId: string; clientSecret: string } })
        .data;

      const exchanged = await apiClient().post('/api/auth/token').send({
        clientId: credentials.clientId,
        clientSecret: credentials.clientSecret,
        scope: projectScope(),
      });
      expect(exchanged.status, JSON.stringify(exchanged.body)).toBe(200);
      keyToken = (exchanged.body as { data: { accessToken: string } }).data.accessToken;
    });

    it('GraphQL: create with a password is refused with 403 semantics and writes no user', async () => {
      const name = 'E2E Create Key Denied Gql';
      const res = await gqlCreate(keyToken, { name, password: SENTINEL_PASSWORD });
      expect(isForbidden(res), JSON.stringify(res.body.errors)).toBe(true);
      expect(JSON.stringify(res.body)).not.toContain(SENTINEL_PASSWORD);
      expect(await userCountNamed(name)).toBe(0);
    });

    it('REST: create with a password is refused with 403 and writes no user', async () => {
      const name = 'E2E Create Key Denied Rest';
      const res = await apiClient()
        .post('/api/users')
        .set('Authorization', `Bearer ${keyToken}`)
        .send({ name, scope: projectScope(), password: REST_PASSWORD });
      expect(res.status, JSON.stringify(res.body)).toBe(403);
      expect(JSON.stringify(res.body)).not.toContain(REST_PASSWORD);
      expect(await userCountNamed(name)).toBe(0);
    });

    it('the same key creates a user without a password (GraphQL and REST)', async () => {
      const gql = await gqlCreate(keyToken, { name: 'E2E Create Key Plain Gql' });
      expect(gql.body.errors, JSON.stringify(gql.body.errors)).toBeUndefined();
      expect(await credentialOf(gql.body.data!.createUser!.id)).toBeUndefined();

      const rest = await apiClient()
        .post('/api/users')
        .set('Authorization', `Bearer ${keyToken}`)
        .send({ name: 'E2E Create Key Plain Rest', scope: projectScope() });
      expect(rest.status, JSON.stringify(rest.body)).toBe(201);
    });
  });

  it('neither the password nor its hash reaches an event, an audit row or the logs', async (ctx) => {
    const email = `e2e-create-pw-leak-${uniqueStamp}@test.grant.dev`;
    const res = await gqlCreate(owner.accessToken, {
      name: 'E2E Create Leak Check',
      email,
      password: SENTINEL_PASSWORD,
    });
    expect(res.body.errors, JSON.stringify(res.body.errors)).toBeUndefined();
    const id = res.body.data!.createUser!.id;
    const hash = (await credentialOf(id))!.hash;
    const secrets = [SENTINEL_PASSWORD, hash];

    const events = await eventsOf(id);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        'project.user_added',
        'project.user_email_changed',
        'project.user_password_set',
      ])
    );
    for (const row of events) {
      for (const secret of secrets) {
        expect(JSON.stringify(row.payload)).not.toContain(secret);
      }
    }

    const audit = await auditRowsOf(id);
    expect(audit.length).toBeGreaterThan(0);
    for (const row of audit) {
      for (const secret of secrets) {
        expect(JSON.stringify(row)).not.toContain(secret);
      }
    }

    // Never a silent pass: without readable container logs, the log half is reported as skipped.
    if (!containerLogsAvailable()) {
      ctx.skip('API container logs are not readable, so the log half of this check did not run');
    }
    const logs = readContainerLogs();
    for (const secret of [SENTINEL_PASSWORD, REST_PASSWORD, WEAK_PASSWORD, hash]) {
      expect(logs).not.toContain(secret);
    }
  });
});
