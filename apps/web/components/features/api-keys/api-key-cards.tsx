'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ApiKey } from '@grantjs/schema';
import { Activity, Calendar, KeyRound, ListChecks, Shield } from 'lucide-react';

import {
  CardBody,
  CardGrid,
  CardHeader,
  CopyToClipboard,
  useAuditCardFields,
} from '@/components/common';
import { useEntityDetailHref, usePageCardFields, useScopeFromParams } from '@/hooks/common';
import { isProjectApiKeyScope } from '@/lib/api-key-grants';
import { useApiKeysStore } from '@/stores/api-keys.store';

import { ApiKeyActions } from './api-key-actions';
import { ApiKeyCardSkeleton } from './api-key-card-skeleton';
import { ApiKeyCreateAction } from './api-key-create-action';
import { ApiKeyPermissions, ApiKeyRole } from './api-key-grant';
import { ApiKeyStatusLabel } from './api-key-status-label';

export function ApiKeyCards() {
  const t = useTranslations('user.apiKeys');
  const tCommon = useTranslations('common');
  const entityHref = useEntityDetailHref();
  const scope = useScopeFromParams();
  const apiKeys = useApiKeysStore((state) => state.apiKeys);
  const loading = useApiKeysStore((state) => state.loading);
  const search = useApiKeysStore((state) => state.search);
  const limit = useApiKeysStore((state) => state.limit);
  const handleApiKeyCreated = useApiKeysStore((state) => state.handleApiKeyCreated);

  const hasActiveFilters = search.trim() !== '';

  const formatDate = (date: string | Date | null | undefined): string => {
    if (!date) return t('never');
    try {
      const dateObj = date instanceof Date ? date : new Date(date as string);
      if (Number.isNaN(dateObj.getTime())) return t('never');
      return dateObj.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return t('never');
    }
  };

  const showRole = isProjectApiKeyScope(scope);

  const audit = useAuditCardFields<ApiKey>();
  // Role and permissions are fields only where keys carry a grant (project scopes).
  const cardFields = useMemo(
    () => [
      { key: 'clientId', label: t('table.clientId') },
      ...(showRole
        ? [
            { key: 'roleName', label: t('table.roleName') },
            { key: 'permissions', label: t('table.permissions') },
          ]
        : []),
      { key: 'status', label: t('table.status') },
      { key: 'expiresAt', label: t('table.expiresAt') },
      { key: 'lastUsedAt', label: t('table.lastUsedAt') },
      ...audit.fields,
    ],
    [t, showRole, audit.fields]
  );
  const { arrange } = usePageCardFields(cardFields, { listId: 'apiKeys.list' });

  if (!scope) return null;

  return (
    <CardGrid<ApiKey>
      entities={apiKeys}
      loading={loading}
      emptyState={{
        icon: <KeyRound />,
        title: hasActiveFilters ? t('empty') : t('empty'),
        description: hasActiveFilters ? '' : t('emptyDescription'),
        action: hasActiveFilters ? undefined : (
          <ApiKeyCreateAction onApiKeyCreated={handleApiKeyCreated} alwaysShowLabel />
        ),
      }}
      skeleton={{
        component: <ApiKeyCardSkeleton />,
        count: limit,
      }}
      renderHeader={(apiKey: ApiKey) => (
        <CardHeader
          avatar={{
            initial: (apiKey.name || apiKey.clientId).charAt(0),
            size: 'lg',
            icon: <KeyRound className="h-3 w-3 text-muted-foreground" />,
          }}
          title={apiKey.name || apiKey.clientId}
          description={apiKey.description || t('noDescription')}
          actions={<ApiKeyActions apiKey={apiKey} scope={scope} />}
        />
      )}
      renderBody={(apiKey: ApiKey) => (
        <CardBody
          items={arrange([
            {
              key: 'clientId',
              label: {
                icon: <KeyRound className="h-3 w-3" />,
                text: t('table.clientId'),
              },
              // The ID is too long for a card: the button copies it.
              value: (
                <CopyToClipboard
                  text={apiKey.clientId}
                  label={tCommon('copyClientId')}
                  size="sm"
                  variant="ghost"
                />
              ),
            },
            ...(showRole
              ? [
                  {
                    key: 'roleName',
                    label: {
                      icon: <Shield className="h-3 w-3" />,
                      text: t('table.roleName'),
                    },
                    value: <ApiKeyRole apiKey={apiKey} className="text-muted-foreground" />,
                  },
                  {
                    key: 'permissions',
                    label: {
                      icon: <ListChecks className="h-3 w-3" />,
                      text: t('table.permissions'),
                    },
                    value: <ApiKeyPermissions apiKey={apiKey} className="text-muted-foreground" />,
                  },
                ]
              : []),
            {
              key: 'status',
              label: {
                icon: <Activity className="h-3 w-3" />,
                text: t('table.status'),
              },
              value: <ApiKeyStatusLabel apiKey={apiKey} />,
            },
            {
              key: 'expiresAt',
              label: {
                icon: <Calendar className="h-3 w-3" />,
                text: t('table.expiresAt'),
              },
              value: <span className="text-muted-foreground">{formatDate(apiKey.expiresAt)}</span>,
            },
            {
              key: 'lastUsedAt',
              label: {
                icon: <Calendar className="h-3 w-3" />,
                text: t('table.lastUsedAt'),
              },
              value: <span className="text-muted-foreground">{formatDate(apiKey.lastUsedAt)}</span>,
            },
            ...audit.items(apiKey),
          ])}
        />
      )}
      // Only project keys have a detail page.
      getHref={showRole ? (apiKey) => entityHref('api-keys', apiKey.id) : undefined}
      getLabel={(apiKey) => apiKey.name || apiKey.clientId}
    />
  );
}
