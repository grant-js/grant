'use client';

import { useTranslations } from 'next-intl';
import { TagColor } from '@grantjs/constants';
import { Tag } from '@grantjs/schema';
import { Tag as TagIcon } from 'lucide-react';

import { CardBody, CardGrid, CardHeader, useAuditCardFields } from '@/components/common';
import { usePageCardFields } from '@/hooks/common';
import { useTagsStore } from '@/stores/tags.store';

import { TagActions } from './tag-actions';
import { TagCardSkeleton } from './tag-card-skeleton';
import { TagCreateDialog } from './tag-create-dialog';

export function TagCards() {
  const t = useTranslations('tags');
  const audit = useAuditCardFields<Tag>();
  const { arrange } = usePageCardFields(audit.fields, { listId: 'tags.list' });
  const { tags, loading, limit, search } = useTagsStore();

  return (
    <CardGrid<Tag>
      entities={tags}
      loading={loading}
      emptyState={{
        icon: <TagIcon />,
        title: search ? t('noSearchResults.title') : t('noTags.title'),
        description: search ? t('noSearchResults.description') : t('noTags.description'),
        action: search ? undefined : <TagCreateDialog triggerAlwaysShowLabel />,
      }}
      skeleton={{
        component: <TagCardSkeleton />,
        count: limit,
      }}
      renderHeader={(tag: Tag) => (
        <CardHeader
          avatar={{
            initial: tag.name.charAt(0),
            size: 'lg',
          }}
          title={tag.name}
          description={tag.color}
          color={tag.color as TagColor}
          actions={<TagActions tag={tag} />}
        />
      )}
      renderBody={(tag: Tag) => <CardBody items={arrange(audit.items(tag))} />}
    />
  );
}
