'use client';

import { useTranslations } from 'next-intl';
import { PermissionSortableField, PermissionSortInput, SortOrder } from '@grantjs/schema';

import { Sorter, type SortInput } from '@/components/common';
import { usePermissionsStore } from '@/stores/permissions.store';

interface PermissionSorterProps {
  /**
   * A relationship card's own sort. Without `onSortChange` the sorter drives the list page's
   * sort, as on the list page.
   */
  sort?: PermissionSortInput;
  onSortChange?: (field: PermissionSortableField, order: SortOrder) => void;
  /** Icon only, for a card's toolbar. */
  iconOnly?: boolean;
}

export function PermissionSorter({
  sort: cardSort,
  onSortChange,
  iconOnly,
}: PermissionSorterProps = {}) {
  const t = useTranslations('permissions');

  const listSort = usePermissionsStore((state) => state.sort);
  const setListSort = usePermissionsStore((state) => state.setSort);
  const sort = onSortChange ? cardSort : listSort;
  const setSort = onSortChange ?? setListSort;

  const convertSort = (
    gqlSort?: PermissionSortInput
  ): SortInput<PermissionSortableField> | undefined => {
    if (!gqlSort) return undefined;
    return {
      field: gqlSort.field,
      order: gqlSort.order,
    };
  };

  const handleSortChange = (field: PermissionSortableField, order: SortOrder) => {
    setSort(field, order);
  };

  const fields = [
    {
      value: PermissionSortableField.Name,
      label: t('sort.name'),
    },
    {
      value: PermissionSortableField.Action,
      label: t('sort.action'),
    },
  ];

  return (
    <Sorter
      sort={convertSort(sort)}
      onSortChange={handleSortChange}
      fields={fields}
      defaultField={PermissionSortableField.Name}
      translationNamespace="permissions"
      iconOnly={iconOnly}
    />
  );
}
