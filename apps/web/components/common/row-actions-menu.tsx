'use client';

import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import { shouldIgnoreContextMenu } from './row-link';

export interface RowActionsMenuContextValue {
  /** An `Actions` inside the row or card announces itself; returns the way to withdraw. */
  register: (id: string) => () => void;
  /** Where the pointer was when the menu was asked for, and which `Actions` shows it. */
  point: { x: number; y: number } | null;
  ownerId: string | null;
  close: () => void;
  /** Gives the focus back to the row's own menu button once the menu closes. */
  restoreFocus: () => void;
}

export const RowActionsMenuContext = createContext<RowActionsMenuContextValue | null>(null);

export interface RowActionsMenuHandlers {
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
}

/**
 * Lets a right-click on a table row or card open the actions menu of the `Actions` inside it, at
 * the pointer. Spread the handlers on the row or card element. The menu is that `Actions`' own
 * (same items, same permission checks on first open); this only says where and when to show it.
 * A row or card with no `Actions` inside keeps the browser's menu, as do the right-clicks
 * `shouldIgnoreContextMenu` lists.
 */
export function RowActionsMenuScope({
  children,
}: {
  children: (handlers: RowActionsMenuHandlers) => ReactNode;
}) {
  const ids = useRef<string[]>([]);
  const rowRef = useRef<HTMLElement | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; ownerId: string } | null>(null);

  const register = useCallback((id: string) => {
    ids.current = [...ids.current, id];
    return () => {
      ids.current = ids.current.filter((value) => value !== id);
    };
  }, []);
  const close = useCallback(() => setMenu(null), []);
  const restoreFocus = useCallback(() => {
    rowRef.current?.querySelector<HTMLElement>('button[aria-haspopup="menu"]')?.focus();
  }, []);

  const onContextMenu = useCallback((event: MouseEvent<HTMLElement>) => {
    const row = event.currentTarget;
    const ownerId = ids.current[0];
    if (!ownerId || shouldIgnoreContextMenu(event, row)) return;
    event.preventDefault();
    rowRef.current = row;
    setMenu({ x: event.clientX, y: event.clientY, ownerId });
  }, []);

  const value = useMemo<RowActionsMenuContextValue>(
    () => ({
      register,
      point: menu ? { x: menu.x, y: menu.y } : null,
      ownerId: menu?.ownerId ?? null,
      close,
      restoreFocus,
    }),
    [register, menu, close, restoreFocus]
  );

  return (
    <RowActionsMenuContext.Provider value={value}>
      {children({ onContextMenu })}
    </RowActionsMenuContext.Provider>
  );
}
