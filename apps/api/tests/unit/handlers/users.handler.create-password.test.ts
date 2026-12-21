import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import { UserHandler } from '@/handlers/users.handler';
import { AuthorizationError, ConflictError, ValidationError } from '@/lib/errors';
import { CredentialService } from '@/services/credentials.service';

vi.mock('@/lib/jobs/initialize', () => ({ getJobAdapter: () => ({ enqueue: vi.fn() }) }));

const actorUserId = '30000000-0000-4000-8000-0000000000aa';
const userId = '30000000-0000-4000-8000-0000000000bb';
const organizationId = '10000000-0000-4000-8000-000000000001';
const projectId = '20000000-0000-4000-8000-000000000042';
const projectScope = {
  tenant: Tenant.OrganizationProject,
  id: `${organizationId}:${projectId}`,
};
const accountProjectScope = {
  tenant: Tenant.AccountProject,
  id: `10000000-0000-4000-8000-000000000002:${projectId}`,
};
const orgScope = { tenant: Tenant.Organization, id: organizationId };

/** A sentinel: if it appears in an error, an event input or a call that must not carry it, the test fails. */
const PASSWORD = 'Sentinel-Passw0rd-Kx7!';
const WEAK_PASSWORD = 'weak-sentinel';

function createHandler(
  overrides: {
    permissions?: { SetEmail?: boolean; SetPassword?: boolean };
    setPassword?: ReturnType<typeof vi.fn>;
    setOrReplaceEmailMethod?: ReturnType<typeof vi.fn>;
    getUserAuthenticationMethodByProvider?: ReturnType<typeof vi.fn>;
    getProjectUsers?: ReturnType<typeof vi.fn>;
  } = {}
) {
  const order: string[] = [];
  const tx = { tx: true };
  const withTransaction = vi.fn(async <T>(fn: (t: unknown) => Promise<T>): Promise<T> => {
    order.push('transaction');
    return fn(tx);
  });
  const createUser = vi.fn(async () => {
    order.push('createUser');
    return { id: userId, name: 'Member' };
  });
  const addProjectUser = vi.fn(async () => {
    order.push('addProjectUser');
    return {};
  });
  const setOrReplaceEmailMethod =
    overrides.setOrReplaceEmailMethod ??
    vi.fn(async () => {
      order.push('setOrReplaceEmailMethod');
      return { method: { id: 'method-1' }, operation: 'added' };
    });
  const publishProjectUserEmailChanged = vi.fn().mockResolvedValue(undefined);
  const syncUserProjectSearchDocuments = vi.fn().mockResolvedValue(undefined);
  const isAuthorized = vi.fn(async ({ permission }: { permission: { action: string } }) => {
    const granted =
      permission.action === ResourceAction.SetEmail
        ? (overrides.permissions?.SetEmail ?? true)
        : (overrides.permissions?.SetPassword ?? true);
    return { authorized: granted, reason: granted ? undefined : 'missing permission' };
  });
  const policy = new CredentialService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never
  );
  const assertPasswordMeetsPolicy = vi.fn((password: string) =>
    policy.assertPasswordMeetsPolicy(password)
  );
  const setPassword =
    overrides.setPassword ??
    vi.fn(async () => {
      order.push('setPassword');
      return { id: 'credential-1' };
    });
  const revokeAllForUserInProject = vi.fn().mockResolvedValue(0);
  const getUserAuthenticationMethodByProvider =
    overrides.getUserAuthenticationMethodByProvider ?? vi.fn().mockResolvedValue(null);
  const getProjectUsers = overrides.getProjectUsers ?? vi.fn().mockResolvedValue([]);

  const handler = new UserHandler(
    {} as never,
    { createUser } as never,
    {} as never,
    {
      addProjectUser,
      publishProjectUserEmailChanged,
      syncUserProjectSearchDocuments,
      getProjectUsers,
    } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {
      normalizeOperatorEmail: (email: string) => email.trim().toLowerCase(),
      setOrReplaceEmailMethod,
      getUserAuthenticationMethodByProvider,
    } as never,
    {} as never,
    { users: { has: vi.fn().mockResolvedValue(false) } } as never,
    {} as never,
    { withTransaction } as never,
    { isAuthorized } as never,
    { assertPasswordMeetsPolicy, setPassword } as never,
    { revokeAllForUserInProject } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    (fn: () => void | Promise<void>) => void fn()
  );

  return {
    handler,
    tx,
    order,
    withTransaction,
    createUser,
    addProjectUser,
    setOrReplaceEmailMethod,
    publishProjectUserEmailChanged,
    isAuthorized,
    assertPasswordMeetsPolicy,
    setPassword,
    revokeAllForUserInProject,
    getUserAuthenticationMethodByProvider,
    getProjectUsers,
  };
}

