'use client';

import { type ReactNode, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useGrant } from '@grantjs/client/react';
import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { User } from '@grantjs/schema';
import { KeyRound, LogIn, Mail } from 'lucide-react';

import { CopyToClipboard, EntityDetailInfoTable, FeatureModuleCard } from '@/components/common';
import { OAuthProviderIcon } from '@/components/common/oauth-provider-icon';
import { Button } from '@/components/ui/button';
import { useRequiresEmailVerificationForMutation } from '@/hooks/auth';
import { useProjectUserScope } from '@/hooks/common';
import { useUsersStore } from '@/stores/users.store';

interface UserSignInCardProps {
  user: User;
}

function getAuthMethodIcon(provider: string): ReactNode {
  const className = 'h-3 w-3 text-muted-foreground';
  switch (provider.toLowerCase()) {
    case 'email':
      return <Mail className={className} />;
    case 'github':
    case 'google':
      return <OAuthProviderIcon provider={provider.toLowerCase()} className={className} />;
    default:
      return <LogIn className={className} />;
  }
}

/**
 * How a project user signs in: the sign-in methods it has, and the operator actions that change
 * them (Set email, Set password). Both open the dialogs the users list uses; the detail viewer
 * mounts those. No project-password status is shown: the API's `hasPassword` is the platform
 * credential, not the project one.
 */
export function UserSignInCard({ user }: UserSignInCardProps) {
  const t = useTranslations('user.signIn');
  const tInfo = useTranslations('user.info');
  const tUsers = useTranslations('users.actions');
  const tProjectApps = useTranslations('projectApps');
  // Set email and Set password act on the membership, in the project scope (not the member detail scope).
  const scope = useProjectUserScope();
  const setUserToSetEmail = useUsersStore((state) => state.setUserToSetEmail);
  const setUserToSetPassword = useUsersStore((state) => state.setUserToSetPassword);

  const canSetEmail = useGrant(ResourceSlug.ProjectUser, ResourceAction.SetEmail, {
    scope: scope!,
  });
  const canSetPassword = useGrant(ResourceSlug.ProjectUser, ResourceAction.SetPassword, {
    scope: scope!,
  });
  const requiresEmailVerification = useRequiresEmailVerificationForMutation(scope);

  const rows = useMemo(
    () =>
      (user.authenticationMethods ?? []).map((method) => ({
        id: `${method.provider}-${method.providerId}`,
        icon: getAuthMethodIcon(method.provider),
        label: tProjectApps(
          `providers.${method.provider}` as 'providers.email' | 'providers.github'
        ),
        value: (
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate font-semibold">{method.providerId}</span>
            <CopyToClipboard
              text={method.providerId}
              size="sm"
              variant="ghost"
              className="shrink-0"
            />
          </div>
        ),
      })),
    [user.authenticationMethods, tProjectApps]
  );

  const showSetEmail = !!scope && !requiresEmailVerification && canSetEmail;
  const showSetPassword = !!scope && !requiresEmailVerification && canSetPassword;

  return (
    <FeatureModuleCard
      title={t('title')}
      description={t('description')}
      collapsible
      footer={
        showSetEmail || showSetPassword ? (
          <div className="flex w-full flex-wrap justify-end gap-3">
            {showSetEmail && (
              <Button type="button" variant="outline" onClick={() => setUserToSetEmail(user)}>
                <Mail className="mr-2 h-4 w-4" />
                {tUsers('setEmail')}
              </Button>
            )}
            {showSetPassword && (
              <Button type="button" variant="outline" onClick={() => setUserToSetPassword(user)}>
                <KeyRound className="mr-2 h-4 w-4" />
                {tUsers('setPassword')}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {rows.length > 0 ? (
        <EntityDetailInfoTable
          tableId="user.signIn"
          rows={rows}
          fieldColumnHeader={tInfo('tableField')}
          valueColumnHeader={tInfo('tableValue')}
          withTopSeparator={false}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      )}
    </FeatureModuleCard>
  );
}
