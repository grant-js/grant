'use client';

import { type RefObject, useEffect } from 'react';

import { readRelationAnchor, type RelationAnchor } from '@/lib/relation-anchor';

/** How long after the card appears it keeps itself in view while the content above settles. */
const SETTLE_MS = 1500;

/**
 * Brings a relationship card into view when the URL's hash names it: when the card first
 * renders (a "View all" link or a pasted URL), and on back, forward and hash changes. `reveal`
 * runs first, so a collapsed card opens before it is scrolled to. Cards above may still be
 * loading and push it down, so it is scrolled again as the layout settles, until the reader
 * scrolls or a short time has passed. The sticky header offset is the card's `scroll-margin-top`.
 */
export function useRelationAnchor(
  anchor: RelationAnchor | undefined,
  ref: RefObject<HTMLElement | null>,
  reveal?: () => void
): void {
  useEffect(() => {
    if (!anchor || typeof window === 'undefined') return;

    let timers: number[] = [];
    let stopped = false;
    const stop = () => {
      stopped = true;
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    };

    const bringIntoView = () => {
      if (readRelationAnchor(window.location.hash) !== anchor) return;
      stopped = false;
      reveal?.();
      const scroll = () => {
        if (stopped) return;
        ref.current?.scrollIntoView({ block: 'start' });
      };
      window.requestAnimationFrame(scroll);
      timers.push(window.setTimeout(scroll, 300), window.setTimeout(scroll, 800));
      timers.push(window.setTimeout(stop, SETTLE_MS));
    };

    // The reader taking over the scroll ends the settling.
    const userScroll = () => stop();
    window.addEventListener('wheel', userScroll, { passive: true });
    window.addEventListener('touchmove', userScroll, { passive: true });
    window.addEventListener('keydown', userScroll);
    window.addEventListener('hashchange', bringIntoView);
    window.addEventListener('popstate', bringIntoView);
    bringIntoView();

    return () => {
      stop();
      window.removeEventListener('wheel', userScroll);
      window.removeEventListener('touchmove', userScroll);
      window.removeEventListener('keydown', userScroll);
      window.removeEventListener('hashchange', bringIntoView);
      window.removeEventListener('popstate', bringIntoView);
    };
    // `reveal` is a fresh closure each render; the anchor and the element are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor, ref]);
}
