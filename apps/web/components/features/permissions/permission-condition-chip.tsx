'use client';

import { useTranslations } from 'next-intl';

import { ChipPopover } from '@/components/common/chip-popover';
import { CopyToClipboard } from '@/components/common/copy-to-clipboard';
import { hasPermissionCondition } from '@/lib/permission-label';

interface PermissionConditionChipProps {
  /** The permission's condition, as the list query returns it. */
  condition: unknown;
}

/**
 * "Yes" or "No" under a Condition header or label, so the two read apart at a glance; the full
 * "Has condition" / "No condition" is the chip's accessible name and its tooltip. "Yes" is the
 * filled chip that opens like the relationship count chips and shows the condition as read-only
 * JSON to scroll and copy; "No" is a lighter outline. The condition is edited on the permission's
 * own page.
 */
export function PermissionConditionChip({ condition }: PermissionConditionChipProps) {
  const t = useTranslations('permissions.conditionChip');
  const hasCondition = hasPermissionCondition(condition);
  const json = hasCondition ? JSON.stringify(condition, null, 2) : '';
  const meaning = hasCondition ? t('has') : t('none');

  return (
    <ChipPopover
      label={
        <>
          <span aria-hidden="true">{hasCondition ? t('yes') : t('no')}</span>
          <span className="sr-only">{meaning}</span>
        </>
      }
      title={meaning}
      hasContent={hasCondition}
      plainVariant="outline"
      contentClassName="w-96 max-w-[calc(100vw-2rem)]"
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-1">
        <span className="text-sm font-medium">{t('title')}</span>
        <CopyToClipboard text={json} />
      </div>
      <pre
        className="max-h-72 overflow-auto rounded bg-muted p-2 font-mono text-xs select-text"
        data-testid="permission-condition-json"
      >
        {json}
      </pre>
    </ChipPopover>
  );
}
