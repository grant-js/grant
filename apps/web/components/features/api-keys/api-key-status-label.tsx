'use client';

import { useTranslations } from 'next-intl';
import { ApiKey } from '@grantjs/schema';

import { cn } from '@/lib/utils';

export type ApiKeyStatus = 'revoked' | 'expired' | 'active';

/** Revoked wins over expired; a key without an expiry date does not expire. */
export function getApiKeyStatus(apiKey: Pick<ApiKey, 'isRevoked' | 'expiresAt'>): ApiKeyStatus {
  if (apiKey.isRevoked) return 'revoked';
  if (apiKey.expiresAt && new Date(apiKey.expiresAt) < new Date()) return 'expired';
  return 'active';
}

const STATUS_CLASS_NAME: Record<ApiKeyStatus, string> = {
  revoked: 'text-destructive',
  expired: 'text-orange-500',
  active: 'text-green-600',
};

interface ApiKeyStatusLabelProps {
  apiKey: Pick<ApiKey, 'isRevoked' | 'expiresAt'>;
  className?: string;
}

/** An API key's status (Active, Expired, Revoked), coloured; shared by the cards and the table. */
export function ApiKeyStatusLabel({ apiKey, className }: ApiKeyStatusLabelProps) {
  const t = useTranslations('user.apiKeys');
  const status = getApiKeyStatus(apiKey);

  return (
    <span className={cn('text-sm', STATUS_CLASS_NAME[status], className)}>
      {t(`status.${status}`)}
    </span>
  );
}