describe('UserHandler createUser with a password', () => {
  it('writes the credential in the create transaction, after the membership, as admin-set', async () => {
    const { handler, tx, order, withTransaction, setPassword, revokeAllForUserInProject } =
      createHandler();

    const user = await handler.createUser({
      input: { name: 'Member', scope: projectScope, password: PASSWORD },
      actorUserId,
    });

    expect(user.id).toBe(userId);
    expect(withTransaction).toHaveBeenCalledTimes(1);
    expect(setPassword).toHaveBeenCalledTimes(1);
    expect(setPassword).toHaveBeenCalledWith(
      { scope: { scope: 'project', projectId }, userId, password: PASSWORD, source: 'admin-set' },
      tx
    );
    expect(order).toEqual(['transaction', 'createUser', 'addProjectUser', 'setPassword']);
    // A user being created has no project-app grants to revoke.
    expect(revokeAllForUserInProject).not.toHaveBeenCalled();
  });

  it('works for an account project scope too', async () => {
    const { handler, setPassword } = createHandler();
    await handler.createUser({
      input: { name: 'Member', scope: accountProjectScope, password: PASSWORD },
      actorUserId,
    });
    expect(setPassword).toHaveBeenCalledTimes(1);
  });

  it('works with an email and a password together, writing the credential last of the two', async () => {
    const { handler, order, isAuthorized } = createHandler();

    await handler.createUser({
      input: { name: 'Member', scope: projectScope, email: 'Ada@Example.com', password: PASSWORD },
      actorUserId,
    });

    expect(order).toEqual([
      'transaction',
      'createUser',
      'addProjectUser',
      'setOrReplaceEmailMethod',
      'setPassword',
    ]);
    const actions = isAuthorized.mock.calls.map(([arg]) => arg.permission.action);
    expect(actions).toEqual([ResourceAction.SetEmail, ResourceAction.SetPassword]);
  });

  it('writes no credential when no password is given', async () => {
    const { handler, setPassword, assertPasswordMeetsPolicy, isAuthorized } = createHandler({
      permissions: { SetPassword: false },
    });

    await handler.createUser({
      input: { name: 'Member', scope: projectScope, email: 'ada@example.com' },
      actorUserId,
    });

    expect(setPassword).not.toHaveBeenCalled();
    expect(assertPasswordMeetsPolicy).not.toHaveBeenCalled();
    expect(isAuthorized).toHaveBeenCalledTimes(1);
  });

  it('checks ProjectUser:SetPassword before any transaction, with no scope override, and writes nothing when refused', async () => {
    const { handler, isAuthorized, withTransaction, createUser, setPassword } = createHandler({
      permissions: { SetPassword: false },
    });

    await expect(
      handler.createUser({
        input: { name: 'Member', scope: projectScope, password: PASSWORD },
        actorUserId,
      })
    ).rejects.toBeInstanceOf(AuthorizationError);

    expect(isAuthorized).toHaveBeenCalledWith(
      {
        permission: { resource: ResourceSlug.ProjectUser, action: ResourceAction.SetPassword },
        context: {},
      },
      actorUserId
    );
    expect(withTransaction).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
    expect(setPassword).not.toHaveBeenCalled();
  });

  it('refuses a missing SetPassword even when SetEmail is granted, before any write', async () => {
    const { handler, withTransaction, setOrReplaceEmailMethod } = createHandler({
      permissions: { SetEmail: true, SetPassword: false },
    });

    await expect(
      handler.createUser({
        input: {
          name: 'Member',
          scope: projectScope,
          email: 'ada@example.com',
          password: PASSWORD,
        },
        actorUserId,
      })
    ).rejects.toBeInstanceOf(AuthorizationError);

    expect(withTransaction).not.toHaveBeenCalled();
    expect(setOrReplaceEmailMethod).not.toHaveBeenCalled();
  });

  it('with SetEmail held but no SetPassword, email and password answer Forbidden with no holder lookup', async () => {
    const getUserAuthenticationMethodByProvider = vi
      .fn()
      .mockResolvedValue({ userId: '30000000-0000-4000-8000-0000000000cc' });
    const { handler, getProjectUsers, withTransaction } = createHandler({
      permissions: { SetEmail: true, SetPassword: false },
      getUserAuthenticationMethodByProvider,
      getProjectUsers: vi.fn().mockResolvedValue([{ userId }]),
    });

    const failure = await handler
      .createUser({
        input: {
          name: 'Member',
          scope: projectScope,
          email: 'ada@example.com',
          password: PASSWORD,
        },
        actorUserId,
      })
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(AuthorizationError);
    expect(failure).not.toBeInstanceOf(ConflictError);
    expect(getUserAuthenticationMethodByProvider).not.toHaveBeenCalled();
    expect(getProjectUsers).not.toHaveBeenCalled();
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it('refuses an anonymous actor', async () => {
    const { handler, withTransaction } = createHandler();
    await expect(
      handler.createUser({
        input: { name: 'Member', scope: projectScope, password: PASSWORD },
      })
    ).rejects.toThrow('Authentication required');
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it('refuses a password the policy rejects after the permission check and before any transaction or write, without echoing it', async () => {
    const { handler, isAuthorized, withTransaction, createUser, setPassword } = createHandler();

    const failure = await handler
      .createUser({
        input: { name: 'Member', scope: projectScope, password: WEAK_PASSWORD },
        actorUserId,
      })
      .catch((error: Error) => error);

    expect(failure).toBeInstanceOf(Error);
    expect(JSON.stringify({ message: (failure as Error).message, failure })).not.toContain(
      WEAK_PASSWORD
    );
    expect(isAuthorized).toHaveBeenCalledTimes(1);
    expect(withTransaction).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
    expect(setPassword).not.toHaveBeenCalled();
  });

  it('answers Forbidden, not a policy error, when the actor lacks SetPassword and the password is weak', async () => {
    const { handler, assertPasswordMeetsPolicy, withTransaction } = createHandler({
      permissions: { SetPassword: false },
    });

    await expect(
      handler.createUser({
        input: { name: 'Member', scope: projectScope, password: WEAK_PASSWORD },
        actorUserId,
      })
    ).rejects.toBeInstanceOf(AuthorizationError);

    expect(assertPasswordMeetsPolicy).not.toHaveBeenCalled();
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it.each([
    ['an organization scope', orgScope],
    ['a personal scope', { tenant: Tenant.Account, id: organizationId }],
  ])(
    'rejects a password on %s with a ValidationError and writes nothing',
    async (_label, scope) => {
      const { handler, isAuthorized, withTransaction, createUser, setPassword } = createHandler();

      await expect(
        handler.createUser({
          input: {
            name: 'Member',
            scope,
            password: PASSWORD,
            roleIds: ['10000000-0000-4000-8000-000000000099'],
          },
          actorUserId,
        })
      ).rejects.toBeInstanceOf(ValidationError);

      expect(isAuthorized).not.toHaveBeenCalled();
      expect(withTransaction).not.toHaveBeenCalled();
      expect(createUser).not.toHaveBeenCalled();
      expect(setPassword).not.toHaveBeenCalled();
    }
  );

  it('propagates a failed password write, so the create transaction rolls back', async () => {
    const boom = new Error('credential write failed');
    const { handler, withTransaction, createUser, addProjectUser } = createHandler({
      setPassword: vi.fn().mockRejectedValue(boom),
    });

    await expect(
      handler.createUser({
        input: { name: 'Member', scope: projectScope, password: PASSWORD },
        actorUserId,
      })
    ).rejects.toBe(boom);

    // The user and membership were written inside the one transaction that the error aborts.
    expect(withTransaction).toHaveBeenCalledTimes(1);
    expect(createUser).toHaveBeenCalled();
    expect(addProjectUser).toHaveBeenCalled();
  });

  it('writes no credential when the email conflicts (the whole create aborts first)', async () => {
    const { handler, setPassword } = createHandler({
      setOrReplaceEmailMethod: vi.fn().mockRejectedValue(new ConflictError('Email')),
    });

    await expect(
      handler.createUser({
        input: {
          name: 'Member',
          scope: projectScope,
          email: 'ada@example.com',
          password: PASSWORD,
        },
        actorUserId,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(setPassword).not.toHaveBeenCalled();
  });

  it('hands the password to nothing but the credential write, and returns it nowhere', async () => {
    const {
      handler,
      createUser,
      addProjectUser,
      setOrReplaceEmailMethod,
      publishProjectUserEmailChanged,
      setPassword,
    } = createHandler();

    const user = await handler.createUser({
      input: { name: 'Member', scope: projectScope, email: 'ada@example.com', password: PASSWORD },
      actorUserId,
    });

    expect(JSON.stringify(user)).not.toContain(PASSWORD);
    // The calls that build `project.user_added` and `project.user_email_changed`.
    for (const mock of [
      createUser,
      addProjectUser,
      setOrReplaceEmailMethod,
      publishProjectUserEmailChanged,
    ]) {
      expect(JSON.stringify(mock.mock.calls)).not.toContain(PASSWORD);
    }
    expect(JSON.stringify(setPassword.mock.calls)).toContain(PASSWORD);
  });
});
