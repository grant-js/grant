'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useGrant, type UseGrantResult } from '@grantjs/client/react';
import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { Tenant, User as UserType } from '@grantjs/schema';
import { z } from 'zod';

import { DialogField, EditDialog } from '@/components/common';
import { useRequiresEmailVerificationForMutation } from '@/hooks/auth';
import { useProjectUserScope } from '@/hooks/common';
import { useUserMutations } from '@/hooks/users';
import { useUsersStore } from '@/stores/users.store';

import { UserLinkIdentityDialog } from './user-link-identity-dialog';

const setEmailSchema = z.object({
  email: z.email('errors.validation.invalidEmail'),
});

type SetEmailFormValues = z.infer<typeof setEmailSchema>;

const mapUserToFormValues = (_user: UserType): SetEmailFormValues => ({
  email: '',
});

interface PendingLink {
  userId: string;
  email: string;
}

interface UserSetEmailDialogProps {
  /**
   * Called after the address was set, or after it ended in a link (then `linkedUserId` is the
   * existing user that now holds the membership and the viewed user no longer exists). The users
   * list needs nothing; the detail page refetches or follows the link.
   */
  onDone?: (outcome: { linkedUserId?: string }) => unknown;
}

export function UserSetEmailDialog({ onDone }: UserSetEmailDialogProps = {}) {
  const tNotifications = useTranslations('users.notifications');
  const scope = useProjectUserScope();
  const { setProjectUserEmail, linkProjectUserIdentity } = useUserMutations();
  const userToSetEmail = useUsersStore((state) => state.userToSetEmail);
  const setUserToSetEmail = useUsersStore((state) => state.setUserToSetEmail);
  const [pendingLink, setPendingLink] = useState<PendingLink | null>(null);
  const [isLinking, setIsLinking] = useState(false);

  const { isGranted: canSetEmail, isLoading: isSetEmailLoading } = useGrant(
    ResourceSlug.ProjectUser,
    ResourceAction.SetEmail,
    { scope: scope!, enabled: !!userToSetEmail, returnLoading: true }
  ) as UseGrantResult;
  // The link exists in organization projects only.
  const canLinkIdentity = useGrant(ResourceSlug.ProjectUser, ResourceAction.LinkIdentity, {
    scope: scope!,
    enabled: !!userToSetEmail && scope?.tenant === Tenant.OrganizationProject,
  });
  const requiresEmailVerification = useRequiresEmailVerificationForMutation(scope);

  if (!scope || requiresEmailVerification) return null;
  if (!isSetEmailLoading && !canSetEmail) return null;

  // The link replaces a member that cannot sign in (`ProjectUserIdentityLinkService`); a member
  // with its own sign-in method would be refused, so it is not offered one.
  const linkable = canLinkIdentity && scope.tenant === Tenant.OrganizationProject;
  const targetHasSignIn = (userToSetEmail?.authenticationMethods?.length ?? 0) > 0;
  const offerLink = linkable && !targetHasSignIn;

  const fields: DialogField[] = [
    {
      name: 'email',
      label: 'form.email',
      placeholder: 'form.email',
      type: 'email',
      required: true,
    },
  ];

  const handleUpdate = async (userId: string, values: SetEmailFormValues) => {
    const result = await setProjectUserEmail(
      {
        userId,
        email: values.email,
        scope,
      },
      offerLink
        ? { onConflict: () => setPendingLink({ userId, email: values.email }) }
        : linkable
          ? { conflictDescription: tNotifications('setEmailConflictHasSignIn') }
          : undefined
    );
    try {
      await onDone?.({});
    } catch {
      // The address is set; a failed refresh must not read as a failed set.
    }
    return result;
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setUserToSetEmail(null);
      setPendingLink(null);
    }
  };

  const handleLink = async () => {
    if (!pendingLink) return;
    setIsLinking(true);
    try {
      const linked = await linkProjectUserIdentity({ ...pendingLink, scope });
      setPendingLink(null);
      setUserToSetEmail(null);
      await onDone?.({ linkedUserId: linked?.id });
    } catch {
      // The mutation hook has already told the operator; the confirm stays open.
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <>
      <EditDialog
        entity={userToSetEmail}
        open={!!userToSetEmail}
        schema={setEmailSchema}
        defaultValues={{ email: '' }}
        fields={fields}
        title="setEmailDialog.title"
        description="setEmailDialog.description"
        confirmText="setEmailDialog.confirm"
        cancelText="setEmailDialog.cancel"
        updatingText="setEmailDialog.updating"
        translationNamespace="users"
        mapEntityToFormValues={mapUserToFormValues}
        onUpdate={handleUpdate}
        onOpenChange={handleOpenChange}
      />
      <UserLinkIdentityDialog
        email={pendingLink?.email ?? null}
        isLinking={isLinking}
        onConfirm={() => void handleLink()}
        onCancel={() => setPendingLink(null)}
      />
    </>
  );
}
