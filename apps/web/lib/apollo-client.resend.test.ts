import { gql } from '@apollo/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/stores/auth.store';
import { useMfaStepUpStore } from '@/stores/mfa-step-up.store';

import { getClient } from './apollo-client';
import { refreshSessionViaCookie } from './refresh-session';

vi.mock('./refresh-session', () => ({ refreshSessionViaCookie: vi.fn() }));

const PAGE_PATH = '/en/dashboard/projects/project-1/users';

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function errorResponse(extensions: Record<string, unknown>) {
  return jsonResponse({ data: null, errors: [{ message: 'Refused', extensions }] });
}

function successResponse() {
  return jsonResponse({ data: { noop: true } });
}

function mutation() {
  return gql(`mutation UpdateThing($id: ID!) { noop(id: $id) }`);
}

function namedMutation(name: string) {
  return gql(`mutation ${name}($id: ID!) { noop(id: $id) }`);
}

function statusResponse(status: number) {
  return new Response(JSON.stringify({ errors: [{ message: 'Failed' }] }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function authorizationOf(call: unknown) {
  return ((call as [string, RequestInit])[1].headers as Record<string, string>).authorization;
}

/** Calls whose body is the given operation; a session clear also sends a logout request. */
function callsFor(fetchMock: { mock: { calls: unknown[] } }, operationName: string) {
  return fetchMock.mock.calls.filter((call) =>
    String((call as [string, RequestInit])[1].body).includes(`"operationName":"${operationName}"`)
  );
}

function stubFetch(...responses: Array<() => Response>) {
  const fetchMock = vi.fn(async () => {
    const next = responses[Math.min(fetchMock.mock.calls.length - 1, responses.length - 1)];
    return next();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('apollo error link: an operation is re-sent only after a refresh or an MFA step-up', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { pathname: PAGE_PATH, href: PAGE_PATH },
    });
    useAuthStore.setState({ accessToken: 'old-token' });
    vi.mocked(refreshSessionViaCookie).mockReset();
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
    useMfaStepUpStore.getState().cancel();
    vi.unstubAllGlobals();
  });

  it('sends a mutation refused with CONFLICT once and hands the error to the caller', async () => {
    const fetchMock = stubFetch(() =>
      errorResponse({ code: 'CONFLICT', translationKey: 'errors.conflict.duplicateEntry' })
    );

    const error = await getClient()
      .mutate({ mutation: mutation(), variables: { id: 'x' } })
      .then(
        () => null,
        (e: unknown) => e as { errors: ReadonlyArray<{ extensions?: Record<string, unknown> }> }
      );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(error).not.toBeNull();
    expect(error?.errors[0].extensions?.code).toBe('CONFLICT');
    expect(error?.errors[0].extensions?.translationKey).toBe('errors.conflict.duplicateEntry');
  });

  it('re-sends once, with the new token, after an unauthorized error and a successful refresh', async () => {
    vi.mocked(refreshSessionViaCookie).mockImplementation(async () => {
      useAuthStore.setState({ accessToken: 'new-token' });
      return true;
    });
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'UNAUTHENTICATED' }),
      () => successResponse()
    );

    const result = await getClient().mutate({ mutation: mutation(), variables: { id: 'x' } });

    expect(result.data).toEqual({ noop: true });
    expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>;
    const headersOf = (call: [string, RequestInit]) => call[1].headers as Record<string, string>;
    expect(headersOf(calls[0]).authorization).toBe('Bearer old-token');
    expect(headersOf(calls[1]).authorization).toBe('Bearer new-token');
  });

  it('re-sends once after a verified MFA step-up', async () => {
    useAuthStore.setState({ accessToken: 'old-token' });
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'FORBIDDEN', reason: 'MFA_REQUIRED' }),
      () => successResponse()
    );

    const pending = getClient().mutate({ mutation: mutation(), variables: { id: 'x' } });
    await vi.waitFor(() => expect(useMfaStepUpStore.getState().isOpen).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    useAuthStore.setState({ accessToken: 'stepped-up-token' });
    useMfaStepUpStore.getState().complete();
    const result = await pending;

    expect(result.data).toEqual({ noop: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const second = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect((second[1].headers as Record<string, string>).authorization).toBe(
      'Bearer stepped-up-token'
    );
  });

  it('does not re-send when the MFA step-up is cancelled', async () => {
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'FORBIDDEN', reason: 'MFA_REQUIRED' }),
      () => successResponse()
    );

    const pending = getClient().mutate({ mutation: mutation(), variables: { id: 'x' } });
    await vi.waitFor(() => expect(useMfaStepUpStore.getState().isOpen).toBe(true));
    useMfaStepUpStore.getState().cancel();

    await expect(pending).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends once and hands the error to the caller when the network fails', async () => {
    const fetchMock = stubFetch(() => {
      throw new TypeError('Failed to fetch');
    });

    await expect(
      getClient().mutate({ mutation: mutation(), variables: { id: 'x' } })
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshSessionViaCookie).not.toHaveBeenCalled();
  });

  it.each([500, 503, 429])('sends once when the server answers HTTP %i', async (status) => {
    const fetchMock = stubFetch(() => statusResponse(status));

    await expect(
      getClient().mutate({ mutation: mutation(), variables: { id: 'x' } })
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshSessionViaCookie).not.toHaveBeenCalled();
  });

  it('sends an unauthorized Login once, without a refresh', async () => {
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'UNAUTHENTICATED' }),
      () => successResponse()
    );

    await expect(
      getClient().mutate({ mutation: namedMutation('Login'), variables: { id: 'x' } })
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshSessionViaCookie).not.toHaveBeenCalled();
  });

  it('sends an erroring RefreshSession once, without a refresh', async () => {
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'UNAUTHENTICATED' }),
      () => successResponse()
    );

    await expect(
      getClient().mutate({ mutation: namedMutation('RefreshSession'), variables: { id: 'x' } })
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refreshSessionViaCookie).not.toHaveBeenCalled();
  });

  it('does not re-send when the refresh fails, and clears the session', async () => {
    vi.mocked(refreshSessionViaCookie).mockResolvedValue(false);
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'UNAUTHENTICATED' }),
      () => successResponse()
    );

    await getClient()
      .mutate({ mutation: mutation(), variables: { id: 'x' } })
      .catch(() => null);

    await vi.waitFor(() => expect(useAuthStore.getState().accessToken).toBeNull());
    expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
    expect(callsFor(fetchMock, 'UpdateThing')).toHaveLength(1);
  });

  it('re-sends only once when the second send is refused again', async () => {
    vi.mocked(refreshSessionViaCookie).mockImplementation(async () => {
      useAuthStore.setState({ accessToken: 'new-token' });
      return true;
    });
    const fetchMock = stubFetch(
      () => errorResponse({ code: 'UNAUTHENTICATED', marker: 'first' }),
      () => errorResponse({ code: 'UNAUTHENTICATED', marker: 'second' })
    );

    const error = await getClient()
      .mutate({ mutation: mutation(), variables: { id: 'x' } })
      .then(
        () => null,
        (e: unknown) => e as { errors: ReadonlyArray<{ extensions?: Record<string, unknown> }> }
      );

    expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
    expect(callsFor(fetchMock, 'UpdateThing')).toHaveLength(2);
    expect(error?.errors?.[0].extensions?.marker).toBe('second');
  });

  it('re-sends each of two simultaneous unauthorized operations once after the refresh', async () => {
    // The refresh is mocked, so whether the two operations share one refresh is not observable
    // here; only the number of sends per operation is asserted.
    vi.mocked(refreshSessionViaCookie).mockImplementation(async () => {
      useAuthStore.setState({ accessToken: 'new-token' });
      return true;
    });
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) =>
      (init?.headers as Record<string, string>).authorization === 'Bearer old-token'
        ? errorResponse({ code: 'UNAUTHENTICATED' })
        : successResponse()
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = getClient();
    const [a, b] = await Promise.all([
      client.mutate({ mutation: namedMutation('UpdateA'), variables: { id: 'a' } }),
      client.mutate({ mutation: namedMutation('UpdateB'), variables: { id: 'b' } }),
    ]);

    expect(a.data).toEqual({ noop: true });
    expect(b.data).toEqual({ noop: true });
    expect(callsFor(fetchMock, 'UpdateA')).toHaveLength(2);
    expect(callsFor(fetchMock, 'UpdateB')).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(authorizationOf(callsFor(fetchMock, 'UpdateA')[1])).toBe('Bearer new-token');
    expect(authorizationOf(callsFor(fetchMock, 'UpdateB')[1])).toBe('Bearer new-token');
  });

  describe('while the session is being cleared', () => {
    /**
     * Starts a real session clear: a refused refresh makes the error link call
     * `clearSessionAndAuth`, whose logout request is held open until `finishClearing`.
     */
    async function startClearingSession(extra: Record<string, () => Response>) {
      vi.mocked(refreshSessionViaCookie).mockResolvedValue(false);
      let finishClearing: () => void = () => {};
      const logoutHeld = new Promise<Response>((resolve) => {
        finishClearing = () => resolve(successResponse());
      });
      const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
        const body = String(init?.body);
        const name = Object.keys(extra).find((n) => body.includes(`"operationName":"${n}"`));
        if (name) return extra[name]();
        return logoutHeld;
      });
      vi.stubGlobal('fetch', fetchMock);

      const client = getClient();
      await client
        .mutate({ mutation: namedMutation('FirstThing'), variables: { id: 'a' } })
        .catch(() => null);
      await vi.waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2));
      expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
      return { client, fetchMock, finishClearing };
    }

    it('sends an unauthorized operation once, without a refresh, and hands the error to the caller', async () => {
      const { client, fetchMock, finishClearing } = await startClearingSession({
        FirstThing: () => errorResponse({ code: 'UNAUTHENTICATED' }),
        SecondThing: () => errorResponse({ code: 'UNAUTHENTICATED', marker: 'second' }),
      });
      try {
        const error = await client
          .mutate({ mutation: namedMutation('SecondThing'), variables: { id: 'b' } })
          .then(
            () => null,
            (e: unknown) => e as { errors: ReadonlyArray<{ extensions?: Record<string, unknown> }> }
          );

        expect(error?.errors[0].extensions?.marker).toBe('second');
        expect(callsFor(fetchMock, 'SecondThing')).toHaveLength(1);
        expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
      } finally {
        finishClearing();
        await vi.waitFor(() => expect(useAuthStore.getState().accessToken).toBeNull());
      }
    });

    it('sends an MFA-required operation once, opens no step-up, and hands the error to the caller', async () => {
      const { client, fetchMock, finishClearing } = await startClearingSession({
        FirstThing: () => errorResponse({ code: 'UNAUTHENTICATED' }),
        SecondThing: () => errorResponse({ code: 'FORBIDDEN', reason: 'MFA_REQUIRED' }),
      });
      try {
        const error = await client
          .mutate({ mutation: namedMutation('SecondThing'), variables: { id: 'b' } })
          .then(
            () => null,
            (e: unknown) => e as { errors: ReadonlyArray<{ extensions?: Record<string, unknown> }> }
          );

        expect(error?.errors[0].extensions?.reason).toBe('MFA_REQUIRED');
        expect(useMfaStepUpStore.getState().isOpen).toBe(false);
        expect(callsFor(fetchMock, 'SecondThing')).toHaveLength(1);
        expect(refreshSessionViaCookie).toHaveBeenCalledTimes(1);
      } finally {
        finishClearing();
        await vi.waitFor(() => expect(useAuthStore.getState().accessToken).toBeNull());
      }
    });
  });
});
