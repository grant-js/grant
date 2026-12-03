'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ListFilter } from 'lucide-react';

import {
  hasPermissionCondition,
  type NameTranslator,
  permissionLabelParts,
  type PermissionLabelSource,
  permissionLabelText,
  withTranslatedResource,
} from '@/lib/permission-label';
import {
  type KeyTranslator,
  translateNameKey,
  translatePermissionField,
} from '@/lib/translate-or-raw';
import { cn } from '@/lib/utils';

/**
 * Names as a user reads them: a seeded catalogue resource arrives as an i18n key
 * (`resources.names.organizationMember`) and is translated; a custom name stays as it is.
 */
export function useNameTranslator(): NameTranslator {
  const tRoot = useTranslations();
  return useCallback(
    (name: string) => translateNameKey(tRoot as unknown as KeyTranslator, name),
    [tRoot]
  );
}

/**
 * A permission's name as a user reads it: a seeded permission is named by an i18n key
 * (`permissions.names.User.Read`), translated, or read as `Action Resource` when the catalogue
 * has no string for it; a custom name stays as it is.
 */
export function usePermissionName(): (permission: {
  name: string;
  action: string;
  resource?: { slug: string } | null;
}) => string {
  const tRoot = useTranslations();
  return useCallback(
    (permission) => translatePermissionField(tRoot as unknown as KeyTranslator, permission, 'name'),
    [tRoot]
  );
}

export interface PermissionLabelProps {
  permission: PermissionLabelSource;
  className?: string;
}

/**
 * A permission as a relationship lists it: the resource and, muted beside it, the action
 * (`Policy · policyGet`); a permission without a resource shows its name with the action. A small
 * filter mark sets apart permissions that have a condition. The action is short and stays whole
 * (up to half the width); the resource or name gives way first when space is short, and the whole
 * label is in the title.
 */
export function PermissionLabel({ permission, className }: PermissionLabelProps) {
  const t = useTranslations('permissions.conditionChip');
  const translateName = useNameTranslator();
  const shown = withTranslatedResource(permission, translateName);
  const { primary, secondary } = permissionLabelParts(shown);
  const conditioned = hasPermissionCondition(permission.condition);
  return (
    <span
      className={cn('flex min-w-0 items-baseline gap-1.5', className)}
      title={permissionLabelText(shown)}
    >
      <span className="min-w-0 truncate">{primary}</span>
      {secondary ? (
        <>
          <span aria-hidden="true" className="shrink-0 text-muted-foreground">
            ·
          </span>
          <span
            className="max-w-[50%] shrink-0 truncate text-muted-foreground"
            data-testid="permission-label-action"
          >
            {secondary}
          </span>
        </>
      ) : null}
      {conditioned ? (
        <ListFilter
          role="img"
          aria-label={t('has')}
          className="h-3 w-3 shrink-0 self-center text-muted-foreground"
          data-testid="permission-label-condition"
        />
      ) : null}
    </span>
  );
}
