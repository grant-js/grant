import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FeatureDetailSkeleton } from './feature-detail-skeleton';

describe('FeatureDetailSkeleton', () => {
  it('renders one centered card per entry, in the detail layout column', () => {
    const { container } = render(
      <FeatureDetailSkeleton
        cards={[{ rows: 2 }, { variant: 'table', rows: 3 }, { variant: 'json', showFooter: true }]}
      />
    );

    const column = container.firstElementChild as HTMLElement;
    expect(column).toHaveClass('mx-auto', 'max-w-2xl');
    expect(column.children).toHaveLength(3);
    for (const card of Array.from(column.children)) {
      expect(card).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('lets a wider page pass the same width override as its loaded layout', () => {
    const { container } = render(<FeatureDetailSkeleton className="max-w-4xl" cards={[{}]} />);

    expect(container.firstElementChild).toHaveClass('max-w-4xl');
  });
});
