import { getApiBaseUrl } from '@/lib/constants';

export const SOCIAL_OAUTH_PROVIDER_IDS = ['github', 'google'] as const;

export type SocialOAuthProviderId = (typeof SOCIAL_OAUTH_PROVIDER_IDS)[number];

export interface SocialOAuthProvider {
  id: SocialOAuthProviderId;
  configured: boolean;
}

interface AuthProvidersResponse {
  success?: boolean;
  data?: { providers?: Array<{ id?: string; configured?: boolean }> };
  providers?: Array<{ id?: string; configured?: boolean }>;
}

export function isSocialOAuthProviderId(id: string): id is SocialOAuthProviderId {
  return (SOCIAL_OAUTH_PROVIDER_IDS as readonly string[]).includes(id);
}

export function configuredSocialOAuthProvidersFromResponse(json: unknown): SocialOAuthProvider[] {
  const record = json && typeof json === 'object' ? (json as AuthProvidersResponse) : {};
  const raw = record.data?.providers ?? record.providers ?? [];
  const seen = new Set<SocialOAuthProviderId>();
  const configured: SocialOAuthProvider[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' ? item.id.toLowerCase() : '';
    if (!isSocialOAuthProviderId(id) || seen.has(id) || !item.configured) continue;
    seen.add(id);
    configured.push({ id, configured: true });
  }
  return configured;
}

export async function getSocialOAuthProviders(): Promise<SocialOAuthProvider[]> {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/providers`, { cache: 'no-store' });
  if (!res.ok) {
    return [];
  }
  const json: unknown = await res.json();
  return configuredSocialOAuthProvidersFromResponse(json);
}
