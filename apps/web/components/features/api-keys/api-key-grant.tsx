'use client';

import { useTranslations } from 'next-intl';
import type { ApiKey } from '@grantjs/schema';

import { LoadedCountChip } from '@/components/common';
import { grantScopeDocsHref } from '@/lib/api-key-scope-kind';
import { getDocsUrl } from '@/lib/constants';

type ApiKeyGrantFields = Pick<ApiKey, 'role' | 'permissions'>;

interface ApiKeyGrantProps {
  apiKey: ApiKeyGrantFields;
  className?: string;
}

/** The "Permissions (n)" chip, whose preview lists the key's permissions. */
function PermissionsChip({ permissions }: { permissions: NonNullable<ApiKey['permissions']> }) {
  const t = useTranslations('user.apiKeys');
  const count = permissions.length;

  return (
    <LoadedCountChip
      items={permissions}
      count={count}
      linkTo="permissions"
      externalHref={(permission) => grantScopeDocsHref(getDocsUrl(), permission)}
      kind="permission"
    >
      {t('permissionsCount', { count })}
    </LoadedCountChip>
  );
}

/**
 * What a project key is granted, on one line (the key's detail page): a "Permissions (n)" chip
 * whose preview lists those permissions, or its role. A project scope (custom permission) links
 * to its page; a Grant scope (seeded catalogue permission) is no project entity and links to
 * its entry in the docs.
 */
export function ApiKeyGrant({ apiKey, className }: ApiKeyGrantProps) {
  const tRoot = useTranslations();

  if (apiKey.permissions) return <PermissionsChip permissions={apiKey.permissions} />;
  return <span className={className}>{tRoot(apiKey.role?.name ?? '—')}</span>;
}

/** The role a project key carries, or "None" (list cards and table: its own field). */
export function ApiKeyRole({
  apiKey,
  className,
}: {
  apiKey: Pick<ApiKey, 'role'>;
  className?: string;
}) {
  const tRoot = useTranslations();
  const tCommon = useTranslations('common');

  return (
    <span className={className}>{apiKey.role ? tRoot(apiKey.role.name) : tCommon('none')}</span>
  );
}

/**
 * The permissions a project key carries directly, as the "Permissions (n)" chip with its list
 * on hover, or "None" (list cards and table: its own field).
 */
export function ApiKeyPermissions({
  apiKey,
  className,
}: {
  apiKey: Pick<ApiKey, 'permissions'>;
  className?: string;
}) {
  const tCommon = useTranslations('common');

  if (apiKey.permissions?.length) return <PermissionsChip permissions={apiKey.permissions} />;
  return <span className={className}>{tCommon('none')}</span>;
}
