'use client';

import {
  isValidElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { DataTableColGroup } from '@/components/common/data-table-colgroup';
import { RowActionsMenuScope } from '@/components/common/row-actions-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDataTableColumnState } from '@/hooks/common/use-data-table-column-state';
import {
  DATA_TABLE_CELL_PADDING_CLASS,
  fitColumnWidth,
  isChromeDataTableColumn,
  isDataTableColumnResizable,
  measureFitContentWidth,
  parseColumnWidthPx,
  resolveColumnBounds,
} from '@/lib/data-table-column-resize';
import { NO_DEFAULT_HIDDEN_COLUMN_KEYS } from '@/lib/detail-table-column-visibility';
import {
  DATA_TABLE_ACTIONS_COLUMN_WIDTH,
  dataTableMinWidthStyle,
  detailTableColumnStyle,
  type DetailTableColumnWidthMode,
  resolveChromeColumnWidth,
} from '@/lib/detail-table-column-width';
import { cn } from '@/lib/utils';

import { DataTableColumnResizeHandle } from './data-table-column-resize-handle';
import { EmptyState, type EmptyStateProps } from './empty-state';
import { RowLinkAnchor, rowLinkProps } from './row-link';
import { TableSkeleton, TableSkeletonColumnConfig } from './table-skeleton';

export interface DataTableColumnConfig<T> {
  key: string;
  header: string;
  /**
   * Default width. A width the user set by resizing takes its place, within min/max. For a
   * resizable, truncating column it is also the cap of the fitted default: the column starts as
   * wide as its longest content, but never wider than this.
   */
  width?: string;
  /** Smallest width in px the user can resize to. Default 64. */
  minWidth?: number;
  /** Largest width in px the user can resize to. Default 640. */
  maxWidth?: number;
  /**
   * Whether the header shows a resize handle. Default: on, except for chrome columns (checkbox,
   * icon, avatar) and columns without a header text.
   */
  enableResizing?: boolean;
  /** Set by `useDataTableColumnState`: the user's width and how to change it. Do not set by hand. */
  resize?: {
    width?: number;
    onChange: (key: string, width: number | null) => void;
  };
  /** When `fixed`, column keeps its width; default `fixed`. Use `min` for columns that share leftover space. */
  columnWidthMode?: DetailTableColumnWidthMode;
  className?: string;
  /**
   * Horizontal alignment of the header label and the cell content together, so they line up.
   * Default left.
   */
  align?: 'left' | 'center' | 'right';
  /** When false, the cell is not ellipsized (checkbox, icon, and similar chrome). Default true. */
  truncate?: boolean;
  /**
   * For a resizable column that does not truncate (rich or wrapping content): still start as wide
   * as its widest cell, within min/max. Truncating columns always do.
   */
  fitContent?: boolean;
  /** When false, column is always shown and excluded from the toggle menu. */
  enableHiding?: boolean;
  /** Overrides default hidden keys for this column. */
  defaultHidden?: boolean;
  /**
   * Set false when the cell holds its own controls (a copy button, a menu): it is then never
   * the row's link (see `getRowHref`), which falls to the next data column.
   */
  rowLink?: boolean;
  render: (item: T) => ReactNode;
}

export interface DataTableProps<T> {
  /** Stable id, unique across the app (e.g. `users.list`); scopes the saved column state. */
  tableId: string;
  data: T[];
  columns: DataTableColumnConfig<T>[];
  loading: boolean;
  emptyState: EmptyStateProps;
  actionsColumn?: {
    render: (item: T) => ReactNode;
  };
  skeletonConfig?: {
    columns?: TableSkeletonColumnConfig[];
    rowCount?: number;
  };
  /**
   * When it returns a node for an item, that item renders as one cell spanning every column
   * instead of a data row (e.g. a group header row).
   */
  fullWidthRow?: (item: T) => ReactNode | null | undefined;
  /**
   * Makes the whole row open the page this returns for an item (see `rowLinkProps`): the first
   * data column's content becomes the row's real link, and a click anywhere else on the row that
   * is not itself interactive (menu, chip, button, link) follows it. An item with no href gets a
   * plain row.
   */
  getRowHref?: (item: T) => string | null | undefined;
}

function resolveColumnWidthMode<T>(column: DataTableColumnConfig<T>): DetailTableColumnWidthMode {
  return column.columnWidthMode ?? 'fixed';
}

function resolveTableLayoutClass(): string {
  return 'table-fixed w-full';
}

/**
 * A user width makes the column fixed at that width, then a width fitted to the content (a
 * default, never saved); otherwise the declared layout stands.
 */
function resolveColumnLayout<T>(
  column: DataTableColumnConfig<T>,
  fittedWidth?: number
): {
  width?: string;
  mode: DetailTableColumnWidthMode;
} {
  // Chrome (checkbox, icon, avatar, open button): exactly the declared width, whatever the slack.
  if (isChromeDataTableColumn(column)) {
    return { width: resolveChromeColumnWidth(column.key, column.width), mode: 'fixed' };
  }
  const userWidth = column.resize?.width;
  if (userWidth !== undefined && isDataTableColumnResizable(column)) {
    return { width: `${userWidth}px`, mode: 'fixed' };
  }
  if (fittedWidth !== undefined) {
    return { width: `${fittedWidth}px`, mode: 'fixed' };
  }
  return { width: column.width, mode: resolveColumnWidthMode(column) };
}

function shouldTruncateDataTableColumn<T>(column: DataTableColumnConfig<T>): boolean {
  if (column.truncate === false) {
    return false;
  }

  if (column.truncate === true) {
    return true;
  }

  return !isChromeDataTableColumn(column);
}

/**
 * Columns whose default width is fitted to their content: resizable, truncating (or `fitContent`),
 * declared in px (fixed or min mode).
 */
function isFittableColumn<T>(column: DataTableColumnConfig<T>): boolean {
  return (
    isDataTableColumnResizable(column) &&
    (shouldTruncateDataTableColumn(column) || column.fitContent === true) &&
    parseColumnWidthPx(column.width) !== undefined
  );
}

/** Data columns get the shared horizontal padding; chrome columns keep their compact one. */
function dataCellPaddingClass<T>(column: DataTableColumnConfig<T>): string | undefined {
  return isChromeDataTableColumn(column) ? undefined : DATA_TABLE_CELL_PADDING_CLASS;
}

function alignClass<T>(column: DataTableColumnConfig<T>): string | undefined {
  if (column.align === 'center') return 'text-center';
  if (column.align === 'right') return 'text-right';
  return undefined;
}

/** Flex justification that aligns a block of cell content the same way as the header label. */
function alignJustifyClass<T>(column: DataTableColumnConfig<T>): string | undefined {
  if (column.align === 'center') return 'justify-center';
  if (column.align === 'right') return 'justify-end';
  return undefined;
}

function textFromReactNode(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') {
    return '';
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(textFromReactNode).filter(Boolean).join(' ');
  }

  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode; title?: string };
    if (typeof props.title === 'string' && props.title) {
      return props.title;
    }
    return textFromReactNode(props.children);
  }

  return '';
}

