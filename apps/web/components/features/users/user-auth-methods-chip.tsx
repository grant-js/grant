'use client';

import { useTranslations } from 'next-intl';
import type { User } from '@grantjs/schema';

import { LoadedCountChip } from '@/components/common/relation-count-chip';

/**
 * A user's sign-in methods as a count ("2 methods"); hovering or focusing it lists each method
 * with the identifier behind it (the address of an email login).
 */
export function UserAuthMethodsChip({ user }: { user: User }) {
  const t = useTranslations('users');
  const tProjectApps = useTranslations('projectApps');
  const methods = user.authenticationMethods ?? [];

  return (
    <LoadedCountChip
      count={methods.length}
      items={methods.map((method) => ({
        id: `${method.provider}:${method.providerId}`,
        name: tProjectApps(
          `providers.${method.provider}` as 'providers.email' | 'providers.github'
        ),
        secondary: method.providerId,
      }))}
    >
      {t('authMethodCount', { count: methods.length })}
    </LoadedCountChip>
  );
}
