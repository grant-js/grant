'use client';

import { useTranslations } from 'next-intl';
import { ChevronRight, ExternalLink } from 'lucide-react';

import type { DataTableColumnConfig } from '@/components/common/data-table';
import { Button } from '@/components/ui/button';
import { useEntityDetailHref } from '@/hooks/common/use-entity-detail-href';
import { Link } from '@/i18n/navigation';
import {
  DATA_TABLE_OPEN_BUTTON_COLUMN_WIDTH,
  type DetailTableColumnWidthMode,
} from '@/lib/detail-table-column-width';
import type { EntitySegment } from '@/lib/entity-detail-url';

/** Related entities a detail page can link to; each has its own detail page. */
export type DetailLinkedEntity = 'user' | 'role' | 'group' | 'permission' | 'resource';

const DETAIL_LINKED_ENTITY_SEGMENT: Record<DetailLinkedEntity, EntitySegment> = {
  user: 'users',
  role: 'roles',
  group: 'groups',
  permission: 'permissions',
  resource: 'resources',
};

/**
 * A button to a related entity's detail page, labelled with its type and name, for a value shown
 * outside a table (a table row opens its page as a whole: see `getRowHref` on `DataTable`).
 */
export function DetailEntityLink({
  entity,
  entityId,
  name,
}: {
  entity: DetailLinkedEntity;
  entityId: string;
  name: string;
}) {
  const t = useTranslations('common.openEntity');
  const entityHref = useEntityDetailHref();
  const href = entityHref(DETAIL_LINKED_ENTITY_SEGMENT[entity], entityId);
  if (!href) return null;
  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={href} aria-label={t(entity, { name })}>
        <ChevronRight className="h-4 w-4" />
      </Link>
    </Button>
  );
}

/**
 * The go-to column for rows whose page is outside the app (a Grant scope's entry in the docs):
 * a trailing button opening it in a new tab, since a row cannot be a link to another site. A row whose
 * `getHref` returns nothing gets no link.
 */
export function detailExternalLinkColumn<T>(
  getHref: (item: T) => string | null | undefined,
  getLabel: (item: T) => string
): DataTableColumnConfig<T> {
  return {
    key: 'navigation',
    header: '',
    width: DATA_TABLE_OPEN_BUTTON_COLUMN_WIDTH,
    columnWidthMode: 'fixed',
    truncate: false,
    className: 'align-middle py-2 px-2',
    render: (item) => {
      const href = getHref(item);
      return href ? (
        <Button variant="outline" size="sm" asChild>
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={getLabel(item)}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </Button>
      ) : null;
    },
  };
}

export const DETAIL_ENTITY_LINK_SKELETON = {
  key: 'navigation',
  type: 'icon' as const,
  width: DATA_TABLE_OPEN_BUTTON_COLUMN_WIDTH,
  columnWidthMode: 'fixed' as const satisfies DetailTableColumnWidthMode,
};
