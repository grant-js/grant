import type { SocialOAuthProviderId } from '@/lib/oauth-providers';

export const LOGIN_OAUTH_HELP_ITEM_KEYS: Record<SocialOAuthProviderId, string> = {
  github: 'githubSignIn',
  google: 'googleSignIn',
};

export function loginAssistantItemKeys(
  configuredProviders: readonly SocialOAuthProviderId[]
): string[] {
  const oauthKeys = configuredProviders
    .map((id) => LOGIN_OAUTH_HELP_ITEM_KEYS[id])
    .filter((key): key is string => Boolean(key));
  return ['passwordPolicy', ...oauthKeys, 'forgotPassword'];
}
