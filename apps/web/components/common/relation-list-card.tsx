'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { SortOrder } from '@grantjs/schema';

import { Avatar } from '@/components/common/avatar';
import { DataTable, type DataTableColumnConfig } from '@/components/common/data-table';
import { DataTableColumnToggle } from '@/components/common/data-table-column-toggle';
import {
  DETAIL_ENTITY_LINK_SKELETON,
  detailEntityLinkColumn,
  type DetailLinkedEntity,
} from '@/components/common/detail-entity-link-column';
import {
  DETAIL_ICON_ONLY_COLUMN,
  DETAIL_ICON_ONLY_PRIMARY_CONTENT_COLUMN_CLASS,
  DETAIL_ICON_ONLY_SKELETON,
  DETAIL_TEXT_COLUMN,
  DetailTableIconCell,
} from '@/components/common/detail-table-layout';
import { FeatureModuleCard } from '@/components/common/feature-module-card';
import { Pagination } from '@/components/common/pagination';
import { RefreshButton } from '@/components/common/refresh-button';
import { Search } from '@/components/common/search';
import { Toolbar, toolbarGrow } from '@/components/common/toolbar';
import { useDataTableColumnState } from '@/hooks/common/use-data-table-column-state';
import {
  type RelationPageSort,
  type RelationPageTarget,
  useRelationPage,
} from '@/hooks/common/use-relation-preview';
import { translateNameKey } from '@/lib/translate-or-raw';
import { getUserEmail } from '@/lib/user-email';

/** Rows per page of a relationship card. */
const RELATION_LIST_PAGE_SIZE = 10;

const LINKED_ENTITY: Record<RelationPageTarget['relation'], DetailLinkedEntity> = {
  groups: 'group',
  users: 'user',
  roles: 'role',
};

/** The list page of the related entities, whose search placeholder and headers the card uses. */
const LIST_MESSAGES: Record<RelationPageTarget['relation'], string> = {
  groups: 'groups',
  users: 'users',
  roles: 'roles',
};

/** Every relationship card starts sorted by name, as the API sorts it without a sort. */
const DEFAULT_SORT: RelationPageSort = { field: 'name', order: SortOrder.Asc };

interface RelatedItem {
  id: string;
  name: string;
  /** Groups and roles. */
  description?: string | null;
  /** Users only: their email gets its own column. */
  authenticationMethods?: ReadonlyArray<{ provider: string; providerId: string }> | null;
}

export type RelationListCardProps = RelationPageTarget & {
  entityId: string;
  /** Message namespace with `title`, `description`, `empty`, `emptyDescription`, `table.name`. */
  messages: string;
  icon: ReactNode;
  /**
   * The related list page's own sorter (`UserSorter`, `GroupSorter`, `RoleSorter`), driven by
   * the card's sort, so the card sorts by what the list sorts by.
   */
  sorter: (
    sort: RelationPageSort,
    onSortChange: (field: string, order: SortOrder) => void
  ) => ReactNode;
};

/**
 * A detail page's read-only list of one relationship (a permission's groups or users, a group's
 * members or roles, a role's users), a page at a time, each row linking to its own page. Its
 * toolbar is the list pages': refresh, search and sort, run in the API, and the column menu,
 * remembered per card like any table's. It edits nothing: assignments are changed where they
 * already are, on the user's or group's page. A viewer who may not list the related entities
 * sees "Not available", as in the list's count chip.
 */