function DataTableCellContent({
  children,
  truncate,
  fitContent,
  justifyClass,
  columnKey,
}: {
  children: ReactNode;
  truncate: boolean;
  fitContent: boolean;
  justifyClass?: string;
  columnKey: string;
}) {
  if (!truncate) {
    // Not clipped, but measured, so the column can still start as wide as its content.
    if (fitContent) {
      return (
        <div
          className={cn('min-w-0 max-w-full', justifyClass && 'flex', justifyClass)}
          data-fit-content
          data-column-key={columnKey}
        >
          {children}
        </div>
      );
    }
    return justifyClass ? <div className={cn('flex', justifyClass)}>{children}</div> : children;
  }

  const title = textFromReactNode(children).trim();

  return (
    <div
      className="min-w-0 max-w-full truncate"
      title={title || undefined}
      data-fit-content
      data-column-key={columnKey}
    >
      {children}
    </div>
  );
}

/**
 * The actions column stays at the right edge while the table scrolls sideways. Its background is
 * opaque (the row's hover, selected and focus tints, flattened onto the page background), so the
 * cells that slide under it do not show through. Below popovers and menus (z-50).
 */
const ACTIONS_PINNED_CLASS =
  'sticky right-0 z-[1] bg-background group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))] group-data-[state=selected]/row:bg-muted';
const ACTIONS_PINNED_FOCUS_CLASS =
  'group-focus-within/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--background))]';
/** A hairline where the data cells end, so cells sliding under the pinned column read as cut. */
const ACTIONS_PINNED_EDGE_CLASS = 'shadow-[inset_1px_0_0_var(--border)]';

/**
 * A table whose caller keeps no column state (no picker) still resizes: the state, saved per user
 * and table like everywhere else, lives here. A caller that passes columns from
 * `useDataTableColumnState` / `usePageTableColumnVisibility` owns its state, so this adds nothing.
 */
export function DataTable<T>(props: DataTableProps<T>) {
  if (props.columns.some((column) => column.resize)) {
    return <DataTableView {...props} />;
  }
  return <SelfManagedDataTable {...props} />;
}

function SelfManagedDataTable<T>(props: DataTableProps<T>) {
  const { visibleColumns } = useDataTableColumnState(props.columns, {
    tableId: props.tableId,
    defaultHiddenKeys: NO_DEFAULT_HIDDEN_COLUMN_KEYS,
  });
  return <DataTableView {...props} columns={visibleColumns} />;
}

