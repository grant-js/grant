'use client';

import { useTranslations } from 'next-intl';
import { GroupSortableField, GroupSortInput, SortOrder } from '@grantjs/schema';

import { Sorter, type SortInput } from '@/components/common';
import { useGroupsStore } from '@/stores/groups.store';

interface GroupSorterProps {
  /**
   * A relationship card's own sort. Without `onSortChange` the sorter drives the list page's
   * sort, as on the list page.
   */
  sort?: GroupSortInput;
  onSortChange?: (field: GroupSortableField, order: SortOrder) => void;
  /** Icon only, for a card's toolbar. */
  iconOnly?: boolean;
}

export function GroupSorter({ sort: cardSort, onSortChange, iconOnly }: GroupSorterProps = {}) {
  const t = useTranslations('groups');

  const listSort = useGroupsStore((state) => state.sort);
  const setListSort = useGroupsStore((state) => state.setSort);
  const sort = onSortChange ? cardSort : listSort;
  const setSort = onSortChange ?? setListSort;

  const convertSort = (gqlSort?: GroupSortInput): SortInput<GroupSortableField> | undefined => {
    if (!gqlSort) return undefined;
    return {
      field: gqlSort.field,
      order: gqlSort.order,
    };
  };

  const handleSortChange = (field: GroupSortableField, order: SortOrder) => {
    setSort(field, order);
  };

  const fields = [
    {
      value: GroupSortableField.Name,
      label: t('sort.name'),
    },
  ];

  return (
    <Sorter
      sort={convertSort(sort)}
      onSortChange={handleSortChange}
      fields={fields}
      defaultField={GroupSortableField.Name}
      translationNamespace="groups"
      iconOnly={iconOnly}
      showLabel={false}
    />
  );
}
