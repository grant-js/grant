'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { OrganizationSortableField, SortOrder } from '@grantjs/schema';

import { FeatureDetailSkeleton } from '@/components/layout';
import { useAccountScope } from '@/hooks/common/use-account-scope';
import { useOrganizations } from '@/hooks/organizations';

import { OrganizationDangerZone } from './organization-danger-zone';
import { OrganizationGeneralSettings } from './organization-general-settings';
import { OrganizationOwnershipSettings } from './organization-ownership-settings';
import { OrganizationSecuritySettings } from './organization-security-settings';

export function OrganizationSettings() {
  const params = useParams();
  const scope = useAccountScope();
  const organizationId = params?.organizationId as string | undefined;
  // Bumped after an ownership transfer: the sections remount and ask again what the caller may do.
  const [grantsVersion, setGrantsVersion] = useState(0);

  const { organizations, loading } = useOrganizations({
    scope: scope!,
    ids: organizationId ? [organizationId] : [],
    limit: 1,
    sort: { field: OrganizationSortableField.Name, order: SortOrder.Asc },
    skip: !scope || !organizationId,
  });

  const organization = organizations.find((org) => org.id === organizationId);

  if (!organization) {
    return loading ? (
      <FeatureDetailSkeleton
        cards={[
          { showAvatar: true, rows: 2, showFooter: true },
          { rows: 2, showFooter: true },
          { rows: 1, showFooter: true },
          { rows: 1 },
        ]}
      />
    ) : null;
  }

  return (
    <div className="space-y-6" key={grantsVersion}>
      <OrganizationGeneralSettings organization={organization} />
      <OrganizationSecuritySettings organization={organization} />
      <OrganizationOwnershipSettings
        organization={organization}
        onTransferred={() => setGrantsVersion((version) => version + 1)}
      />
      <OrganizationDangerZone organization={organization} />
    </div>
  );
}