function DataTableView<T>({
  tableId,
  data,
  columns,
  loading,
  emptyState,
  actionsColumn,
  skeletonConfig,
  fullWidthRow,
  getRowHref,
}: DataTableProps<T>) {
  const hasData = data.length > 0;
  // The row link is the first data column, never an avatar, icon or button (chrome) column nor one
  // that opted out.
  const rowLinkColumnIndex = getRowHref
    ? columns.findIndex((column) => !isChromeDataTableColumn(column) && column.rowLink !== false)
    : -1;
  const showEmptyState = !hasData && !loading;
  const tableLayoutClass = resolveTableLayoutClass();
  const rootRef = useRef<HTMLDivElement>(null);
  // Widths fitted to the content, per column key. Measured once per table mount (and again for a
  // column whose user width was reset); never saved.
  const [fitted, setFitted] = useState<Record<string, number>>({});
  const measuredKeys = useRef<Set<string>>(new Set());
  const previousUserWidths = useRef<Record<string, number | undefined>>({});
  const pendingRemeasure = useRef<Set<string>>(new Set());
  const remeasureAll = useRef(false);
  const [, setFontsEpoch] = useState(0);

  // A webfont that swaps in after the first measure widens the text: measure once more then.
  useEffect(() => {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts || fonts.status === 'loaded') return;
    let active = true;
    void fonts.ready.then(() => {
      if (!active) return;
      remeasureAll.current = true;
      setFontsEpoch((epoch) => epoch + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    for (const column of columns) {
      const previous = previousUserWidths.current[column.key];
      if (previous !== undefined && column.resize?.width === undefined) {
        pendingRemeasure.current.add(column.key);
      }
      previousUserWidths.current[column.key] = column.resize?.width;
    }

    const root = rootRef.current;
    if (!root || loading || !hasData) return;
    if (remeasureAll.current) {
      remeasureAll.current = false;
      for (const column of columns) pendingRemeasure.current.add(column.key);
    }

    const toMeasure = columns.filter(
      (column) =>
        isFittableColumn(column) &&
        column.resize?.width === undefined &&
        (!measuredKeys.current.has(column.key) || pendingRemeasure.current.has(column.key))
    );
    if (toMeasure.length === 0) return;

    const contentWidths = new Map<string, number>();
    root.querySelectorAll<HTMLElement>('[data-fit-content]').forEach((element) => {
      const key = element.dataset.columnKey;
      if (key === undefined) return;
      contentWidths.set(
        key,
        Math.max(contentWidths.get(key) ?? 0, measureFitContentWidth(element))
      );
    });
    const next: Record<string, number> = {};
    for (const column of toMeasure) {
      pendingRemeasure.current.delete(column.key);
      const content = contentWidths.get(column.key);
      if (!content) continue;
      measuredKeys.current.add(column.key);
      next[column.key] = fitColumnWidth(content, resolveColumnBounds(column));
    }
    if (Object.keys(next).length > 0) setFitted((current) => ({ ...current, ...next }));
  });

  const declaredLayouts = columns.map((column) => resolveColumnLayout(column));
  const layouts = columns.map((column) => resolveColumnLayout(column, fitted[column.key]));
  // Slack goes to an empty trailing column so real columns keep their exact width: with every
  // column sized, a fixed table layout would otherwise spread it over all of them. Not when a
  // column has no width at all, which then takes the leftover space by design.
  const showFiller = layouts.every((layout) => layout.width !== undefined);

  if (showEmptyState) {
    return (
      <div className="flex grow justify-center">
        <EmptyState {...emptyState} />
      </div>
    );
  }

  if (loading) {
    const skeletonColumns: TableSkeletonColumnConfig[] =
      skeletonConfig?.columns ||
      columns.map((column, index) => ({
        key: column.key,
        type: 'text',
        width: declaredLayouts[index].width,
        className: column.className,
        columnWidthMode: column.columnWidthMode,
      }));

    return (
      <TableSkeleton
        columns={skeletonColumns}
        rowCount={skeletonConfig?.rowCount || 5}
        showActions={!!actionsColumn}
        className={tableLayoutClass}
      />
    );
  }

  return (
    // `isolate`: the pinned actions column keeps its z-index inside the table, under the page's
    // sticky toolbar and footer.
    <div ref={rootRef} className="isolate min-w-0 rounded-md border" data-table-id={tableId}>
      <Table
        className={cn(tableLayoutClass)}
        style={dataTableMinWidthStyle(
          columns.map((column, index) => ({ width: layouts[index].width })),
          !!actionsColumn
        )}
      >
        <DataTableColGroup
          columns={columns.map((column, index) => ({
            key: column.key,
            width: layouts[index].width,
          }))}
          actionsColumn={!!actionsColumn}
          filler={showFiller}
        />
        <TableHeader>
          <TableRow>
            {columns.map((column, index) => {
              // Nothing sits to the right of the last real column (the filler does not count), so
              // there is nothing to drag; it keeps its width. Follows the visible order.
              const hasResizeHandle =
                !!column.resize &&
                isDataTableColumnResizable(column) &&
                (index < columns.length - 1 || !!actionsColumn);
              return (
                <TableHead
                  key={column.key}
                  className={cn(
                    shouldTruncateDataTableColumn(column) && 'min-w-0 overflow-hidden',
                    hasResizeHandle && 'relative',
                    column.className,
                    alignClass(column),
                    dataCellPaddingClass(column)
                  )}
                  data-column-key={column.key}
                  style={detailTableColumnStyle(layouts[index].width, layouts[index].mode)}
                >
                  {isFittableColumn(column) ? (
                    <span data-fit-content data-column-key={column.key} className="inline-block">
                      {column.header}
                    </span>
                  ) : (
                    column.header
                  )}
                  {hasResizeHandle && column.resize && (
                    <DataTableColumnResizeHandle
                      label={column.header}
                      width={
                        column.resize.width ??
                        (fitted[column.key] !== undefined
                          ? parseColumnWidthPx(layouts[index].width)
                          : undefined)
                      }
                      defaultWidth={parseColumnWidthPx(column.width)}
                      bounds={resolveColumnBounds(column)}
                      onResize={(width) => column.resize?.onChange(column.key, width)}
                      onReset={() => column.resize?.onChange(column.key, null)}
                    />
                  )}
                </TableHead>
              );
            })}
            {actionsColumn && (
              <TableHead
                className={cn(ACTIONS_PINNED_CLASS, ACTIONS_PINNED_EDGE_CLASS)}
                data-actions-column
                style={detailTableColumnStyle(DATA_TABLE_ACTIONS_COLUMN_WIDTH, 'fixed')}
              />
            )}
            {showFiller && <TableHead aria-hidden data-column-filler className="p-0" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item, rowIndex) => {
            const fullWidthContent = fullWidthRow?.(item);
            if (fullWidthContent != null) {
              return (
                <TableRow key={rowIndex} className="bg-muted/40 hover:bg-muted/40">
                  <TableCell
                    colSpan={columns.length + (actionsColumn ? 1 : 0) + (showFiller ? 1 : 0)}
                    className="py-2"
                  >
                    {fullWidthContent}
                  </TableCell>
                </TableRow>
              );
            }

            const rowHref = getRowHref?.(item);

            return (
              <RowActionsMenuScope key={rowIndex}>
                {(menuHandlers) => (
                  <TableRow
                    {...rowLinkProps(rowHref)}
                    {...menuHandlers}
                    className={cn(
                      'group/row',
                      rowHref && 'cursor-pointer focus-within:bg-muted/50'
                    )}
                    data-row-link={rowHref ? '' : undefined}
                  >
                    {columns.map((column, index) => {
                      const truncate = shouldTruncateDataTableColumn(column);
                      const rendered = column.render(item);
                      const content =
                        rowHref && index === rowLinkColumnIndex ? (
                          <RowLinkAnchor href={rowHref}>{rendered}</RowLinkAnchor>
                        ) : (
                          rendered
                        );

                      return (
                        <TableCell
                          key={column.key}
                          className={cn(
                            truncate && 'min-w-0 overflow-hidden',
                            column.className,
                            alignClass(column),
                            dataCellPaddingClass(column)
                          )}
                          data-column-key={column.key}
                          style={detailTableColumnStyle(layouts[index].width, layouts[index].mode)}
                        >
                          <DataTableCellContent
                            truncate={truncate}
                            fitContent={isFittableColumn(column)}
                            justifyClass={alignJustifyClass(column)}
                            columnKey={column.key}
                          >
                            {content}
                          </DataTableCellContent>
                        </TableCell>
                      );
                    })}
                    {actionsColumn && (
                      <TableCell
                        className={cn(
                          'px-2',
                          ACTIONS_PINNED_CLASS,
                          rowHref && ACTIONS_PINNED_FOCUS_CLASS,
                          ACTIONS_PINNED_EDGE_CLASS
                        )}
                        data-actions-column
                      >
                        <div className="flex justify-center">{actionsColumn.render(item)}</div>
                      </TableCell>
                    )}
                    {showFiller && <TableCell aria-hidden data-column-filler className="p-0" />}
                  </TableRow>
                )}
              </RowActionsMenuScope>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
