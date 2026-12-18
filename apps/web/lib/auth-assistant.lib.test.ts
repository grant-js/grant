import { describe, expect, it } from 'vitest';

import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import { LOGIN_OAUTH_HELP_ITEM_KEYS, loginAssistantItemKeys } from '@/lib/auth-assistant.lib';

describe('loginAssistantItemKeys', () => {
  it('omits every OAuth provider when none are configured', () => {
    expect(loginAssistantItemKeys([])).toEqual(['passwordPolicy', 'forgotPassword']);
  });

  it('inserts GitHub help only when GitHub is configured', () => {
    expect(loginAssistantItemKeys(['github'])).toEqual([
      'passwordPolicy',
      'githubSignIn',
      'forgotPassword',
    ]);
  });

  it('inserts Google help only when Google is configured', () => {
    expect(loginAssistantItemKeys(['google'])).toEqual([
      'passwordPolicy',
      'googleSignIn',
      'forgotPassword',
    ]);
  });

  it('inserts every configured provider in the order they are reported', () => {
    expect(loginAssistantItemKeys(['github', 'google'])).toEqual([
      'passwordPolicy',
      'githubSignIn',
      'googleSignIn',
      'forgotPassword',
    ]);
  });

  it('does not drop Google when GitHub is also configured', () => {
    expect(loginAssistantItemKeys(['github', 'google'])).toContain('googleSignIn');
  });
});

describe('login OAuth help copy', () => {
  it('has GitHub and Google titles in English and German', () => {
    expect(LOGIN_OAUTH_HELP_ITEM_KEYS).toEqual({ github: 'githubSignIn', google: 'googleSignIn' });
    expect(en.auth.assistant.login.githubSignIn.title).toMatch(/GitHub/);
    expect(en.auth.assistant.login.googleSignIn.title).toMatch(/Google/);
    expect(de.auth.assistant.login.githubSignIn.title).toMatch(/GitHub/);
    expect(de.auth.assistant.login.googleSignIn.title).toMatch(/Google/);
  });
});
