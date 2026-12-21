'use client';

import { type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface CardBodyItem {
  /** Stable key: what a card view's field picker shows, hides and orders (`usePageCardFields`). */
  key?: string;
  label: {
    icon?: ReactNode;
    text: string;
  };
  value: ReactNode;
  /**
   * `inline` (default): label left, value right on one row, for counts and short values.
   * `stacked`: label above the value, for values that need the card's full width (client IDs,
   * URLs with a copy button, long text).
   */
  layout?: 'inline' | 'stacked';
  className?: string;
}

export interface CardBodyProps {
  items: CardBodyItem[];
  className?: string;
  itemSpacing?: 'sm' | 'md' | 'lg'; // Spacing between items
}

/**
 * Values use the labels' size (`text-xs`, as badges and count chips do). A value component that
 * sets its own `text-sm` or `text-base` (status labels shared with tables and detail pages) is
 * brought down to it here, so every card row reads at one size.
 */
const VALUE_TEXT_CLASS = 'text-xs [&_.text-sm]:text-xs [&_.text-base]:text-xs';

export function CardBody({ items, className, itemSpacing = 'md' }: CardBodyProps) {
  const spacingClass = {
    sm: 'space-y-1.5',
    md: 'space-y-2',
    lg: 'space-y-3',
  }[itemSpacing];

  return (
    <div className={cn(spacingClass, className)}>
      {items.map((item, index) => {
        const label = (
          <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground font-medium">
            {item.label.icon && <span className="flex-shrink-0">{item.label.icon}</span>}
            {item.label.text}
          </div>
        );
        if (item.layout === 'stacked') {
          return (
            <div
              key={item.key ?? index}
              data-layout="stacked"
              className={cn('min-w-0 space-y-1', item.className)}
            >
              {label}
              <div className={cn('min-w-0', VALUE_TEXT_CLASS)}>{item.value}</div>
            </div>
          );
        }
        return (
          <div
            key={item.key ?? index}
            data-layout="inline"
            className={cn('flex min-w-0 items-center justify-between gap-3', item.className)}
          >
            {label}
            <div className={cn('flex min-w-0 justify-end text-right', VALUE_TEXT_CLASS)}>
              {item.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
