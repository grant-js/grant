'use client';

import { type ReactNode, useContext, useEffect, useId, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, MoreVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';

import { BaseEntity } from './common-types';
import { useCopyText } from './copy-to-clipboard';
import { RowActionsMenuContext } from './row-actions-menu';

export interface ActionItem<TEntity extends BaseEntity> {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: (entity: TEntity) => void;
  variant?: 'default' | 'destructive';
  className?: string;
}

export interface ActionsProps<TEntity extends BaseEntity> {
  entity: TEntity;
  actions: ActionItem<TEntity>[];
  triggerClassName?: string;
  contentClassName?: string;
  align?: 'start' | 'center' | 'end';
  onOpenChange?: (open: boolean) => void;
  /**
   * The menu's actions are not known yet (permissions are checked when the menu first opens).
   * The open menu shows a loading row. The trigger stays enabled whatever this says: it is
   * what starts the permission checks, so disabling or hiding it would deadlock the menu.
   */
  isLoading?: boolean;
}

function ActionsMenuContent<TEntity extends BaseEntity>({
  entity,
  actions,
  isLoading,
  className,
  align,
  onCloseAutoFocus,
}: Pick<ActionsProps<TEntity>, 'entity' | 'actions' | 'isLoading' | 'align'> & {
  className?: string;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const t = useTranslations('common');
  const copyText = useCopyText();

  return (
    <DropdownMenuContent
      align={align}
      className={className}
      aria-busy={isLoading}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {/* Needs no permission, so it is there while the others are still being checked. */}
      <DropdownMenuItem
        data-testid="actions-copy-id"
        onClick={() => void copyText(entity.id, { successMessage: t('idCopied') })}
      >
        <Copy className="mr-2 h-4 w-4" />
        {t('copyId')}
      </DropdownMenuItem>
      {isLoading ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled data-testid="actions-loading">
            <Spinner className="mr-2 h-4 w-4" />
            {t('loading')}
          </DropdownMenuItem>
        </>
      ) : actions.length > 0 ? (
        <>
          <DropdownMenuSeparator />
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.key}
              onClick={() => action.onClick(entity)}
              className={action.className}
              variant={action.variant}
            >
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ))}
        </>
      ) : null}
    </DropdownMenuContent>
  );
}

/**
 * An entity's context menu. The trigger is always there and always enabled; the menu starts
 * with "Copy ID" (for every entity, no permission needed), then lists the actions the user may
 * take (forbidden ones are left out by the caller), or a loading row while they are being
 * checked.
 *
 * Inside a `RowActionsMenuScope` (a table row, a card) a right-click on the row opens the same
 * menu at the pointer: the same items, and `onOpenChange(true)` fires as it does for the button.
 */
export function Actions<TEntity extends BaseEntity>({
  entity,
  actions,
  triggerClassName,
  contentClassName,
  align = 'end',
  onOpenChange,
  isLoading,
}: ActionsProps<TEntity>) {
  const a11y = useTranslations('common.accessibility');
  const rowMenu = useContext(RowActionsMenuContext);
  const id = useId();

  const register = rowMenu?.register;
  useEffect(() => register?.(id), [register, id]);

  const pointerMenu = rowMenu?.ownerId === id ? rowMenu.point : null;
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const isPointerMenuOpen = pointerMenu !== null;
  useEffect(() => {
    // The permission checks start on first open, however the menu was opened.
    if (isPointerMenuOpen) onOpenChangeRef.current?.(true);
  }, [isPointerMenuOpen]);

  return (
    <>
      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className={`h-8 w-8 p-0 ${triggerClassName || ''}`}>
            <span className="sr-only">{a11y('openMenu')}</span>
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <ActionsMenuContent
          entity={entity}
          actions={actions}
          isLoading={isLoading}
          align={align}
          className={contentClassName}
        />
      </DropdownMenu>
      {pointerMenu && rowMenu && (
        <DropdownMenu
          open
          onOpenChange={(open) => {
            if (open) return;
            rowMenu.close();
            onOpenChange?.(false);
          }}
        >
          <DropdownMenuTrigger asChild>
            {/* A point at the pointer for the menu to open from. */}
            <span
              aria-hidden
              data-testid="actions-context-anchor"
              className="pointer-events-none fixed size-0"
              style={{ left: pointerMenu.x, top: pointerMenu.y }}
            />
          </DropdownMenuTrigger>
          <ActionsMenuContent
            entity={entity}
            actions={actions}
            isLoading={isLoading}
            align="start"
            className={contentClassName}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              rowMenu.restoreFocus();
            }}
          />
        </DropdownMenu>
      )}
    </>
  );
}
