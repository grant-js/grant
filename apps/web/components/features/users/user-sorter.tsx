import { useTranslations } from 'next-intl';
import { SortOrder, UserSortableField, UserSortInput } from '@grantjs/schema';

import { Sorter, type SortInput } from '@/components/common';
import { useUsersStore } from '@/stores/users.store';

interface UserSorterProps {
  /**
   * A relationship card's own sort. Without `onSortChange` the sorter drives the list page's
   * sort, as on the list page.
   */
  sort?: UserSortInput;
  onSortChange?: (field: UserSortableField, order: SortOrder) => void;
  /** Icon only, for a card's toolbar. */
  iconOnly?: boolean;
}

export function UserSorter({ sort: cardSort, onSortChange, iconOnly }: UserSorterProps = {}) {
  const t = useTranslations('users');

  const listSort = useUsersStore((state) => state.sort);
  const setListSort = useUsersStore((state) => state.setSort);
  const sort = onSortChange ? cardSort : listSort;
  const setSort = onSortChange ?? setListSort;

  const convertSort = (gqlSort?: UserSortInput): SortInput<UserSortableField> | undefined => {
    if (!gqlSort) return undefined;
    return {
      field: gqlSort.field,
      order: gqlSort.order,
    };
  };

  const handleSortChange = (field: UserSortableField, order: SortOrder) => {
    setSort(field, order);
  };

  const fields = Object.values(UserSortableField).map((field) => ({
    value: field,
    label: t(`sort.${field}`),
  }));

  return (
    <Sorter
      sort={convertSort(sort)}
      onSortChange={handleSortChange}
      fields={fields}
      defaultField={UserSortableField.Name}
      translationNamespace="users"
      iconOnly={iconOnly}
    />
  );
}
