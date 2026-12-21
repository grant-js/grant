// @vitest-environment jsdom

import { createPortal } from 'react-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CardGrid } from './card-grid';
import { DataTable, type DataTableColumnConfig } from './data-table';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

type Item = { id: string; name: string };

const items: Item[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' },
];

const hrefOf = (item: Item) => (item.id === '2' ? null : `/dashboard/things/${item.id}`);

let anchorClick: ReturnType<typeof vi.spyOn>;
let windowOpen: ReturnType<typeof vi.spyOn>;
let selection: Selection | null = null;

beforeEach(() => {
  // jsdom does not navigate; what matters is that the row hands the click to its link.
  anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  windowOpen = vi.spyOn(window, 'open').mockImplementation(() => null);
  selection = null;
  vi.spyOn(window, 'getSelection').mockImplementation(() => selection);
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const emptyState = { icon: <span />, title: 'Empty', description: 'None' };

function renderTable(extra?: Partial<DataTableColumnConfig<Item>>[]) {
  const columns: DataTableColumnConfig<Item>[] = [
    { key: 'avatar', header: '', width: '56px', render: () => <span>avatar</span> },
    {
      key: 'name',
      header: 'Name',
      width: '200px',
      render: (item) => <span>{item.name}</span>,
      ...extra?.[0],
    },
    {
      key: 'copy',
      header: 'Copy',
      width: '120px',
      render: (item) => (
        <>
          <button type="button">copy {item.id}</button>
          <span data-row-click-ignore>chip {item.id}</span>
          {createPortal(<span>portal {item.id}</span>, document.body)}
        </>
      ),
    },
    {
      key: 'plain',
      header: 'Plain',
      width: '120px',
      render: (item) => <span>plain {item.id}</span>,
    },
  ];
  return render(
    <DataTable
      tableId="row-link.test"
      data={items}
      columns={columns}
      loading={false}
      emptyState={emptyState}
      actionsColumn={{ render: (item) => <button type="button">menu {item.id}</button> }}
      getRowHref={hrefOf}
    />
  );
}

describe('DataTable getRowHref', () => {
  it('turns the first data column into the row link, not the avatar column', () => {
    renderTable();

    const link = screen.getByRole('link', { name: 'Alpha' });
    expect(link).toHaveAttribute('href', '/dashboard/things/1');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    for (const avatar of screen.getAllByText('avatar')) expect(avatar.closest('a')).toBeNull();
  });

  it('does not follow the link for a control inside the link column, or a portal opened from it', () => {
    renderTable([
      {
        render: (item) => (
          <>
            <span>{item.name}</span>
            <button type="button">count {item.id}</button>
            {createPortal(<span>popover {item.id}</span>, document.body)}
          </>
        ),
      },
    ]);
    const link = screen.getByRole('link', { name: /Alpha/ });
    const followed = (target: Element) => fireEvent.click(target);

    // fireEvent returns false when the click's default (following the link) was prevented.
    expect(followed(screen.getByText('count 1'))).toBe(false);
    expect(followed(screen.getByText('popover 1'))).toBe(false);
    expect(followed(screen.getByText('Alpha'))).toBe(true);
    expect(link).toHaveAttribute('href', '/dashboard/things/1');
  });

  it('skips a column that opted out of the row link', () => {
    renderTable([{ rowLink: false }]);

    expect(screen.queryByRole('link', { name: 'Alpha' })).toBeNull();
    expect(screen.getByRole('link', { name: /copy 1/ })).toHaveAttribute(
      'href',
      '/dashboard/things/1'
    );
  });

  it('opens the page on a click anywhere on the row', () => {
    renderTable();

    fireEvent.click(screen.getByText('plain 1'));

    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(anchorClick.mock.instances[0]).toBe(screen.getByRole('link', { name: 'Alpha' }));
    expect(screen.getByText('plain 1').closest('tr')).toHaveClass('cursor-pointer');
  });

  it('leaves a row without an href as it was', () => {
    renderTable();

    fireEvent.click(screen.getByText('plain 2'));

    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.getByText('plain 2').closest('tr')).not.toHaveClass('cursor-pointer');
    expect(screen.queryByRole('link', { name: 'Beta' })).toBeNull();
  });

  it('does not hijack clicks on buttons, the actions menu, marked elements or a portal', () => {
    renderTable();

    fireEvent.click(screen.getByText('copy 1'));
    fireEvent.click(screen.getByText('menu 1'));
    fireEvent.click(screen.getByText('chip 1'));
    fireEvent.click(screen.getByText('portal 1'));

    expect(anchorClick).not.toHaveBeenCalled();
    expect(windowOpen).not.toHaveBeenCalled();
  });

  it('does not take the click that is the end of a text selection', () => {
    renderTable();
    const cell = screen.getByText('plain 1');
    selection = {
      isCollapsed: false,
      toString: () => 'plain',
      anchorNode: cell.firstChild,
      focusNode: cell.firstChild,
    } as unknown as Selection;

    fireEvent.click(cell);

    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('opens a new tab on Cmd/Ctrl/Shift-click and middle-click, without navigating', () => {
    renderTable();
    const cell = screen.getByText('plain 1');

    fireEvent.click(cell, { metaKey: true });
    fireEvent.click(cell, { ctrlKey: true });
    fireEvent.click(cell, { shiftKey: true });
    fireEvent(cell, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));

    expect(windowOpen).toHaveBeenCalledTimes(4);
    expect(windowOpen).toHaveBeenCalledWith(
      expect.stringContaining('/dashboard/things/1'),
      '_blank',
      'noopener,noreferrer'
    );
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('ignores the other mouse buttons and leaves middle-click on a button alone', () => {
    renderTable();

    fireEvent.click(screen.getByText('plain 1'), { button: 2 });
    fireEvent(
      screen.getByText('copy 1'),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 })
    );

    expect(anchorClick).not.toHaveBeenCalled();
    expect(windowOpen).not.toHaveBeenCalled();
  });

  it('is reachable by keyboard: the link is focusable and a row has no other tab stop of its own', () => {
    renderTable();

    const link = screen.getByRole('link', { name: 'Alpha' });
    link.focus();

    expect(link).toHaveFocus();
    expect(link.closest('tr')).toHaveAttribute('data-row-link');
    expect(link.closest('tr')).not.toHaveAttribute('tabindex');
  });
});

function renderCards(getHref: ((item: Item) => string | null) | null = hrefOf) {
  return render(
    <CardGrid<Item>
      entities={items}
      loading={false}
      emptyState={emptyState}
      skeleton={{ component: <div />, count: 1 }}
      getHref={getHref ?? undefined}
      getLabel={(item) => item.name}
      renderHeader={(item) => (
        <>
          <span>title {item.id}</span>
          <button type="button">menu {item.id}</button>
        </>
      )}
      renderBody={(item) => (
        <>
          <span>body {item.id}</span>
          <button type="button">copy {item.id}</button>
          {createPortal(<span>portal {item.id}</span>, document.body)}
        </>
      )}
    />
  );
}

describe('CardGrid getHref', () => {
  it('names the card link after the entity and points it at the page', () => {
    renderCards();

    expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute(
      'href',
      '/dashboard/things/1'
    );
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('names the card link in text, not in an attribute some browsers show as a tooltip', () => {
    renderCards();

    const link = screen.getByRole('link', { name: 'Alpha' });
    expect(link).not.toHaveAttribute('aria-label');
    expect(link).not.toHaveAttribute('title');
    expect(link).toHaveTextContent('Alpha');
  });

  it('opens the page on a click on the card body and header text', () => {
    renderCards();

    fireEvent.click(screen.getByText('body 1'));
    fireEvent.click(screen.getByText('title 1'));

    expect(anchorClick).toHaveBeenCalledTimes(2);
    expect(screen.getByText('body 1').closest('[data-slot="card"]')).toHaveClass('cursor-pointer');
  });

  it('does not hijack the menu, a copy button or a portal', () => {
    renderCards();

    fireEvent.click(screen.getByText('menu 1'));
    fireEvent.click(screen.getByText('copy 1'));
    fireEvent.click(screen.getByText('portal 1'));

    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('opens a new tab on Cmd-click and middle-click', () => {
    renderCards();
    const body = screen.getByText('body 1');

    fireEvent.click(body, { metaKey: true });
    fireEvent(body, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));

    expect(windowOpen).toHaveBeenCalledTimes(2);
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('leaves a card without an href plain', () => {
    renderCards();
    fireEvent.click(screen.getByText('body 2'));

    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.getByText('body 2').closest('[data-slot="card"]')).not.toHaveClass(
      'cursor-pointer'
    );
  });

  it('adds no link to a grid without getHref', () => {
    renderCards(null);
    fireEvent.click(screen.getByText('body 1'));

    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(anchorClick).not.toHaveBeenCalled();
  });
});