export function RelationListCard({
  entity,
  relation,
  entityId,
  messages,
  icon,
  sorter,
}: RelationListCardProps) {
  const t = useTranslations(messages);
  const tList = useTranslations(LIST_MESSAGES[relation]);
  const tPreview = useTranslations('common.relationPreview');
  const tRoot = useTranslations();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<RelationPageSort>(DEFAULT_SORT);

  const target = { entity, relation } as RelationPageTarget;
  const { items, totalCount, loading, error, refetch } = useRelationPage(target, entityId, {
    page,
    limit: RELATION_LIST_PAGE_SIZE,
    search,
    sort,
  });
  const totalPages = Math.ceil(totalCount / RELATION_LIST_PAGE_SIZE);
  const linkedEntity = LINKED_ENTITY[relation];

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const handleSortChange = (field: string, order: SortOrder) => {
    setSort({ field, order });
    setPage(1);
  };

  const detailColumn: DataTableColumnConfig<RelatedItem> =
    relation === 'users'
      ? {
          key: 'email',
          header: tList('table.email'),
          ...DETAIL_TEXT_COLUMN,
          render: (item) => {
            const email = getUserEmail(item);
            return (
              <span
                className="block truncate text-sm text-muted-foreground"
                title={email}
                data-testid="relation-list-email"
              >
                {email ?? '—'}
              </span>
            );
          },
        }
      : {
          key: 'description',
          header: tList('table.description'),
          ...DETAIL_TEXT_COLUMN,
          render: (item) => (
            <span className="block truncate text-sm text-muted-foreground">
              {item.description ? translateNameKey(tRoot, item.description) : '—'}
            </span>
          ),
        };

  const columns: DataTableColumnConfig<RelatedItem>[] = [
    {
      key: 'icon',
      header: '',
      ...DETAIL_ICON_ONLY_COLUMN,
      render: (item) => (
        <DetailTableIconCell>
          <Avatar initial={item.name.charAt(0)} size="sm" />
        </DetailTableIconCell>
      ),
    },
    {
      key: 'name',
      header: t('table.name'),
      ...DETAIL_TEXT_COLUMN,
      className: DETAIL_ICON_ONLY_PRIMARY_CONTENT_COLUMN_CLASS,
      render: (item) => (
        <span className="block truncate text-sm font-medium" title={item.name}>
          {relation === 'users' ? item.name : translateNameKey(tRoot, item.name)}
        </span>
      ),
    },
    detailColumn,
    detailEntityLinkColumn<RelatedItem>(
      linkedEntity,
      (item) => item.id,
      (item) => item.name
    ),
  ];

  const tableId = `${entity}.${relation}`;
  const {
    visibleColumns,
    columnToggleItems,
    toggleColumn,
    resetColumns,
    moveColumn,
    filterSkeletonColumns,
  } = useDataTableColumnState(columns, { tableId });

  return (
    <FeatureModuleCard
      title={t('title')}
      description={t('description')}
      collapsible
      anchor={relation}
      toolbar={
        error ? undefined : (
          <Toolbar
            fullWidth
            alwaysRow
            items={[
              <RefreshButton
                key="refresh"
                onRefresh={() => void refetch()}
                loading={loading}
                iconOnly
              />,
              toolbarGrow(
                <Search
                  search={search}
                  onSearchChange={handleSearchChange}
                  placeholder={tList('search.placeholder')}
                  grow
                />,
                'search'
              ),
              <span key="sorter">{sorter(sort, handleSortChange)}</span>,
              <DataTableColumnToggle
                key="columns"
                columns={columnToggleItems}
                onToggle={toggleColumn}
                onReset={resetColumns}
                onMove={moveColumn}
              />,
            ]}
          />
        )
      }
      footer={
        !error && totalPages > 1 ? (
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        ) : undefined
      }
    >
      {error ? (
        <p className="text-sm text-muted-foreground" data-testid="relation-list-unavailable">
          {tPreview('notAvailable')}
        </p>
      ) : (
        <DataTable
          tableId={tableId}
          data={items ?? []}
          columns={visibleColumns}
          loading={loading}
          emptyState={{ icon, title: t('empty'), description: t('emptyDescription') }}
          skeletonConfig={{
            columns: filterSkeletonColumns([
              DETAIL_ICON_ONLY_SKELETON,
              { key: 'name', type: 'text', ...DETAIL_TEXT_COLUMN },
              { key: detailColumn.key, type: 'text', ...DETAIL_TEXT_COLUMN },
              DETAIL_ENTITY_LINK_SKELETON,
            ]),
            rowCount: 3,
          }}
        />
      )}
    </FeatureModuleCard>
  );
}
