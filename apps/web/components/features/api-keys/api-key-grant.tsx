'use client';

import { useTranslations } from 'next-intl';
import type { ApiKey } from '@grantjs/schema';

import { LoadedCountChip } from '@/components/common';
import { grantScopeDocsHref } from '@/lib/api-key-scope-kind';
import { getDocsUrl } from '@/lib/constants';

interface ApiKeyGrantProps {
  apiKey: Pick<ApiKey, 'role' | 'permissions'>;
  className?: string;
}

/**
 * What a project key is granted: its role, or a "Permissions (n)" chip whose preview lists
 * those permissions. A project scope (custom permission) links to its page; a Grant scope
 * (seeded catalogue permission) is no project entity and links to its entry in the docs.
 */
export function ApiKeyGrant({ apiKey, className }: ApiKeyGrantProps) {
  const t = useTranslations('user.apiKeys');
  const tRoot = useTranslations();

  if (apiKey.permissions) {
    const count = apiKey.permissions.length;
    return (
      <LoadedCountChip
        items={apiKey.permissions}
        count={count}
        linkTo="permissions"
        externalHref={(permission) => grantScopeDocsHref(getDocsUrl(), permission)}
        kind="permission"
      >
        {t('permissionsCount', { count })}
      </LoadedCountChip>
    );
  }
  return <span className={className}>{tRoot(apiKey.role?.name ?? '—')}</span>;
}
