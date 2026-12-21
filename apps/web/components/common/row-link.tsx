'use client';

import { type MouseEvent, type ReactNode } from 'react';

import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/**
 * Marks an element (a scroll area, a custom widget) whose clicks must never open the row or card
 * it sits in. Links, buttons, form controls, menu items and the like are skipped without it.
 */
const ROW_LINK_IGNORE_ATTRIBUTE = 'data-row-click-ignore';

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="combobox"]',
  `[${ROW_LINK_IGNORE_ATTRIBUTE}]`,
].join(',');

function hasSelectionIn(container: HTMLElement): boolean {
  const selection = typeof window === 'undefined' ? null : window.getSelection();
  if (!selection || selection.isCollapsed || selection.toString() === '') return false;
  return container.contains(selection.anchorNode) || container.contains(selection.focusNode);
}

/**
 * Whether a click on `container` (a table row or a card) belongs to something other than the row
 * link: a click that came through a portal (menu, popover, dialog opened from the row), one that
 * started on an interactive descendant, or the end of a text selection drag.
 */
function shouldIgnoreRowClick(
  event: Pick<MouseEvent, 'target' | 'defaultPrevented'>,
  container: HTMLElement
): boolean {
  if (event.defaultPrevented) return true;
  const target = event.target;
  // React events bubble through portals; the DOM does not.
  if (!(target instanceof Element) || !container.contains(target)) return true;
  const interactive = target.closest(INTERACTIVE_SELECTOR);
  if (interactive && container.contains(interactive)) return true;
  return hasSelectionIn(container);
}

/** Marks the link stretched over a card: for a right-click it is the card, not a link. */
const CARD_OVERLAY_ATTRIBUTE = 'data-row-link-overlay';

/**
 * Whether a right-click on `container` (a table row or a card) keeps the browser's own menu:
 * Shift+right-click, a touch long-press, a right-click on a link (the row's name link keeps its
 * "open in new tab"), a control, a text input or selected text, or one that came through a portal.
 * The link stretched over a card does not count as a link.
 */
export function shouldIgnoreContextMenu(
  event: Pick<MouseEvent, 'target' | 'defaultPrevented' | 'shiftKey' | 'nativeEvent'>,
  container: HTMLElement
): boolean {
  if (event.shiftKey || event.defaultPrevented) return true;
  if ((event.nativeEvent as { pointerType?: string } | undefined)?.pointerType === 'touch') {
    return true;
  }
  const target = event.target;
  if (!(target instanceof Element) || !container.contains(target)) return true;
  const interactive = target.closest(INTERACTIVE_SELECTOR);
  if (
    interactive &&
    container.contains(interactive) &&
    !interactive.hasAttribute(CARD_OVERLAY_ATTRIBUTE)
  ) {
    return true;
  }
  return hasSelectionIn(container);
}

export interface RowLinkProps {
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  onAuxClick?: (event: MouseEvent<HTMLElement>) => void;
}

function rowAnchor(container: HTMLElement): HTMLAnchorElement | null {
  return container.querySelector<HTMLAnchorElement>('a[data-row-link-anchor]');
}

function openInNewTab(anchor: HTMLAnchorElement) {
  // `href` is the anchor's resolved URL, locale prefix included.
  window.open(anchor.href, '_blank', 'noopener,noreferrer');
}

const ROW_LINK_PROPS: RowLinkProps = {
  onClick: (event) => {
    const row = event.currentTarget;
    if (event.button !== 0 || shouldIgnoreRowClick(event, row)) return;
    const anchor = rowAnchor(row);
    if (!anchor) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      openInNewTab(anchor);
      return;
    }
    // The row's own link takes the click, so it navigates exactly as a click on it would.
    anchor.click();
  },
  onAuxClick: (event) => {
    const row = event.currentTarget;
    if (event.button !== 1 || shouldIgnoreRowClick(event, row)) return;
    const anchor = rowAnchor(row);
    if (!anchor) return;
    event.preventDefault();
    openInNewTab(anchor);
  },
};

/**
 * The one mechanism that makes a whole table row or card open an entity's page. Spread the result
 * on the row or card element, which must hold a `RowLinkAnchor` or `CardLinkOverlay`; it adds
 * nothing without an `href`.
 *
 * The accessible, keyboard-focusable link is that real anchor: it is what screen readers announce
 * and Enter activates, and a click on it (or a right-click "open in new tab") is the browser's
 * own. A click on a part of the row that is not interactive is handed to the anchor: it opens the
 * page, or a new tab with Cmd/Ctrl/Shift held, or with the middle button.
 */
export function rowLinkProps(href: string | null | undefined): RowLinkProps {
  return href ? ROW_LINK_PROPS : {};
}

const FOCUS_RING =
  'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1';

/**
 * The link of a table row: wraps the content of the row's first data cell. A control inside that
 * content (a count chip, a copy button) or a portal opened from it must not also follow the link,
 * which a click on a descendant of an anchor otherwise does.
 */
export function RowLinkAnchor({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      onClick={(event) => {
        const target = event.target;
        const link = event.currentTarget;
        const inner = target instanceof Element ? target.closest(INTERACTIVE_SELECTOR) : null;
        if (!(target instanceof Element) || !link.contains(target) || (inner && inner !== link)) {
          event.preventDefault();
        }
      }}
      className={cn('block min-w-0 truncate text-inherit', FOCUS_RING)}
      data-row-link-anchor=""
    >
      {children}
    </Link>
  );
}

/**
 * The link of a card: an anchor stretched over it, under the card's content, so a click on a gap
 * and a right-click "open in new tab" reach it natively. The content sits above it (see CardGrid).
 */
export function CardLinkOverlay({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      data-row-link-anchor=""
      data-row-link-overlay=""
      className="absolute inset-0 z-0 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {/* The accessible name as text: an `aria-label` makes some browsers show it as a tooltip
          over the whole card. */}
      <span className="sr-only">{label}</span>
    </Link>
  );
}
