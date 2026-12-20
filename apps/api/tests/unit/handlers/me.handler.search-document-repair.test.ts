import { UserAuthenticationMethodProvider } from '@grantjs/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MeHandler } from '@/handlers/me.handler';
import { NotFoundError } from '@/lib/errors';

const enqueue = vi.hoisted(() => vi.fn());
vi.mock('@/lib/jobs/initialize', () => ({ getJobAdapter: () => ({ enqueue }) }));

const userId = '30000000-0000-4000-8000-0000000000d1';
const JOB_ID = 'project-user-search-document-repair';

function buildHandler(ownerOfMethod = userId) {
  const syncUserProjectSearchDocuments = vi.fn().mockResolvedValue(undefined);
  const userAuthenticationMethods = {
    processProvider: vi.fn().mockResolvedValue({
      providerData: { otp: { token: '', validUntil: 0 } },
      isVerified: false,
      password: undefined,
    }),
    createUserAuthenticationMethod: vi.fn().mockResolvedValue({ id: 'm-1', userId }),
    getUserAuthenticationMethod: vi.fn().mockResolvedValue({ id: 'm-1', userId: ownerOfMethod }),
    deleteUserAuthenticationMethod: vi.fn().mockResolvedValue({ id: 'm-1', userId }),
  };
  const repairQueued: Array<() => void | Promise<void>> = [];
  const scheduleAfterCommit = vi.fn((fn: () => void | Promise<void>) => {
    repairQueued.push(fn);
  });
  const handler = new MeHandler(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    userAuthenticationMethods as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { syncUserProjectSearchDocuments } as never,
    { getAuth: () => ({ userId }) } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { withTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) } as never,
    scheduleAfterCommit
  );
  const flush = async () => {
    for (const fn of repairQueued.splice(0)) await fn();
  };
  return { handler, repairQueued, flush, syncUserProjectSearchDocuments };
}

describe('MeHandler self-service address writes enqueue the search text repair', () => {
  beforeEach(() => {
    enqueue.mockReset().mockResolvedValue(undefined);
  });

  it('after the commit of an added method, with the inline rebuild kept', async () => {
    const h = buildHandler();
    await h.handler.createMyUserAuthenticationMethod({
      provider: UserAuthenticationMethodProvider.Email,
      providerId: 'new@example.test',
    } as never);
    expect(h.syncUserProjectSearchDocuments).toHaveBeenCalledWith({ userId }, {});
    expect(h.repairQueued).toHaveLength(1);
    expect(enqueue).not.toHaveBeenCalled();
    await h.flush();
    expect(enqueue).toHaveBeenCalledWith(JOB_ID, { payload: { userId } });
  });

  it('after the commit of a removed method', async () => {
    const h = buildHandler();
    await h.handler.deleteMyUserAuthenticationMethod('m-1');
    expect(h.repairQueued).toHaveLength(1);
    await h.flush();
    expect(enqueue).toHaveBeenCalledWith(JOB_ID, { payload: { userId } });
  });

  it('not when the removal is refused (the transaction does not commit)', async () => {
    const h = buildHandler('30000000-0000-4000-8000-0000000000ee');
    await expect(h.handler.deleteMyUserAuthenticationMethod('m-1')).rejects.toBeInstanceOf(
      NotFoundError
    );
    expect(h.repairQueued).toHaveLength(0);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
