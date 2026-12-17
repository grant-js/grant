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
});
