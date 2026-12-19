import { describe, expect, it } from 'vitest';

import { configuredSocialOAuthProvidersFromResponse } from '@/lib/oauth-providers';

describe('configuredSocialOAuthProvidersFromResponse', () => {
  it('keeps every configured provider from GET /api/auth/providers', () => {
    expect(
      configuredSocialOAuthProvidersFromResponse({
        success: true,
        data: {
          providers: [
            { id: 'github', configured: true },
            { id: 'google', configured: true },
          ],
        },
      })
    ).toEqual([
      { id: 'github', configured: true },
      { id: 'google', configured: true },
    ]);
  });

  it('omits a provider whose configured flag is false', () => {
    expect(
      configuredSocialOAuthProvidersFromResponse({
        data: {
          providers: [
            { id: 'github', configured: true },
            { id: 'google', configured: false },
          ],
        },
      })
    ).toEqual([{ id: 'github', configured: true }]);
  });

  it('normalizes provider ids so Google is not dropped', () => {
    expect(
      configuredSocialOAuthProvidersFromResponse({
        providers: [
          { id: 'GitHub', configured: true },
          { id: 'Google', configured: true },
        ],
      })
    ).toEqual([
      { id: 'github', configured: true },
      { id: 'google', configured: true },
    ]);
  });
});
