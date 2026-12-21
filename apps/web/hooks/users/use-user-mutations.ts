import { useTranslations } from 'next-intl';
import { ApolloCache } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import {
  ConfirmUserPictureUploadDocument,
  ConfirmUserPictureUploadMutation,
  CreateUserDocument,
  CreateUserInput,
  DeleteUserDocument,
  LinkProjectUserIdentityDocument,
  LinkProjectUserIdentityInput,
  MutationDeleteUserArgs,
  RequestUserPictureUploadUrlDocument,
  RequestUserPictureUploadUrlMutation,
  Scope,
  SetProjectUserEmailDocument,
  SetProjectUserEmailInput,
  SetProjectUserPasswordDocument,
  SetProjectUserPasswordInput,
  UpdateUserDocument,
  UpdateUserInput,
  UploadUserPictureDocument,
  UploadUserPictureInput,
  UploadUserPictureResult,
  User,
} from '@grantjs/schema';
import { toast } from 'sonner';

import { type DirectUploadBody, runDirectUpload } from '@/lib/direct-upload';
import {
  EMAIL_HELD_BY_PROJECT_MEMBER,
  hasGraphQLErrorCode,
  hasGraphQLErrorReason,
} from '@/lib/graphql-error-code';

import { evictUsersCache } from './cache';

