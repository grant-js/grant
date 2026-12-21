'use client';

import { useTranslations } from 'next-intl';
import type { ProjectApp } from '@grantjs/schema';

import { LoadedCountChip } from '@/components/common/relation-count-chip';

/** An app's enabled sign-in providers as a count; hovering or focusing it lists them. */
export function ProjectAppProvidersChip({ app }: { app: ProjectApp }) {
  const t = useTranslations('projectApps');
  const providers = app.enabledProviders ?? [];

  return (
    <LoadedCountChip
      count={providers.length}
      items={providers.map((provider) => ({
        id: provider,
        name: t(`providers.${provider}` as 'providers.email' | 'providers.github'),
      }))}
    >
      {t('providerCount', { count: providers.length })}
    </LoadedCountChip>
  );
}
