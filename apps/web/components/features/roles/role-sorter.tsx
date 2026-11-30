import { useTranslations } from 'next-intl';
import { RoleSortableField, RoleSortInput, SortOrder } from '@grantjs/schema';

import { Sorter, type SortInput } from '@/components/common';
import { useRolesStore } from '@/stores/roles.store';

interface RoleSorterProps {
  /**
   * A relationship card's own sort. Without `onSortChange` the sorter drives the list page's
   * sort, as on the list page.
   */
  sort?: RoleSortInput;
  onSortChange?: (field: RoleSortableField, order: SortOrder) => void;
  /** Icon only, for a card's toolbar. */
  iconOnly?: boolean;
}

export function RoleSorter({ sort: cardSort, onSortChange, iconOnly }: RoleSorterProps = {}) {
  const t = useTranslations('roles');

  const listSort = useRolesStore((state) => state.sort);
  const setListSort = useRolesStore((state) => state.setSort);
  const sort = onSortChange ? cardSort : listSort;
  const setSort = onSortChange ?? setListSort;

  const convertSort = (gqlSort?: RoleSortInput): SortInput<RoleSortableField> | undefined => {
    if (!gqlSort) return undefined;
    return {
      field: gqlSort.field,
      order: gqlSort.order,
    };
  };

  const handleSortChange = (field: RoleSortableField, order: SortOrder) => {
    setSort(field, order);
  };

  const fields = [
    {
      value: RoleSortableField.Name,
      label: t('sort.name'),
    },
  ];

  return (
    <Sorter
      sort={convertSort(sort)}
      onSortChange={handleSortChange}
      fields={fields}
      defaultField={RoleSortableField.Name}
      translationNamespace="roles"
      iconOnly={iconOnly}
    />
  );
}
