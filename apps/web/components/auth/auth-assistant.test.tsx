// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SocialOAuthProvider } from '@/lib/oauth-providers';

const getSocialOAuthProviders = vi.fn<() => Promise<SocialOAuthProvider[]>>();

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

vi.mock('@/lib/oauth-providers', () => ({
  getSocialOAuthProviders: () => getSocialOAuthProviders(),
}));

const { AuthAssistant } = await import('./auth-assistant');

function titles(): string[] {
  return screen.getAllByRole('button').map((button) => button.textContent ?? '');
}

describe('AuthAssistant login OAuth help', () => {
  beforeEach(() => {
    getSocialOAuthProviders.mockReset();
  });

  afterEach(cleanup);

  it('omits GitHub and Google when neither provider is configured', async () => {
    getSocialOAuthProviders.mockResolvedValue([]);

    render(<AuthAssistant pageId="login" />);

    await waitFor(() => expect(getSocialOAuthProviders).toHaveBeenCalled());
    const text = titles().join(' ');
    expect(text).toContain('auth.assistant.login.passwordPolicy.title');
    expect(text).toContain('auth.assistant.login.forgotPassword.title');
    expect(text).not.toContain('githubSignIn');
    expect(text).not.toContain('googleSignIn');
  });

  it('shows GitHub help only when GitHub is configured', async () => {
    getSocialOAuthProviders.mockResolvedValue([{ id: 'github', configured: true }]);

    render(<AuthAssistant pageId="login" />);

    await waitFor(() =>
      expect(titles().join(' ')).toContain('auth.assistant.login.githubSignIn.title')
    );
    const text = titles().join(' ');
    expect(text).not.toContain('googleSignIn');
  });

  it('shows GitHub and Google help when both providers are configured', async () => {
    getSocialOAuthProviders.mockResolvedValue([
      { id: 'github', configured: true },
      { id: 'google', configured: true },
    ]);

    render(<AuthAssistant pageId="login" />);

    await waitFor(() =>
      expect(titles().join(' ')).toContain('auth.assistant.login.googleSignIn.title')
    );
    const text = titles().join(' ');
    expect(text).toContain('auth.assistant.login.githubSignIn.title');
    expect(text).toContain('auth.assistant.login.googleSignIn.title');
  });

  it('does not load platform OAuth providers on other auth pages', () => {
    render(<AuthAssistant pageId="register" />);

    expect(getSocialOAuthProviders).not.toHaveBeenCalled();
    const text = titles().join(' ');
    expect(text).toContain('auth.assistant.register.accountType.title');
    expect(text).not.toContain('githubSignIn');
    expect(text).not.toContain('googleSignIn');
  });
});
