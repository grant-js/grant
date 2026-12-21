'use client';

import { useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { ApiKeys } from '@/components/features/api-keys';
import { UserSetEmailDialog } from '@/components/features/users/user-set-email-dialog';
import { UserSetPasswordDialog } from '@/components/features/users/user-set-password-dialog';
import { FeatureDetailLayout, FeatureDetailSkeleton } from '@/components/layout';
import { useScopeFromParams } from '@/hooks/common';
import { useUsers } from '@/hooks/users';
import { useRouter } from '@/i18n/navigation';
import { getEntityDetailUrl } from '@/lib/entity-detail-url';
import { useUsersStore } from '@/stores/users.store';

import { UserGeneralCard } from './user-general-card';
import { UserGroups } from './user-groups';
import { UserMetadataCard } from './user-metadata-card';
import { UserPermissions } from './user-permissions';
import { UserRoles } from './user-roles';
import { UserSignInCard } from './user-sign-in-card';
import { UserTags } from './user-tags';

export function UserDetailViewer() {
  const t = useTranslations('user');
  const params = useParams();
  const userId = params.userId as string;
  const router = useRouter();
  const scope = useScopeFromParams();
  const setCurrentUser = useUsersStore((state) => state.setCurrentUser);
  const setUserToSetEmail = useUsersStore((state) => state.setUserToSetEmail);
  const setUserToSetPassword = useUsersStore((state) => state.setUserToSetPassword);

  const { users, loading, error, refetch } = useUsers({
    scope: scope!,
    ids: [userId],
    limit: 1,
  });

  const user = useMemo(() => users[0], [users]);

  useEffect(() => {
    setCurrentUser(user || null);
    return () => {
      setCurrentUser(null);
    };
  }, [user, setCurrentUser]);

  // The dialogs are driven through the users store, which the users list shares: leaving the
  // page must not leave one open for the list to show.
  useEffect(() => {
    return () => {
      setUserToSetEmail(null);
      setUserToSetPassword(null);
    };
  }, [setUserToSetEmail, setUserToSetPassword]);

  const handleEmailDone = async ({ linkedUserId }: { linkedUserId?: string }) => {
    if (linkedUserId) {
      // The link retired the viewed user: show the existing user that now holds the membership.
      router.push(
        getEntityDetailUrl({
          organizationId: params.organizationId as string | undefined,
          accountId: params.accountId as string | undefined,
          projectId: params.projectId as string | undefined,
          entitySegment: 'users',
          entityId: linkedUserId,
        })
      );
      return;
    }
    await refetch();
  };

  if (loading && !user) {
    return (
      <FeatureDetailSkeleton
        cards={[
          { showAvatar: true, showFooter: true, rows: 2 },
          { variant: 'table', rows: 2 },
          { variant: 'json', showFooter: true },
          { variant: 'table', rows: 4, showToolbar: true },
          { variant: 'table', rows: 4, showToolbar: true },
          { variant: 'table', rows: 4, showToolbar: true },
          { variant: 'table', rows: 3, showToolbar: true },
          { variant: 'table', rows: 3, showToolbar: true },
        ]}
      />
    );
  }

  if (error || !user) {
    return <div>{t('loading.error')}</div>;
  }

  return (
    <FeatureDetailLayout>
      <UserGeneralCard user={user} onAfterUserMutation={refetch} />
      <UserSignInCard user={user} />
      <UserMetadataCard user={user} onAfterUserMutation={refetch} />
      <UserRoles user={user} />
      <UserGroups user={user} />
      <UserPermissions user={user} />
      <ApiKeys />
      <UserTags user={user} />
      <UserSetEmailDialog onDone={handleEmailDone} />
      <UserSetPasswordDialog onDone={() => refetch()} />
    </FeatureDetailLayout>
  );
}
