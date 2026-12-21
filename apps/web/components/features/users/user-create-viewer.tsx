'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useGrant, type UseGrantResult } from '@grantjs/client/react';
import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { CreateUserInput, Tenant } from '@grantjs/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { EntityCreateToolbar, FullPageLoader } from '@/components/common';
import { UserCreateGeneralCard } from '@/components/features/user/user-create-general-card';
import { UserCreateGroups } from '@/components/features/user/user-create-groups';
import { UserCreateMetadataCard } from '@/components/features/user/user-create-metadata-card';
import { UserCreatePermissions } from '@/components/features/user/user-create-permissions';
import { UserCreateRoles } from '@/components/features/user/user-create-roles';
import { UserCreateTags } from '@/components/features/user/user-create-tags';
import { DashboardLayout, FeatureDetailLayout } from '@/components/layout';
import { Form } from '@/components/ui/form';
import { usePageTitle } from '@/hooks';
import { useRequiresEmailVerificationForMutation } from '@/hooks/auth';
import { useScopeFromParams } from '@/hooks/common';
import { useUserMutations } from '@/hooks/users';
import { useRouter } from '@/i18n/navigation';
import { getEntityDetailUrl } from '@/lib/entity-detail-url';
import {
  EMAIL_HELD_BY_PROJECT_MEMBER,
  hasGraphQLErrorCode,
  hasGraphQLErrorReason,
} from '@/lib/graphql-error-code';

import { UserLinkIdentityDialog } from './user-link-identity-dialog';
import { createUserSchema, UserCreateFormValues } from './user-types';

const USER_CREATE_FORM_ID = 'user-create-form';

/** A create refused because another user holds the address, waiting for the operator's answer. */
interface PendingLink {
  /** The create input without the address: what is created when the operator confirms. */
  input: CreateUserInput;
  email: string;
  /** Only that a password was typed, never its value: the link path does not apply it. */
  passwordDropped: boolean;
}

const EMPTY_PASSWORD_VALUES = { password: '', confirmPassword: '' } as const;

interface UserCreateViewerProps {
  sidebar: ReactNode;
}

