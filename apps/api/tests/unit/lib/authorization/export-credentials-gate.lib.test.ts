import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import { describe, expect, it, vi } from 'vitest';

import { assertMayExportCredentials } from '@/lib/authorization/export-credentials-gate.lib';
import { AuthorizationError } from '@/lib/errors';

describe('assertMayExportCredentials', () => {
  it('asks for ProjectUser:ExportCredentials and passes when it is held', async () => {
    const isAuthorized = vi.fn().mockResolvedValue({ authorized: true });
    await expect(assertMayExportCredentials({ isAuthorized })).resolves.toBeUndefined();
    expect(isAuthorized).toHaveBeenCalledWith({
      permission: { resource: ResourceSlug.ProjectUser, action: ResourceAction.ExportCredentials },
      context: {},
    });
  });

  it('refuses with an error that names the permission, never a silent pass', async () => {
    const isAuthorized = vi.fn().mockResolvedValue({ authorized: false, reason: 'NO_PERMISSION' });
    const attempt = assertMayExportCredentials({ isAuthorized });
    await expect(attempt).rejects.toBeInstanceOf(AuthorizationError);
    await expect(attempt).rejects.toThrow(/ProjectUser:ExportCredentials/);
  });
});
