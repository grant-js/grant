'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';

export interface CardSkeletonProps {
  className?: string;
  /** How many one-row fields (label left, value right) the body shows. Default 5. */
  rows?: number;
}

const VALUE_WIDTHS = ['w-16', 'w-24', 'w-20', 'w-28'];

/** The loading shape of a card: header, then one row per field, no footer. */
export function CardSkeleton({ className, rows = 5 }: CardSkeletonProps) {
  return (
    <div className="group relative h-full">
      <Card className={`h-full ${className || ''}`}>
        <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-1">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-full bg-muted animate-pulse" />
            <div className="min-w-0 space-y-2">
              <div className="h-4 w-32 bg-muted rounded animate-pulse" />
              <div className="h-3 w-28 bg-muted rounded animate-pulse" />
            </div>
          </div>
          <div className="h-8 w-8 shrink-0 rounded-md bg-muted animate-pulse" />
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-2">
            {Array.from({ length: rows }, (_, index) => (
              <div key={index} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1">
                  <div className="h-3 w-3 bg-muted rounded animate-pulse" />
                  <div className="h-3 w-14 bg-muted rounded animate-pulse" />
                </div>
                <div
                  className={`h-4 bg-muted rounded animate-pulse ${VALUE_WIDTHS[index % VALUE_WIDTHS.length]}`}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
