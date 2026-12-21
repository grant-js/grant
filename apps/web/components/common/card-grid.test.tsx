// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CardGrid } from './card-grid';
import { CardSkeleton } from './card-skeleton';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const emptyState = { icon: null, title: 'Nothing', description: '' };

describe('CardGrid', () => {
  it('renders a header and a body, and no footer', () => {
    const { container } = render(
      <CardGrid<{ id: string }>
        entities={[{ id: '1' }]}
        loading={false}
        emptyState={emptyState}
        skeleton={{ component: <div />, count: 1 }}
        renderHeader={() => <span>header</span>}
        renderBody={() => <span>body</span>}
      />
    );

    expect(screen.getByText('header')).toBeInTheDocument();
    expect(screen.getByText('body')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="card-footer"]')).toBeNull();
  });

  it('tints a card on hover like a table row, linked or not', () => {
    const { container } = render(
      <CardGrid<{ id: string }>
        entities={[{ id: '1' }, { id: '2' }]}
        loading={false}
        emptyState={emptyState}
        skeleton={{ component: <div />, count: 1 }}
        renderHeader={(e) => <span>header {e.id}</span>}
        renderBody={() => <span>body</span>}
        getHref={(e) => (e.id === '1' ? '/items/1' : null)}
        getLabel={(e) => `Item ${e.id}`}
      />
    );

    const cards = container.querySelectorAll('[data-slot="card"]');
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card.className).toContain(
        'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]'
      );
    }
    expect(cards[0].className).toContain('cursor-pointer');
    expect(cards[1].className).not.toContain('cursor-pointer');
  });
});

describe('CardSkeleton', () => {
  it('is a header and one row per field, with no footer', () => {
    const { container } = render(<CardSkeleton rows={3} />);

    expect(container.querySelectorAll('[data-slot="card-content"] .justify-between')).toHaveLength(
      3
    );
    expect(container.querySelector('[data-slot="card-footer"]')).toBeNull();
  });
});
