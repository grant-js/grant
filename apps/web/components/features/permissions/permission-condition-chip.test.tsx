// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PermissionConditionChip } from './permission-condition-chip';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    `${namespace ? `${namespace}.` : ''}${key}`,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const CONDITION = {
  StringEquals: { 'user.metadata.department': '{{resource.department}}' },
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('PermissionConditionChip', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty object', {}],
  ])('is a plain outline "No" chip that opens nothing for %s', (_label, condition) => {
    render(<PermissionConditionChip condition={condition} />);
    const visible = screen.getByText('permissions.conditionChip.no');
    expect(visible.getAttribute('aria-hidden')).toBe('true');
    // The full meaning is what a screen reader hears and what the tooltip says.
    expect(screen.getByText('permissions.conditionChip.none').className).toContain('sr-only');
    const chip = screen.getByTitle('permissions.conditionChip.none');
    expect(chip.getAttribute('data-slot')).toBe('badge');
    expect(chip.className).toContain('text-muted-foreground');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows "Yes", named and titled "Has condition", on the filled chip that opens', () => {
    render(<PermissionConditionChip condition={CONDITION} />);
    const chip = screen.getByRole('button', { name: 'permissions.conditionChip.has' });
    expect(chip.getAttribute('title')).toBe('permissions.conditionChip.has');
    expect(chip.textContent).toContain('permissions.conditionChip.yes');
    expect(screen.getByText('permissions.conditionChip.yes').getAttribute('aria-hidden')).toBe(
      'true'
    );
  });

  it('opens after the hover delay, like the count chips', () => {
    render(<PermissionConditionChip condition={CONDITION} />);
    const chip = screen.getByRole('button', { name: 'permissions.conditionChip.has' });

    fireEvent.mouseEnter(chip);
    act(() => vi.advanceTimersByTime(299));
    expect(screen.queryByTestId('permission-condition-json')).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByTestId('permission-condition-json')).toBeDefined();
  });

  it('opens at once on focus and shows the condition as formatted JSON', () => {
    render(<PermissionConditionChip condition={CONDITION} />);
    fireEvent.focus(screen.getByRole('button', { name: 'permissions.conditionChip.has' }));
    expect(screen.getByTestId('permission-condition-json').textContent).toBe(
      JSON.stringify(CONDITION, null, 2)
    );
  });

  it('copies the JSON to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<PermissionConditionChip condition={CONDITION} />);
    fireEvent.focus(screen.getByRole('button', { name: 'permissions.conditionChip.has' }));

    await act(async () => {
      fireEvent.click(screen.getByTitle('common.copy.title'));
    });
    expect(writeText).toHaveBeenCalledWith(JSON.stringify(CONDITION, null, 2));
  });
});
