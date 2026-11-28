import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import type { AuthorizationResult, IsAuthorizedInput } from '@grantjs/schema';

import { AuthorizationError } from '@/lib/errors';

/**
 * The one check of `ProjectUser:ExportCredentials` made inside an operation that is guarded by a
 * different permission: a CDM export that asks for password hashes, and the download of its
 * result. The credential export itself is guarded by the transport (`authorizeRestRoute`); this
 * is for the cases where the permission only applies to an option of a wider operation.
 *
 * A denial is an error naming the missing permission, never a silent drop of the option.
 */
export async function assertMayExportCredentials(auth: {
  isAuthorized(input: IsAuthorizedInput): Promise<AuthorizationResult>;
}): Promise<void> {
  const result = await auth.isAuthorized({
    permission: { resource: ResourceSlug.ProjectUser, action: ResourceAction.ExportCredentials },
    context: {},
  });
  if (!result.authorized) {
    throw new AuthorizationError(
      'Password hashes are exported only with the ProjectUser:ExportCredentials permission',
      result.reason ?? undefined
    );
  }
}
