'use client';

import { useCallback } from 'react';
import { useParams } from 'next/navigation';

import { type EntitySegment, getEntityDetailUrl } from '@/lib/entity-detail-url';

/**
 * Resolves an entity's detail page from the tenant in the route (organization or account, and
 * project). The one place a list, a relation table or a chip turns an id into a URL. Returns
 * `null` where the route has no scope to build one.
 */
export function useEntityDetailHref(): (segment: EntitySegment, id: string) => string | null {
  const params = useParams();

  return useCallback(
    (segment, id) => {
      try {
        return getEntityDetailUrl({
          organizationId: params.organizationId as string | undefined,
          accountId: params.accountId as string | undefined,
          projectId: params.projectId as string | undefined,
          entitySegment: segment,
          entityId: id,
        });
      } catch {
        return null;
      }
    },
    [params]
  );
}
