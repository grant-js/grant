// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CardBody } from './card-body';

describe('CardBody', () => {
  it('puts the label and the value of a field on one row by default', () => {
    render(
      <CardBody items={[{ key: 'roles', label: { text: 'Roles' }, value: <b>3 roles</b> }]} />
    );
    const row = screen.getByText('Roles').closest('[data-layout]') as HTMLElement;
    expect(row.dataset.layout).toBe('inline');
    expect(row.className).toContain('flex');
    expect(row.className).not.toContain('space-y');
    expect(row).toContainElement(screen.getByText('3 roles'));
  });

  it('stacks the value under the label when the field opts in', () => {
    render(
      <CardBody
        items={[
          { key: 'clientId', layout: 'stacked', label: { text: 'Client ID' }, value: <i>abc</i> },
        ]}
      />
    );
    const row = screen.getByText('Client ID').closest('[data-layout]') as HTMLElement;
    expect(row.dataset.layout).toBe('stacked');
    expect(row.className).toContain('space-y-1');
    expect(row.className).not.toContain('justify-between');
  });

  it('mixes both layouts, in order', () => {
    render(
      <CardBody
        items={[
          { key: 'a', label: { text: 'A' }, value: 'x' },
          { key: 'b', layout: 'stacked', label: { text: 'B' }, value: 'y' },
        ]}
      />
    );
    const rows = document.querySelectorAll('[data-layout]');
    expect([...rows].map((r) => (r as HTMLElement).dataset.layout)).toEqual(['inline', 'stacked']);
  });
  it("shows values at the labels' size, also when a value component sets a larger one", () => {
    render(
      <CardBody
        items={[
          { key: 'a', label: { text: 'Status' }, value: <span className="text-sm">Active</span> },
          {
            key: 'b',
            label: { text: 'URL' },
            value: <span>https://example.test</span>,
            layout: 'stacked',
          },
        ]}
      />
    );
    for (const text of ['Active', 'https://example.test']) {
      const wrapper = screen.getByText(text).parentElement!;
      expect(wrapper.className).toContain('text-xs');
      expect(wrapper.className).toContain('[&_.text-sm]:text-xs');
    }
    expect(screen.getByText('Status').className).toContain('text-xs');
  });
});