export function UserCreateViewer({ sidebar }: UserCreateViewerProps) {
  const t = useTranslations('user');
  const tNotifications = useTranslations('users.notifications');
  usePageTitle('user.create');
  const scope = useScopeFromParams();
  const params = useParams();
  const router = useRouter();
  const { createUser, linkProjectUserIdentity } = useUserMutations();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingLink, setPendingLink] = useState<PendingLink | null>(null);
  const [isLinking, setIsLinking] = useState(false);

  const requiresEmailVerification = useRequiresEmailVerificationForMutation(scope);

  const createGrant = useGrant(ResourceSlug.User, ResourceAction.Create, {
    scope,
    returnLoading: true,
  }) as UseGrantResult;

  const isProjectCreateScope =
    scope?.tenant === Tenant.OrganizationProject || scope?.tenant === Tenant.AccountProject;
  const setEmailGrant = useGrant(ResourceSlug.ProjectUser, ResourceAction.SetEmail, {
    scope,
    enabled: isProjectCreateScope,
    returnLoading: true,
  }) as UseGrantResult;
  const canSetEmail = Boolean(isProjectCreateScope && setEmailGrant.isGranted);
  const setPasswordGrant = useGrant(ResourceSlug.ProjectUser, ResourceAction.SetPassword, {
    scope,
    enabled: isProjectCreateScope,
    returnLoading: true,
  }) as UseGrantResult;
  const canSetPassword = Boolean(isProjectCreateScope && setPasswordGrant.isGranted);
  // The identity link exists in organization projects only.
  const isOrganizationProject = scope?.tenant === Tenant.OrganizationProject;
  const linkGrant = useGrant(ResourceSlug.ProjectUser, ResourceAction.LinkIdentity, {
    scope,
    enabled: isOrganizationProject,
    returnLoading: true,
  }) as UseGrantResult;
  const canLinkIdentity = Boolean(isOrganizationProject && linkGrant.isGranted);
  // Until the check resolves the page cannot tell "no permission" from "not yet known".
  const isCheckingLinkGrant = isOrganizationProject && linkGrant.isLoading;

  const isCheckingCreateGrant = createGrant.isLoading;
  const canCreate = createGrant.isGranted;
  const canRenderCreateForm =
    Boolean(scope) && !requiresEmailVerification && !isCheckingCreateGrant && canCreate;

  const form = useForm<UserCreateFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      email: '',
      roleIds: [],
      groupIds: [],
      permissionIds: [],
      tagIds: [],
      primaryTagId: '',
      metadata: {},
      ...EMPTY_PASSWORD_VALUES,
    },
  });

  // A typed password lives in the form only: it does not outlive the page.
  useEffect(() => {
    return () => form.reset();
  }, [form]);

  const handleCancel = () => {
    router.back();
  };

  const goToUser = (userId: string) => {
    router.push(
      getEntityDetailUrl({
        organizationId: params.organizationId as string | undefined,
        accountId: params.accountId as string | undefined,
        projectId: params.projectId as string | undefined,
        entitySegment: 'users',
        entityId: userId,
      })
    );
  };

  const handleSubmit = async (values: UserCreateFormValues) => {
    if (!scope || !canCreate || isCheckingLinkGrant) return;
    setIsSubmitting(true);
    try {
      const metadataValue =
        values.metadata &&
        typeof values.metadata === 'object' &&
        !Array.isArray(values.metadata) &&
        Object.keys(values.metadata).length > 0
          ? values.metadata
          : undefined;

      const email = canSetEmail && values.email?.trim() ? values.email.trim() : undefined;

      const password = canSetPassword && values.password ? values.password : undefined;

      // Never holds the email or the password: it is what the link path re-creates.
      const inputWithoutEmail: CreateUserInput = {
        scope,
        name: values.name,
        roleIds: values.roleIds?.length ? values.roleIds : undefined,
        groupIds: values.groupIds?.length ? values.groupIds : undefined,
        permissionIds: values.permissionIds?.length ? values.permissionIds : undefined,
        tagIds: values.tagIds?.length ? values.tagIds : undefined,
        primaryTagId: values.primaryTagId || undefined,
        metadata: metadataValue,
      };

      let conflictOptions: { onConflict?: () => void; conflictDescription?: string } | undefined;
      if (email) {
        conflictOptions = canLinkIdentity
          ? {
              onConflict: () =>
                setPendingLink({
                  input: inputWithoutEmail,
                  email,
                  passwordDropped: password !== undefined,
                }),
            }
          : {
              conflictDescription: isOrganizationProject
                ? tNotifications('createEmailConflictNoLink')
                : tNotifications('createEmailConflictAccountProject'),
            };
      }

      let user;
      try {
        user = await createUser(
          {
            ...inputWithoutEmail,
            ...(email ? { email } : {}),
            ...(password ? { password } : {}),
          },
          conflictOptions
        );
      } catch (error) {
        // The mutation hook has already told the operator (or opened the link step). A policy
        // refusal of the password also shows on its field; the message never carries the value.
        // A member of this project already uses the address: no link step, nothing was created.
        // The hook has toasted; the field says it too, and the typed values stay in the form.
        if (hasGraphQLErrorReason(error, EMAIL_HELD_BY_PROJECT_MEMBER)) {
          form.setError('email', { message: 'users.form.emailHeldByMember' });
        }
        if (password && hasGraphQLErrorCode(error, 'VALIDATION_ERROR')) {
          form.setError('password', { message: 'users.form.passwordRefused' });
        }
        return;
      }

      if (user) {
        form.reset();
        goToUser(user.id);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Confirmed link: create the user without the address, then link it to the existing user.
   * The two calls are not one transaction, so a failed link leaves the created user behind and
   * says how to finish (Set email on it).
   */
  const handleConfirmLink = async () => {
    if (!pendingLink) return;
    // The typed password is discarded here: the re-create below never carries it.
    form.setValue('password', '');
    form.setValue('confirmPassword', '');
    setIsLinking(true);
    try {
      let created;
      try {
        created = await createUser(pendingLink.input, { silentSuccess: true });
      } catch {
        // The mutation hook has told the operator; nothing was created.
        setPendingLink(null);
        return;
      }
      if (!created) {
        setPendingLink(null);
        toast.error(tNotifications('createError'));
        return;
      }
      try {
        const linked = await linkProjectUserIdentity(
          { userId: created.id, email: pendingLink.email, scope: pendingLink.input.scope },
          {
            errorDescription: tNotifications('createdWithoutEmail'),
            conflictDescription: tNotifications('createdWithoutEmailCannotLink'),
          }
        );
        setPendingLink(null);
        goToUser(linked?.id ?? created.id);
      } catch {
        setPendingLink(null);
        goToUser(created.id);
      }
    } finally {
      setIsLinking(false);
    }
  };

  const renderContent = () => {
    if (!scope || requiresEmailVerification) {
      return null;
    }

    if (isCheckingCreateGrant) {
      return <FullPageLoader />;
    }

    if (!canCreate) {
      return null;
    }

    return (
      <FeatureDetailLayout>
        <Form {...form}>
          <form
            id={USER_CREATE_FORM_ID}
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            <UserCreateGeneralCard
              showEmailField={canSetEmail}
              showPasswordField={canSetPassword}
            />
            <UserCreateMetadataCard />
            <UserCreateRoles />
            <UserCreateGroups />
            <UserCreatePermissions />
            <UserCreateTags />
          </form>
        </Form>
      </FeatureDetailLayout>
    );
  };

  return (
    <DashboardLayout
      title={t('create.title')}
      sidebar={sidebar}
      actions={
        canRenderCreateForm ? (
          <EntityCreateToolbar
            formId={USER_CREATE_FORM_ID}
            isSubmitting={isSubmitting}
            submitDisabled={isCheckingLinkGrant}
            onCancel={handleCancel}
            labelsNamespace="users"
          />
        ) : undefined
      }
    >
      <div className="p-4">{renderContent()}</div>
      <UserLinkIdentityDialog
        email={pendingLink?.email ?? null}
        isLinking={isLinking}
        variant="create"
        note={pendingLink?.passwordDropped ? tNotifications('createPasswordNotApplied') : undefined}
        onConfirm={() => void handleConfirmLink()}
        onCancel={() => setPendingLink(null)}
      />
    </DashboardLayout>
  );
}
