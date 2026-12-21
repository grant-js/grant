// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mutate, toast } = vi.hoisted(() => ({
  mutate: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));
vi.mock('@apollo/client/react', () => ({ useMutation: () => [mutate] }));
vi.mock('sonner', () => ({ toast }));

import { useUserMutations } from './use-user-mutations';

const scope = { tenant: 'ORGANIZATION_PROJECT', id: 'org-1:project-1' } as never;
const conflict = () =>
  Object.assign(new Error('raw API text'), { errors: [{ extensions: { code: 'CONFLICT' } }] });

const heldByMember = () =>
  Object.assign(new Error('raw API text'), {
    errors: [{ extensions: { code: 'CONFLICT', reason: 'EMAIL_HELD_BY_PROJECT_MEMBER' } }],
  });

describe('useUserMutations an address held by a member of this project', () => {
  beforeEach(() => vi.clearAllMocks());

  it('createUser: never offers the link, says why, and rethrows', async () => {
    mutate.mockRejectedValue(heldByMember());
    const onConflict = vi.fn();
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.createUser(
        { scope, name: 'A', email: 'held@example.test' },
        { onConflict, conflictDescription: 'generic' }
      )
    ).rejects.toThrow();

    expect(onConflict).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('users.notifications.createError', {
      description: 'users.notifications.emailHeldByMember',
    });
  });

  it('setProjectUserEmail: never offers the link, says why, and rethrows', async () => {
    mutate.mockRejectedValue(heldByMember());
    const onConflict = vi.fn();
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.setProjectUserEmail(
        { userId: 'u-1', email: 'held@example.test', scope } as never,
        { onConflict }
      )
    ).rejects.toThrow();

    expect(onConflict).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('users.notifications.setEmailError', {
      description: 'users.notifications.emailHeldByMember',
    });
  });

  it('a conflict without the reason still opens the link step', async () => {
    mutate.mockRejectedValue(conflict());
    const onConflict = vi.fn();
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.setProjectUserEmail(
        { userId: 'u-1', email: 'held@example.test', scope } as never,
        { onConflict }
      )
    ).rejects.toThrow();

    expect(onConflict).toHaveBeenCalledOnce();
  });
});

describe('useUserMutations createUser', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hands a conflict to onConflict instead of the error toast', async () => {
    mutate.mockRejectedValue(conflict());
    const onConflict = vi.fn();
    const { result } = renderHook(() => useUserMutations());

    await expect(result.current.createUser({ scope, name: 'A' }, { onConflict })).rejects.toThrow();

    expect(onConflict).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows conflictDescription instead of the raw API text on a conflict', async () => {
    mutate.mockRejectedValue(conflict());
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.createUser({ scope, name: 'A' }, { conflictDescription: 'what to do' })
    ).rejects.toThrow();

    expect(toast.error).toHaveBeenCalledWith('users.notifications.createError', {
      description: 'what to do',
    });
  });

  it('keeps the generic toast for any other error', async () => {
    mutate.mockRejectedValue(new Error('boom'));
    const onConflict = vi.fn();
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.createUser(
        { scope, name: 'A' },
        { onConflict, conflictDescription: 'what to do' }
      )
    ).rejects.toThrow();

    expect(onConflict).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('users.notifications.createError', {
      description: 'boom',
    });
  });

  it('skips the success toast when silentSuccess is set', async () => {
    mutate.mockResolvedValue({ data: { createUser: { id: 'u1' } } });
    const { result } = renderHook(() => useUserMutations());

    await result.current.createUser({ scope, name: 'A' }, { silentSuccess: true });
    expect(toast.success).not.toHaveBeenCalled();

    await result.current.createUser({ scope, name: 'A' });
    expect(toast.success).toHaveBeenCalledWith('users.notifications.createSuccess');
  });
});

describe('useUserMutations linkProjectUserIdentity', () => {
  beforeEach(() => vi.clearAllMocks());

  const input = { userId: 'u-1', email: 'holder@example.test', scope } as never;

  it('shows errorDescription when the link fails', async () => {
    mutate.mockRejectedValue(new Error('raw API text'));
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.linkProjectUserIdentity(input, { errorDescription: 'try Set email' })
    ).rejects.toThrow();

    expect(toast.error).toHaveBeenCalledWith('users.notifications.linkIdentityError', {
      description: 'try Set email',
    });
  });

  it("shows the error's own message without errorDescription", async () => {
    mutate.mockRejectedValue(new Error('raw API text'));
    const { result } = renderHook(() => useUserMutations());

    await expect(result.current.linkProjectUserIdentity(input)).rejects.toThrow();

    expect(toast.error).toHaveBeenCalledWith('users.notifications.linkIdentityError', {
      description: 'raw API text',
    });
  });

  it('shows conflictDescription when the link is refused as a conflict', async () => {
    mutate.mockRejectedValue(conflict());
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.linkProjectUserIdentity(input, {
        errorDescription: 'try Set email',
        conflictDescription: 'cannot link',
      })
    ).rejects.toThrow();

    expect(toast.error).toHaveBeenCalledWith('users.notifications.linkIdentityError', {
      description: 'cannot link',
    });
  });

  it('keeps errorDescription for a non-conflict error when conflictDescription is set', async () => {
    mutate.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useUserMutations());

    await expect(
      result.current.linkProjectUserIdentity(input, {
        errorDescription: 'try Set email',
        conflictDescription: 'cannot link',
      })
    ).rejects.toThrow();

    expect(toast.error).toHaveBeenCalledWith('users.notifications.linkIdentityError', {
      description: 'try Set email',
    });
  });
});
