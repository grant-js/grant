'use client';

import { type ReactNode } from 'react';

import { BaseEntity, EmptyState, EmptyStateProps, SkeletonConfig } from '@/components/common';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';

import { RowActionsMenuScope } from './row-actions-menu';
import { CardLinkOverlay, rowLinkProps } from './row-link';

export interface CardGridProps<TEntity extends BaseEntity> {
  entities: TEntity[];
  loading: boolean;
  emptyState: EmptyStateProps;
  skeleton: SkeletonConfig;
  gridClassName?: string;
  cardClassName?: string;
  renderHeader: (entity: TEntity) => ReactNode;
  renderBody?: (entity: TEntity) => ReactNode;
  renderFooter?: (entity: TEntity) => ReactNode;
  /**
   * Makes the whole card open the page this returns for an entity (see `rowLinkProps`). The
   * card's real link is an anchor stretched under its content, named by `getLabel`; a click
   * anywhere else on the card that is not itself interactive follows it. An entity with no href
   * gets a plain card.
   */
  getHref?: (entity: TEntity) => string | null | undefined;
  /** The link's accessible name, usually the entity's name. Required with `getHref`. */
  getLabel?: (entity: TEntity) => string;
}

function LinkableCard({
  href,
  label,
  className,
  children,
}: {
  href?: string | null;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <RowActionsMenuScope>
      {(menuHandlers) => (
        <Card
          {...rowLinkProps(href)}
          {...menuHandlers}
          className={cn(
            // `isolate`: the card's own layers (link overlay under header/body/footer) stay inside
            // the card, under the page's sticky toolbar and footer.
            'group relative isolate h-full',
            href && 'cursor-pointer transition-shadow hover:shadow-md',
            className
          )}
          data-row-link={href ? '' : undefined}
        >
          {href ? <CardLinkOverlay href={href} label={label} /> : null}
          {children}
        </Card>
      )}
    </RowActionsMenuScope>
  );
}

export function CardGrid<TEntity extends BaseEntity>({
  entities,
  loading,
  emptyState,
  skeleton,
  renderHeader,
  renderBody,
  renderFooter,
  gridClassName,
  cardClassName,
  getHref,
  getLabel,
}: CardGridProps<TEntity>) {
  return (
    <>
      {entities.length === 0 && !loading ? (
        <div className="flex grow justify-center">
          <EmptyState
            icon={emptyState.icon}
            title={emptyState.title}
            description={emptyState.description}
            action={emptyState.action}
          />
        </div>
      ) : (
        <div
          className={cn(
            'p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4',
            gridClassName
          )}
        >
          {loading ? (
            <>
              {Array.from({ length: skeleton.count }).map((_, i) => (
                <div key={i}>{skeleton.component}</div>
              ))}
            </>
          ) : (
            entities.map((entity) => (
              <LinkableCard
                key={entity.id}
                href={getHref?.(entity)}
                label={getLabel?.(entity) ?? ''}
                className={cardClassName}
              >
                {/* Above the card's link overlay, so its own controls take their clicks. */}
                <CardHeader className="relative z-10 flex flex-row items-start justify-between space-y-0 pb-1">
                  {renderHeader(entity)}
                </CardHeader>

                {renderBody && (
                  <CardContent className="relative z-10 pt-0 flex-1">
                    {renderBody(entity)}
                  </CardContent>
                )}

                {renderFooter && (
                  <CardFooter className="relative z-10 px-6 mt-auto">
                    {renderFooter(entity)}
                  </CardFooter>
                )}
              </LinkableCard>
            ))
          )}
        </div>
      )}
    </>
  );
}
