// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  AUDIT_SKELETON_COLUMNS,
  AuditDate,
  useAuditCardFields,
  useAuditColumns,
} from './audit-fields';
import { CardBody } from './card-body';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const entity = {
  id: 'e-1',
  createdAt: '2026-03-04T10:15:00.000Z',
  updatedAt: '2026-05-06T18:45:00.000Z',
};

function Cards({ item = entity }: { item?: typeof entity }) {
  const audit = useAuditCardFields<typeof entity>();
  return (
    <>
      <ul data-testid="fields">
        {audit.fields.map((field) => (
          <li key={field.key}>{`${field.key}:${field.label}`}</li>
        ))}
      </ul>
      <CardBody items={audit.items(item)} />
    </>
  );
}

function Columns() {
  const columns = useAuditColumns<typeof entity>();
  return (
    <table>
      <tbody>
        <tr>
          {columns.map((column) => (
            <td key={column.key} data-column={column.key} data-header={column.header}>
              {column.render(entity)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

describe('AuditDate', () => {
  it('shows the date and the full timestamp on hover', async () => {
    render(<AuditDate value={entity.createdAt} />);
    const date = new Date(entity.createdAt);
    const shown = date.toLocaleDateString(undefined, { dateStyle: 'medium' });
    expect(screen.getByText(shown)).toBeInTheDocument();

    fireEvent.focus(screen.getByText(shown));
    const full = date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    expect((await screen.findAllByText(full)).length).toBeGreaterThan(0);
  });

  it('shows a dash for a missing date', () => {
    render(<AuditDate value={null} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

describe('audit card fields', () => {
  it('lists Created then Updated for the field picker', () => {
    render(<Cards />);
    expect(
      Array.from(screen.getByTestId('fields').querySelectorAll('li')).map((li) => li.textContent)
    ).toEqual(['createdAt:created', 'updatedAt:updated']);
  });

  it('adds one row each, label left and date right, keyed for the picker', () => {
    render(<Cards />);
    const rows = Array.from(document.querySelectorAll('[data-layout]'));
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => (row as HTMLElement).dataset.layout === 'inline')).toBe(true);
    expect(rows[0]).toHaveTextContent('created');
    expect(rows[0]).toHaveTextContent(
      new Date(entity.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })
    );
    expect(rows[1]).toHaveTextContent('updated');
    expect(rows[1]).toHaveTextContent(
      new Date(entity.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })
    );
  });
});

describe('audit table columns', () => {
  it('has one Created and one Updated column, not one audit column', () => {
    render(<Columns />);
    const cells = Array.from(document.querySelectorAll('td'));
    expect(cells.map((c) => [c.dataset.column, c.dataset.header])).toEqual([
      ['createdAt', 'created'],
      ['updatedAt', 'updated'],
    ]);
    expect(cells[0]).toHaveTextContent(
      new Date(entity.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })
    );
  });

  it('has a skeleton for each of them', () => {
    expect(AUDIT_SKELETON_COLUMNS.map((column) => column.key)).toEqual(['createdAt', 'updatedAt']);
  });
});
