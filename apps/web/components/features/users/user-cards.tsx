'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { TagColor } from '@grantjs/constants';
import { User } from '@grantjs/schema';
import {
  Group as GroupIcon,
  KeyRound,
  LogIn,
  Shield,
  ShieldCheck,
  Tags,
  UserPlus,
} from 'lucide-react';

import {
  CardBody,
  CardGrid,
  CardHeader,
  EntityCreateNavigateButton,
  RelationCountChip,
  useAuditCardFields,
} from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { useEntityDetailHref, usePageCardFields } from '@/hooks/common';
import {
  getEntityTagCount,
  getPrimaryTagFromEntity,
  isSyntheticCdmEntity,
} from '@/lib/entity-list';
import { getUserEmail } from '@/lib/user-email';
import { getInitials } from '@/lib/utils';
import { useUsersStore } from '@/stores/users.store';

import { UserActions } from './user-actions';
import { UserAuthMethodsChip } from './user-auth-methods-chip';
import { UserCardSkeleton } from './user-card-skeleton';

export function UserCards() {
  const entityHref = useEntityDetailHref();
  const t = useTranslations('users');
  const tCommon = useTranslations('common');

  const limit = useUsersStore((state) => state.limit);
  const search = useUsersStore((state) => state.search);
  const users = useUsersStore((state) => state.users);
  const loading = useUsersStore((state) => state.loading);
  const hideSynthetic = useUsersStore((state) => state.hideSyntheticEntities);

  const audit = useAuditCardFields<User>();
  const cardFields = useMemo(
    () => [
      { key: 'roles', label: t('form.roles') },
      { key: 'groups', label: t('table.groups') },
      { key: 'permissions', label: t('table.permissions') },
      { key: 'apiKeys', label: t('form.apiKeys') },
      { key: 'authMethods', label: t('form.authMethods') },
      { key: 'tags', label: t('table.tags') },
      ...audit.fields,
    ],
    [t, audit.fields]
  );
  const { arrange } = usePageCardFields(cardFields, { listId: 'users.list' });
  const visibleUsers = hideSynthetic
    ? users.filter((user) => !isSyntheticCdmEntity(user.metadata as Record<string, unknown>))
    : users;

  return (
    <CardGrid<User>
      entities={visibleUsers}
      loading={loading}
      emptyState={{
        icon: <UserPlus />,
        title: search ? t('noSearchResults.title') : t('noUsers.title'),
        description: search ? t('noSearchResults.description') : t('noUsers.description'),
        action: search ? undefined : (
          <EntityCreateNavigateButton
            entitySegment="users"
            label={t('createDialog.trigger')}
            icon={UserPlus}
            alwaysShowLabel
          />
        ),
      }}
      skeleton={{
        component: <UserCardSkeleton />,
        count: limit,
      }}
      renderHeader={(user: User) => {
        const primaryTag = getPrimaryTagFromEntity(user);
        return (
          <CardHeader
            avatar={{
              initial: getInitials(user.name),
              imageUrl: user.pictureUrl || undefined,
              cacheBuster: user.updatedAt,
              size: 'lg',
            }}
            title={user.name}
            description={getUserEmail(user)}
            color={primaryTag?.color as TagColor | undefined}
            actions={<UserActions user={user} />}
          />
        );
      }}
      renderBody={(user: User) => (
        <CardBody
          items={arrange([
            {
              key: 'roles',
              label: {
                icon: <Shield className="h-3 w-3" />,
                text: t('form.roles'),
              },
              value: (
                <RelationCountChip
                  entity="user"
                  relation="roles"
                  entityId={user.id}
                  count={user.roleCount ?? 0}
                >
                  {t('roleCount', { count: user.roleCount ?? 0 })}
                </RelationCountChip>
              ),
            },
            {
              key: 'groups',
              label: {
                icon: <GroupIcon className="h-3 w-3" />,
                text: t('table.groups'),
              },
              value: (
                <RelationCountChip
                  entity="user"
                  relation="groups"
                  entityId={user.id}
                  count={user.groupCount ?? 0}
                >
                  {t('groupCount', { count: user.groupCount ?? 0 })}
                </RelationCountChip>
              ),
            },
            {
              key: 'permissions',
              label: {
                icon: <ShieldCheck className="h-3 w-3" />,
                text: t('table.permissions'),
              },
              value: (
                <RelationCountChip
                  entity="user"
                  relation="permissions"
                  entityId={user.id}
                  count={user.permissionCount ?? 0}
                >
                  {t('permissionCount', { count: user.permissionCount ?? 0 })}
                </RelationCountChip>
              ),
            },
            {
              key: 'apiKeys',
              label: {
                icon: <KeyRound className="h-3 w-3" />,
                text: t('form.apiKeys'),
              },
              value: (
                <Badge variant="secondary">
                  {t('apiKeyCount', { count: user.projectUserApiKeyCount ?? 0 })}
                </Badge>
              ),
            },
            {
              key: 'authMethods',
              label: {
                icon: <LogIn className="h-3 w-3" />,
                text: t('form.authMethods'),
              },
              value: <UserAuthMethodsChip user={user} />,
            },
            {
              key: 'tags',
              label: {
                icon: <Tags className="h-3 w-3" />,
                text: t('table.tags'),
              },
              value: (
                <RelationCountChip
                  entity="user"
                  relation="tags"
                  entityId={user.id}
                  count={getEntityTagCount(user)}
                >
                  {tCommon('tagCount', { count: getEntityTagCount(user) })}
                </RelationCountChip>
              ),
            },
            ...audit.items(user),
          ])}
        />
      )}
      getHref={(user) => entityHref('users', user.id)}
      getLabel={(user) => user.name}
    />
  );
}
