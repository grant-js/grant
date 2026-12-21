'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { WebhookSubscription } from '@grantjs/schema';
import { Activity, Link2, Plus, Webhook, Zap } from 'lucide-react';

import {
  CardBody,
  CardGrid,
  CardHeader,
  CopyToClipboard,
  EntityCreateNavigateButton,
  useAuditCardFields,
} from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { useEntityDetailHref, usePageCardFields, useScopeFromParams } from '@/hooks/common';
import { useWebhooksStore } from '@/stores/webhooks.store';

import { WebhookActiveStatusLabel } from './webhook-active-status-label';
import { WebhookCardSkeleton } from './webhook-card-skeleton';
import { WebhookSubscriptionActions } from './webhook-subscription-actions';

export function WebhookCards() {
  const entityHref = useEntityDetailHref();
  const t = useTranslations('webhooks');
  const tCreate = useTranslations('webhooks.createDialog');

  const audit = useAuditCardFields<WebhookSubscription>();
  const cardFields = useMemo(
    () => [
      { key: 'url', label: t('subscriptions.columns.url') },
      { key: 'status', label: t('table.status') },
      { key: 'events', label: t('subscriptions.columns.events') },
      ...audit.fields,
    ],
    [t, audit.fields]
  );
  const { arrange } = usePageCardFields(cardFields, { listId: 'webhooks.list' });
  const scope = useScopeFromParams();
  const subscriptions = useWebhooksStore((state) => state.subscriptions);
  const loading = useWebhooksStore((state) => state.loading);
  const search = useWebhooksStore((state) => state.search);
  const limit = useWebhooksStore((state) => state.limit);

  const hasActiveFilters = search.trim() !== '';

  if (!scope) {
    return null;
  }

  return (
    <CardGrid<WebhookSubscription>
      entities={subscriptions}
      loading={loading}
      emptyState={{
        icon: <Webhook />,
        title: t('subscriptions.empty'),
        description: hasActiveFilters ? '' : t('subscriptions.emptyDescription'),
        action: hasActiveFilters ? undefined : (
          <EntityCreateNavigateButton
            entitySegment="webhooks"
            label={tCreate('trigger')}
            icon={Plus}
            alwaysShowLabel
          />
        ),
      }}
      skeleton={{
        component: <WebhookCardSkeleton />,
        count: limit,
      }}
      renderHeader={(subscription) => (
        <CardHeader
          avatar={{
            initial: (subscription.description || 'W').charAt(0).toUpperCase(),
            size: 'lg',
            icon: <Webhook className="h-5 w-5 text-muted-foreground" />,
          }}
          title={subscription.description || t('subscriptions.noDescription')}
          actions={<WebhookSubscriptionActions subscription={subscription} scope={scope} />}
        />
      )}
      renderBody={(subscription) => (
        <CardBody
          items={arrange([
            {
              layout: 'stacked',
              key: 'url',
              label: {
                icon: <Link2 className="h-3 w-3" />,
                text: t('subscriptions.columns.url'),
              },
              value: (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-muted-foreground font-mono truncate">
                    {subscription.url}
                  </span>
                  <CopyToClipboard text={subscription.url} size="sm" variant="ghost" />
                </div>
              ),
            },
            {
              key: 'status',
              label: {
                icon: <Activity className="h-3 w-3" />,
                text: t('table.status'),
              },
              value: <WebhookActiveStatusLabel active={subscription.active} />,
            },
            {
              key: 'events',
              label: {
                icon: <Zap className="h-3 w-3" />,
                text: t('subscriptions.columns.events'),
              },
              value: (
                <Badge variant="secondary">
                  {t('eventCount', { count: subscription.eventTypes.length })}
                </Badge>
              ),
            },
            ...audit.items(subscription),
          ])}
        />
      )}
      getHref={(subscription) => entityHref('webhooks', subscription.id)}
      getLabel={(subscription) => subscription.description || t('subscriptions.noDescription')}
    />
  );
}
