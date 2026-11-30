'use client';

import { useTranslations } from 'next-intl';
import { SortOrder, TagSortField } from '@grantjs/schema';

import { Sorter, type SortInput } from '@/components/common';
import { useTagsStore } from '@/stores/tags.store';

interface TagSorterProps {
  /**
   * A relationship card's own sort. Without `onSortChange` the sorter drives the list page's
   * sort, as on the list page.
   */
  sort?: { field: TagSortField; order: SortOrder };
  onSortChange?: (field: TagSortField, order: SortOrder) => void;
  /** Icon only, for a card's toolbar. */
  iconOnly?: boolean;
}

export function TagSorter({ sort: cardSort, onSortChange, iconOnly }: TagSorterProps = {}) {
  const t = useTranslations('tags');

  const listSort = useTagsStore((state) => state.sort);
  const setListSort = useTagsStore((state) => state.setSort);
  const sort = onSortChange ? cardSort : listSort;
  const setSort = onSortChange ?? setListSort;

  const convertSort = (gqlSort?: {
    field: TagSortField;
    order: SortOrder;
  }): SortInput<TagSortField> | undefined => {
    if (!gqlSort) return undefined;
    return {
      field: gqlSort.field,
      order: gqlSort.order,
    };
  };

  const handleSortChange = (field: TagSortField, order: SortOrder) => {
    setSort(field, order);
  };

  const fields = [
    {
      value: TagSortField.Name,
      label: t('sort.name'),
    },
    {
      value: TagSortField.Color,
      label: t('sort.color'),
    },
    {
      value: TagSortField.CreatedAt,
      label: t('sort.createdAt'),
    },
    {
      value: TagSortField.UpdatedAt,
      label: t('sort.updatedAt'),
    },
  ];

  return (
    <Sorter
      sort={convertSort(sort)}
      onSortChange={handleSortChange}
      fields={fields}
      defaultField={TagSortField.Name}
      translationNamespace="tags"
      iconOnly={iconOnly}
    />
  );
}
