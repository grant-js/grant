'use client';

import { useTranslations } from 'next-intl';
import { getTagBorderClasses, TagColor } from '@grantjs/constants';
import { Tag } from '@grantjs/schema';
import { Tag as TagIcon } from 'lucide-react';

import {
  AUDIT_SKELETON_COLUMNS,
  Avatar,
  DataTable,
  type DataTableColumnConfig,
  type TableSkeletonColumnConfig,
  useAuditColumns,
} from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { usePageTableColumnVisibility } from '@/hooks/common';
import { DATA_TABLE_AVATAR_COLUMN_WIDTH } from '@/lib/detail-table-column-width';
import { useTagsStore } from '@/stores/tags.store';

import { TagActions } from './tag-actions';
import { TagCreateDialog } from './tag-create-dialog';

const TABLE_ID = 'tags.list';

export function TagTable() {
  const t = useTranslations('tags');
  const { tags, loading } = useTagsStore();

  const auditColumns = useAuditColumns<Tag>();
  const columns: DataTableColumnConfig<Tag>[] = [
    {
      key: 'avatar',
      header: '',
      width: DATA_TABLE_AVATAR_COLUMN_WIDTH,
      className: 'pl-4',
      render: (tag: Tag) => (
        <Avatar
          initial={tag.name.charAt(0)}
          size="md"
          className={
            tag.color ? `border-2 ${getTagBorderClasses(tag.color as TagColor)}` : undefined
          }
        />
      ),
    },
    {
      key: 'name',
      header: t('table.name'),
      width: '240px',
      render: (tag: Tag) => <span className="text-sm font-medium">{tag.name}</span>,
    },
    {
      key: 'color',
      header: t('table.color'),
      width: '150px',
      render: (tag: Tag) => (
        <div className="flex items-center space-x-2">
          <Badge
            variant="outline"
            className={`w-3 h-3 rounded-full p-0 border-2 bg-transparent ${getTagBorderClasses(tag.color as TagColor)}`}
          />
          <span className="capitalize">{tag.color}</span>
        </div>
      ),
    },
    ...auditColumns,
  ];

  const { visibleColumns, filterSkeletonColumns } = usePageTableColumnVisibility(columns, {
    tableId: TABLE_ID,
  });

  const skeletonConfig: { columns: TableSkeletonColumnConfig[]; rowCount?: number } = {
    columns: filterSkeletonColumns([
      { key: 'avatar', type: 'avatar-only' },
      { key: 'name', type: 'text' },
      { key: 'color', type: 'text' },
      ...AUDIT_SKELETON_COLUMNS,
    ]),
    rowCount: 5,
  };

  return (
    <DataTable
      tableId={TABLE_ID}
      data={tags}
      columns={visibleColumns}
      loading={loading}
      emptyState={{
        icon: <TagIcon />,
        title: t('noTags.title'),
        description: t('noTags.description'),
        action: <TagCreateDialog triggerAlwaysShowLabel />,
      }}
      actionsColumn={{
        render: (tag) => <TagActions tag={tag} />,
      }}
      skeletonConfig={skeletonConfig}
    />
  );
}
