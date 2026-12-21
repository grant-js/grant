'use client';

import { useTranslations } from 'next-intl';
import { getTagBorderClasses, TagColor } from '@grantjs/constants';
import { Organization } from '@grantjs/schema';
import { Building2 } from 'lucide-react';

import { CardBody, CardGrid, CardHeader, useAuditCardFields } from '@/components/common';
import { useEntityDetailHref, usePageCardFields } from '@/hooks/common';
import { useOrganizationsStore } from '@/stores/organizations.store';

import { OrganizationActions } from './organization-actions';
import { OrganizationAvatar } from './organization-avatar';
import { OrganizationCardSkeleton } from './organization-card-skeleton';
import { OrganizationCreateDialog } from './organization-create-dialog';

export function OrganizationCards() {
  const entityHref = useEntityDetailHref();
  const t = useTranslations('organizations');
  const audit = useAuditCardFields<Organization>();
  const { arrange } = usePageCardFields(audit.fields, { listId: 'organizations.list' });

  const limit = useOrganizationsStore((state) => state.limit);
  const search = useOrganizationsStore((state) => state.search);
  const organizations = useOrganizationsStore((state) => state.organizations);
  const loading = useOrganizationsStore((state) => state.loading);

  return (
    <CardGrid<Organization>
      entities={organizations}
      loading={loading}
      emptyState={{
        icon: <Building2 />,
        title: search ? t('noSearchResults.title') : t('noOrganizations.title'),
        description: search ? t('noSearchResults.description') : t('noOrganizations.description'),
        action: search ? undefined : <OrganizationCreateDialog triggerAlwaysShowLabel />,
      }}
      skeleton={{
        component: <OrganizationCardSkeleton />,
        count: limit,
      }}
      renderHeader={(organization: Organization) => (
        <CardHeader
          avatarContent={
            <OrganizationAvatar
              organization={organization}
              size="lg"
              interactive
              className={
                organization.tags?.find((tag) => tag.isPrimary)?.color
                  ? `border-2 ${getTagBorderClasses(organization.tags.find((tag) => tag.isPrimary)?.color as TagColor)}`
                  : undefined
              }
            />
          }
          title={organization.name}
          description={organization.slug}
          actions={<OrganizationActions organization={organization} />}
        />
      )}
      renderBody={(organization: Organization) => (
        <CardBody items={arrange(audit.items(organization))} />
      )}
      getHref={(organization) => entityHref('organizations', organization.id)}
      getLabel={(organization) => organization.name}
    />
  );
}
