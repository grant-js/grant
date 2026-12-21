'use client';

import { type ReactNode, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Calendar, Clock } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { formatLocalizedDate, formatTimestamp } from '@/lib/utils';

import type { CardBodyItem } from './card-body';
import type { DataTableColumnConfig } from './data-table';
import type { TableSkeletonColumnConfig } from './table-skeleton';

/** What every entity with an audit trail carries. */
export interface AuditedEntity {
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
}

type AuditKey = 'createdAt' | 'updatedAt';

const AUDIT_KEYS: readonly AuditKey[] = ['createdAt', 'updatedAt'];

const AUDIT_LABEL_KEY = { createdAt: 'created', updatedAt: 'updated' } as const;

/** A date, with its full timestamp on hover. */
export function AuditDate({ value }: { value: Date | string | null | undefined }): ReactNode {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help text-muted-foreground">{formatLocalizedDate(value)}</span>
        </TooltipTrigger>
        <TooltipContent>{formatTimestamp(value)}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * The Created and Updated fields of an entity's cards, as regular fields: list them in the
 * card's field picker (`fields`, visible by default, last) and add the row to each card's body
 * (`items`). The one place a card shows its audit trail.
 */
export function useAuditCardFields<TEntity extends AuditedEntity>() {
  const t = useTranslations('common.audit');

  const fields = useMemo(
    () => AUDIT_KEYS.map((key) => ({ key, label: t(AUDIT_LABEL_KEY[key]) })),
    [t]
  );

  const items = useCallback(
    (entity: TEntity): CardBodyItem[] =>
      AUDIT_KEYS.map((key) => ({
        key,
        label: {
          icon:
            key === 'createdAt' ? <Calendar className="h-3 w-3" /> : <Clock className="h-3 w-3" />,
          text: t(AUDIT_LABEL_KEY[key]),
        },
        value: <AuditDate value={entity[key]} />,
      })),
    [t]
  );

  return { fields, items };
}

/** The Created and Updated columns of an entity's list table (see `useAuditCardFields`). */
export function useAuditColumns<TEntity extends AuditedEntity>(): DataTableColumnConfig<TEntity>[] {
  const t = useTranslations('common.audit');

  return useMemo(
    () =>
      AUDIT_KEYS.map((key) => ({
        key,
        header: t(AUDIT_LABEL_KEY[key]),
        width: '140px',
        render: (entity: TEntity) => <AuditDate value={entity[key]} />,
      })),
    [t]
  );
}

/** The skeleton of the columns `useAuditColumns` adds. */
export const AUDIT_SKELETON_COLUMNS: TableSkeletonColumnConfig[] = AUDIT_KEYS.map((key) => ({
  key,
  type: 'text',
}));
