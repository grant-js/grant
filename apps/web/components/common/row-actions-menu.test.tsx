// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Actions } from './actions';
import { CardGrid } from './card-grid';
import { DataTable, type DataTableColumnConfig } from './data-table';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

type Item = { id: string; name: string };

const items: Item[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' },
];

const emptyState = { icon: <span />, title: 'Empty', description: 'None' };

const onEdit = vi.fn();
const onOpenChange = vi.fn();
let anchorClick: ReturnType<typeof vi.spyOn>;
let selection: Selection | null = null;

beforeEach(() => {
  anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  selection = null;
  vi.spyOn(window, 'getSelection').mockImplementation(() => selection);
  window.localStorage.clear();
  onEdit.mockReset();
  onOpenChange.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function RowActions({ item }: { item: Item }) {
  return (
    <Actions
      entity={item}
      onOpenChange={onOpenChange}
      actions={[{ key: 'edit', label: `Edit ${item.name}`, icon: null, onClick: onEdit }]}
    />
  );
}

function renderTable({ withActions = true }: { withActions?: boolean } = {}) {
  const columns: DataTableColumnConfig<Item>[] = [
    { key: 'name', header: 'Name', width: '200px', render: (item) => <span>{item.name}</span> },
    {
      key: 'note',
      header: 'Note',
      width: '200px',
      render: (item) => (
        <>
          <span>note {item.id}</span>
          <input aria-label={`field ${item.id}`} />
        </>
      ),
    },
  ];
  return render(
    <DataTable
      tableId="row-actions-menu.test"
      data={items}
      columns={columns}
      loading={false}
      emptyState={emptyState}
      actionsColumn={withActions ? { render: (item) => <RowActions item={item} /> } : undefined}
      getRowHref={(item) => `/things/${item.id}`}
    />
  );
}

function rowOf(text: string) {
  return screen.getByText(text).closest('tr') as HTMLElement;
}

describe('DataTable actions column', () => {
  it('pins the header and the cells to the right edge with an opaque background', () => {
    const { container } = renderTable();
    const cells = container.querySelectorAll('[data-actions-column]');
    expect(cells).toHaveLength(3); // header + two rows
    cells.forEach((cell) => {
      expect(cell.className).toContain('sticky');
      expect(cell.className).toContain('right-0');
      expect(cell.className).toContain('bg-background');
    });
    expect(rowOf('Alpha').className).toContain('group/row');
  });

  it('has no pinned column without actions', () => {
    const { container } = renderTable({ withActions: false });
    expect(container.querySelector('[data-actions-column]')).toBeNull();
  });
});

describe('right-click on a table row', () => {
  it('opens that row\u2019s actions menu at the pointer, with its items', () => {
    renderTable();
    expect(fireEvent.contextMenu(screen.getByText('note 2'), { clientX: 40, clientY: 60 })).toBe(
      false
    );

    expect(screen.getByText('Edit Beta')).toBeTruthy();
    expect(screen.queryByText('Edit Alpha')).toBeNull();
    const anchor = screen.getByTestId('actions-context-anchor');
    expect(anchor.style.left).toBe('40px');
    expect(anchor.style.top).toBe('60px');
    expect(onOpenChange).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByText('Edit Beta'));
    expect(onEdit).toHaveBeenCalledWith(items[1]);
  });

  it('closes on Escape', () => {
    renderTable();
    fireEvent.contextMenu(screen.getByText('note 1'));
    expect(screen.getByText('Edit Alpha')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByText('Edit Alpha')).toBeNull();
    expect(screen.queryByTestId('actions-context-anchor')).toBeNull();
  });

  it('keeps the browser menu on the row link, inputs, Shift and selected text', () => {
    renderTable();
    // The row's own name link.
    expect(fireEvent.contextMenu(screen.getByText('Alpha'))).toBe(true);
    // A text input.
    expect(fireEvent.contextMenu(screen.getByLabelText('field 1'))).toBe(true);
    // Shift+right-click.
    expect(fireEvent.contextMenu(screen.getByText('note 1'), { shiftKey: true })).toBe(true);
    // Selected text in the row.
    const note = screen.getByText('note 1');
    selection = {
      isCollapsed: false,
      anchorNode: note.firstChild,
      focusNode: note.firstChild,
      toString: () => 'note',
    } as unknown as Selection;
    expect(fireEvent.contextMenu(note)).toBe(true);

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('leaves the browser menu on a table with no actions', () => {
    renderTable({ withActions: false });
    expect(fireEvent.contextMenu(screen.getByText('note 1'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('still opens from the button, and a click on the row still follows its link', () => {
    renderTable();
    const [button] = screen.getAllByRole('button', { name: 'common.accessibility.openMenu' });
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(screen.getByText('Edit Alpha')).toBeTruthy();
    expect(screen.queryByTestId('actions-context-anchor')).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    fireEvent.click(screen.getByText('note 1'));
    expect(anchorClick).toHaveBeenCalledTimes(1);
  });
});

describe('right-click on a card', () => {
  function renderCards(withActions = true) {
    return render(
      <CardGrid<Item>
        entities={items}
        loading={false}
        emptyState={emptyState}
        skeleton={{ count: 1, component: <div /> }}
        getHref={(item) => `/things/${item.id}`}
        getLabel={(item) => item.name}
        renderHeader={(item) => (
          <>
            <span>{item.name}</span>
            {withActions && <RowActions item={item} />}
          </>
        )}
        renderBody={(item) => <span>body {item.id}</span>}
      />
    );
  }

  it('opens that card\u2019s menu, including on the stretched card link', () => {
    const { container } = renderCards();
    fireEvent.contextMenu(screen.getByText('body 2'));
    expect(screen.getByText('Edit Beta')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    const overlay = container.querySelectorAll('a[data-row-link-overlay]')[0];
    expect(fireEvent.contextMenu(overlay)).toBe(false);
    expect(screen.getByText('Edit Alpha')).toBeTruthy();
  });

  it('leaves the browser menu on a card with no actions', () => {
    renderCards(false);
    expect(fireEvent.contextMenu(screen.getByText('body 1'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
