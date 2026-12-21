// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Actions } from './actions';
import { RowActionsMenuScope } from './row-actions-menu';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const entity = { id: 'entity-1' };
const writeText = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

function open() {
  const trigger = screen.getByRole('button', { name: 'common.accessibility.openMenu' });
  fireEvent.keyDown(trigger, { key: 'Enter' });
  return trigger;
}

describe('Actions', () => {
  it('keeps the trigger enabled while the actions are loading', () => {
    render(<Actions entity={entity} actions={[]} isLoading />);
    const trigger = screen.getByRole('button', { name: 'common.accessibility.openMenu' });
    expect(trigger.hasAttribute('disabled')).toBe(false);
  });

  it('opens on a loading row while the actions are not known yet', () => {
    const onOpenChange = vi.fn();
    render(<Actions entity={entity} actions={[]} isLoading onOpenChange={onOpenChange} />);
    open();

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('actions-loading').textContent).toContain('common.loading');
    // Copy ID needs no permission: it is there while the rest is still loading.
    expect(screen.getByTestId('actions-copy-id')).toBeDefined();
  });

  it('offers Copy ID alone when no other action is available', () => {
    render(<Actions entity={entity} actions={[]} />);
    open();

    expect(screen.getByTestId('actions-copy-id').textContent).toContain('common.copyId');
    expect(screen.queryByTestId('actions-loading')).toBeNull();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });

  it('copies the entity id and says so', async () => {
    render(<Actions entity={entity} actions={[]} />);
    open();
    fireEvent.click(screen.getByTestId('actions-copy-id'));

    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('entity-1'));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('common.idCopied'));
  });

  it('reports a failed copy', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Actions entity={entity} actions={[]} />);
    open();
    fireEvent.click(screen.getByTestId('actions-copy-id'));

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('common.copy.error'));
  });

  it('opens the same Copy ID item from a right-click on its row', async () => {
    render(
      <RowActionsMenuScope>
        {(handlers) => (
          <div data-testid="row" {...handlers}>
            <Actions entity={entity} actions={[]} />
          </div>
        )}
      </RowActionsMenuScope>
    );
    fireEvent.contextMenu(screen.getByTestId('row'));

    fireEvent.click(await screen.findByTestId('actions-copy-id'));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('entity-1'));
  });

  it('lists the actions and runs one with the entity', () => {
    const onEdit = vi.fn();
    render(
      <Actions
        entity={entity}
        actions={[{ key: 'edit', label: 'Edit', icon: null, onClick: onEdit }]}
      />
    );
    open();

    fireEvent.click(screen.getByText('Edit'));
    expect(onEdit).toHaveBeenCalledWith(entity);
  });
});