export function useUserMutations() {
  const t = useTranslations('users');

  const update = (cache: ApolloCache) => {
    evictUsersCache(cache);
  };

  const [createUser] = useMutation<{ createUser: User }>(CreateUserDocument, {
    update,
  });

  const [updateUser] = useMutation<{ updateUser: User }>(UpdateUserDocument, {
    update,
  });

  const [deleteUser] = useMutation<{ deleteUser: User }>(DeleteUserDocument, {
    update,
  });

  const [setProjectUserEmail] = useMutation<{ setProjectUserEmail: User }>(
    SetProjectUserEmailDocument,
    {
      update,
    }
  );

  const [linkProjectUserIdentity] = useMutation<{ linkProjectUserIdentity: User }>(
    LinkProjectUserIdentityDocument,
    {
      update,
    }
  );

  const [setProjectUserPassword] = useMutation<{ setProjectUserPassword: User }>(
    SetProjectUserPasswordDocument,
    {
      update,
    }
  );

  const [uploadUserPicture] = useMutation<{ uploadUserPicture: UploadUserPictureResult }>(
    UploadUserPictureDocument,
    {
      update,
    }
  );

  // Minting changes nothing, so it carries no cache update; the confirm is what makes
  // the new picture the current one.
  const [requestUserPictureUploadUrl] = useMutation<RequestUserPictureUploadUrlMutation>(
    RequestUserPictureUploadUrlDocument
  );

  const [confirmUserPictureUpload] = useMutation<ConfirmUserPictureUploadMutation>(
    ConfirmUserPictureUploadDocument,
    {
      update,
    }
  );

  /**
   * `onConflict`: called instead of the error toast when another user holds the address, so a
   * caller that can offer the identity link takes over. Without it, `conflictDescription`
   * replaces the raw API text in the toast; any other error keeps the generic toast. The error
   * is rethrown either way. `silentSuccess` skips the success toast for a caller that follows
   * the create with a step of its own (the link) and reports the outcome itself.
   */
  const handleCreateUser = async (
    input: CreateUserInput,
    options?: {
      onConflict?: () => void;
      conflictDescription?: string;
      silentSuccess?: boolean;
    }
  ) => {
    try {
      const result = await createUser({
        variables: { input },
      });

      if (!options?.silentSuccess) toast.success(t('notifications.createSuccess'));
      return result.data?.createUser;
    } catch (error) {
      const conflict = hasGraphQLErrorCode(error, 'CONFLICT');
      // A member of this project already uses the address: the link step could only fail
      // (and leave a stray user), so it is never offered and nothing was created.
      if (hasGraphQLErrorReason(error, EMAIL_HELD_BY_PROJECT_MEMBER)) {
        toast.error(t('notifications.createError'), {
          description: t('notifications.emailHeldByMember'),
        });
        throw error;
      }
      if (conflict && options?.onConflict) {
        options.onConflict();
        throw error;
      }
      console.error('Error creating user:', error);
      toast.error(t('notifications.createError'), {
        description:
          conflict && options?.conflictDescription
            ? options.conflictDescription
            : error instanceof Error
              ? error.message
              : 'An unknown error occurred',
      });
      throw error;
    }
  };

  const handleUpdateUser = async (id: string, input: UpdateUserInput) => {
    try {
      const result = await updateUser({
        variables: { id, input },
      });

      toast.success(t('notifications.updateSuccess'));
      return result.data?.updateUser;
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error(t('notifications.updateError'), {
        description: error instanceof Error ? error.message : 'An unknown error occurred',
      });
      throw error;
    }
  };

  const handleDeleteUser = async (params: MutationDeleteUserArgs, name: string) => {
    const { id, scope } = params;
    try {
      const result = await deleteUser({
        variables: { id, scope },
      });

      toast.success(t('notifications.deleteSuccess'), {
        description: `${name} has been removed from the system`,
      });
      return result.data?.deleteUser;
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error(t('notifications.deleteError'), {
        description: error instanceof Error ? error.message : 'An unknown error occurred',
      });
      throw error;
    }
  };

  /**
   * `onConflict`: called instead of the error toast when another account holds the address,
   * so a caller that can offer the identity link takes over. Without it, the conflict gets a
   * toast that says what happened (`conflictDescription` when the caller knows more). The
   * error is rethrown either way, so the form stays open.
   */
  const handleSetProjectUserEmail = async (
    input: SetProjectUserEmailInput,
    options?: { onConflict?: () => void; conflictDescription?: string }
  ) => {
    try {
      const result = await setProjectUserEmail({
        variables: { input },
      });

      toast.success(t('notifications.setEmailSuccess'));
      return result.data?.setProjectUserEmail;
    } catch (error) {
      const conflict = hasGraphQLErrorCode(error, 'CONFLICT');
      // A member of this project already uses the address: no link is offered.
      if (hasGraphQLErrorReason(error, EMAIL_HELD_BY_PROJECT_MEMBER)) {
        toast.error(t('notifications.setEmailError'), {
          description: t('notifications.emailHeldByMember'),
        });
        throw error;
      }
      if (conflict && options?.onConflict) {
        options.onConflict();
        throw error;
      }
      console.error('Error setting project user email:', error);
      toast.error(t('notifications.setEmailError'), {
        description: conflict
          ? (options?.conflictDescription ?? t('notifications.setEmailConflict'))
          : error instanceof Error
            ? error.message
            : 'An unknown error occurred',
      });
      throw error;
    }
  };

  /**
   * `errorDescription` replaces the raw API text when the caller knows what to do next.
   * `conflictDescription` takes its place when the link itself is refused as a conflict (the
   * holder is already in the project, or outside its organization): retrying cannot help.
   */
  const handleLinkProjectUserIdentity = async (
    input: LinkProjectUserIdentityInput,
    options?: { errorDescription?: string; conflictDescription?: string }
  ) => {
    try {
      const result = await linkProjectUserIdentity({
        variables: { input },
      });

      toast.success(t('notifications.linkIdentitySuccess'));
      return result.data?.linkProjectUserIdentity;
    } catch (error) {
      console.error('Error linking project user identity:', error);
      toast.error(t('notifications.linkIdentityError'), {
        description:
          (hasGraphQLErrorCode(error, 'CONFLICT') ? options?.conflictDescription : undefined) ??
          options?.errorDescription ??
          (error instanceof Error ? error.message : 'An unknown error occurred'),
      });
      throw error;
    }
  };

  // The input carries the password, so nothing here logs it or echoes it: the success
  // toast is a fixed string, and the failure path logs only the error message (the API
  // never puts the value in a refusal).
  const handleSetProjectUserPassword = async (input: SetProjectUserPasswordInput) => {
    try {
      const result = await setProjectUserPassword({
        variables: { input },
      });

      toast.success(t('notifications.setPasswordSuccess'));
      return result.data?.setProjectUserPassword;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'An unknown error occurred';
      console.error('Error setting project user password:', message);
      toast.error(t('notifications.setPasswordError'), {
        description: message,
      });
      throw error;
    }
  };

  const handleUploadUserPicture = async (input: UploadUserPictureInput) => {
    try {
      const result = await uploadUserPicture({
        variables: { input },
      });

      toast.success(t('notifications.uploadPictureSuccess'));
      return result.data?.uploadUserPicture;
    } catch (error) {
      console.error('Error uploading user picture:', error);
      toast.error(t('notifications.uploadPictureError'), {
        description: error instanceof Error ? error.message : 'An unknown error occurred',
      });
      throw error;
    }
  };

  /**
   * The administrator target. `userId` and `scope` are the caller's claim about whose
   * picture this is, and they reach the storage path — so they are sent identically to
   * both steps and the API re-checks the permission at each. Nothing here is trusted to
   * carry authorization between the two requests.
   *
   * No toast on failure: the upload dialog renders it inline where the user is looking.
   */
  const handleUploadUserPictureDirect = async (
    target: { userId: string; scope: Scope },
    file: DirectUploadBody,
    options?: { signal?: AbortSignal }
  ) => {
    const result = await runDirectUpload(
      {
        mint: async (descriptor) =>
          (
            await requestUserPictureUploadUrl({
              variables: { input: { ...descriptor, ...target } },
            })
          ).data?.requestUserPictureUploadUrl,
        confirm: async ({ filename }) =>
          (
            await confirmUserPictureUpload({
              variables: { input: { filename, ...target } },
            })
          ).data?.confirmUserPictureUpload,
      },
      file,
      options
    );

    toast.success(t('notifications.uploadPictureSuccess'));
    return result;
  };

  return {
    createUser: handleCreateUser,
    updateUser: handleUpdateUser,
    deleteUser: handleDeleteUser,
    setProjectUserEmail: handleSetProjectUserEmail,
    linkProjectUserIdentity: handleLinkProjectUserIdentity,
    setProjectUserPassword: handleSetProjectUserPassword,
    uploadUserPicture: handleUploadUserPicture,
    uploadUserPictureDirect: handleUploadUserPictureDirect,
  };
}
