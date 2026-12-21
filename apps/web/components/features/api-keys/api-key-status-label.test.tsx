// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ApiKeyStatusLabel, getApiKeyStatus } from './api-key-status-label';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const PAST = new Date('2000-01-01T00:00:00.000Z');
const FUTURE = new Date('2999-01-01T00:00:00.000Z');

describe('getApiKeyStatus', () => {
  it('is revoked first, then expired, else active', () => {
    expect(getApiKeyStatus({ isRevoked: true, expiresAt: PAST })).toBe('revoked');
    expect(getApiKeyStatus({ isRevoked: false, expiresAt: PAST })).toBe('expired');
    expect(getApiKeyStatus({ isRevoked: false, expiresAt: FUTURE })).toBe('active');
    expect(getApiKeyStatus({ isRevoked: false, expiresAt: null })).toBe('active');
  });
});

describe('ApiKeyStatusLabel', () => {
  it.each([
    [{ isRevoked: true, expiresAt: null }, 'status.revoked', 'text-destructive'],
    [{ isRevoked: false, expiresAt: PAST }, 'status.expired', 'text-orange-500'],
    [{ isRevoked: false, expiresAt: FUTURE }, 'status.active', 'text-green-600'],
  ])('shows %j as %s', (apiKey, text, colour) => {
    render(<ApiKeyStatusLabel apiKey={apiKey} />);
    expect(screen.getByText(text).className).toContain(colour);
  });
});
