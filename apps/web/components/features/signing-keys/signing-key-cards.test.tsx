// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const signingKeys = [
  {
    id: 'sk-1',
    kid: 'kid-1',
    active: true,
    rotatedAt: null,
    publicKeyPem: 'PEM',
    createdAt: '2026-03-04T10:15:00.000Z',
    updatedAt: '2026-05-06T18:45:00.000Z',
  },
];

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));
vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));
vi.mock('@/stores/signing-keys.store', () => ({
  useSigningKeysStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({ signingKeys, loading: false, setRotateDialogOpen: vi.fn() }),
}));
vi.mock('@/hooks/common', () => ({
  usePageCardFields: () => ({ arrange: <T,>(items: T[]) => items }),
}));

const { SigningKeyCards } = await import('./signing-key-cards');

describe('SigningKeyCards', () => {
  it('has a menu with Copy ID, although a signing key has no other action', () => {
    render(<SigningKeyCards />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'common.accessibility.openMenu' }), {
      key: 'Enter',
    });

    expect(screen.getByTestId('actions-copy-id')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });

  it('shows Created and Updated as fields after the others', () => {
    render(<SigningKeyCards />);
    const card = screen.getByText('kid-1').closest('[data-slot="card"]') as HTMLElement;
    const labels = Array.from(card.querySelectorAll('[data-layout]')).map(
      (row) => row.firstElementChild?.textContent
    );

    expect(labels).toEqual([
      'signingKeys.viewer.rotatedAt',
      'signingKeys.viewer.publicKey',
      'common.audit.created',
      'common.audit.updated',
    ]);
  });
});
