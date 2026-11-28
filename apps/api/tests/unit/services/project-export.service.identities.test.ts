/**
 * Opt-in identities in `ProjectExportService.exportProjectCdm` (E5): email users as
 * `findBy: email`, project password hashes, and the redaction rules around them.
 *
 * Addresses use `example.test`; hashes are generated here, never real ones.
 */
import { randomBytes } from 'node:crypto';

import type { CdmExportContext, CdmPermissionRefSpec, ICdmEntityHandler } from '@grantjs/core';
import { type CdmHandlerInputKey, CredentialKind, type Scope, Tenant } from '@grantjs/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loggerSpy = vi.hoisted(() => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  trace: vi.fn(),
  fatal: vi.fn(),
  child: vi.fn(),
}));
vi.mock('@/lib/logger', () => ({ createLogger: () => loggerSpy }));

import { ProjectExportService } from '@/services/project-export.service';

const accountId = '10000000-0000-4000-8000-000000000020';
const projectId = '10000000-0000-4000-8000-000000000011';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };

const withHash = '30000000-0000-4000-8000-0000000000a1';
const withoutHash = '30000000-0000-4000-8000-0000000000a2';
const noEmail = '30000000-0000-4000-8000-0000000000a3';
const provisioned = '30000000-0000-4000-8000-0000000000a4';
const syncJobId = '40000000-0000-4000-8000-000000000001';

const ADDRESS = (label: string) => `${label}@example.test`;
/** A throwaway bcrypt-shaped string, unique per run, so a leak is found by its value. */
const HASH_ONE = `$2b$10$${randomBytes(40).toString('base64url')}`.slice(0, 60);

function stubHandler(
  inputKey: CdmHandlerInputKey,
  exported: readonly unknown[]
): ICdmEntityHandler {
  return {
    handlerKind: String(inputKey),
    inputKey,
    order: 100,
    validateInput: vi.fn(),
    collectPermissionRefs: vi.fn(() => [] as readonly CdmPermissionRefSpec[]),
    teardown: vi.fn(),
    apply: vi.fn(),
    export: vi.fn(async (_ctx: CdmExportContext) => exported),
  };
}

function build() {
  const getEmailsByUserIds = vi.fn(async (ids: string[]) => {
    const all = new Map([
      [withHash, ADDRESS('with-hash')],
      [withoutHash, ADDRESS('without-hash')],
      [provisioned, ADDRESS('provisioned')],
    ]);
    return new Map([...all].filter(([id]) => ids.includes(id)));
  });
  const exportCredentials = vi.fn(
    async (params: { userIds: readonly string[]; kinds: readonly CredentialKind[] }) => ({
      users: params.userIds.map((userId) => ({
        userId,
        password: userId === withHash ? { algorithm: 'bcrypt', hash: HASH_ONE } : null,
        apiKeySecrets: null,
      })),
    })
  );
  const handlers = [
    stubHandler('userAssignments', [
      { exportUserId: withHash, userKey: 'k-with-hash', roleTemplateKeys: [], name: 'One' },
      { exportUserId: withoutHash, userId: withoutHash, roleTemplateKeys: [], name: 'Two' },
      { exportUserId: noEmail, userKey: 'k-no-email', roleTemplateKeys: [], name: 'Three' },
    ]),
    stubHandler('provisionedUsers', [
      { externalKey: 'k-provisioned', userId: provisioned, findBy: 'key', name: 'Four' },
    ]),
  ];
  const constructorArgs = [
    {}, // importRepo
    { getProjectNameForCdmDocument: vi.fn().mockResolvedValue('Test project') },
    ...Array.from({ length: 29 }, () => ({})),
    {}, // cdmImportTombstones
    { exportCredentials },
    { getEmailsByUserIds },
    handlers,
  ] as unknown as ConstructorParameters<typeof ProjectExportService>;
  return {
    service: new ProjectExportService(...constructorArgs),
    getEmailsByUserIds,
    exportCredentials,
  };
}

const keysOf = (doc: {
  users?: readonly { key: { value: string; findBy?: string | null } }[] | null;
}) => (doc.users ?? []).map((u) => `${u.key.findBy}:${u.key.value}`).sort();

const logged = () =>
  JSON.stringify([
    loggerSpy.debug.mock.calls,
    loggerSpy.info.mock.calls,
    loggerSpy.warn.mock.calls,
    loggerSpy.error.mock.calls,
  ]);

describe('ProjectExportService opt-in identities', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is off by default: no address is read and every user keeps its key', async () => {
    const { service, getEmailsByUserIds, exportCredentials } = build();
    const out = await service.exportProjectCdm({ projectId, scope });
    expect(getEmailsByUserIds).not.toHaveBeenCalled();
    expect(exportCredentials).not.toHaveBeenCalled();
    expect(keysOf(out)).toEqual(
      ['key:k-with-hash', `id:${withoutHash}`, 'key:k-no-email', 'key:k-provisioned'].sort()
    );
    expect(JSON.stringify(out)).not.toContain('example.test');
  });

  it('writes an email user as findBy email under its address, and others as before', async () => {
    const { service, exportCredentials } = build();
    const out = await service.exportProjectCdm({ projectId, scope, includeUserEmails: true });
    expect(keysOf(out)).toEqual(
      [
        `email:${ADDRESS('with-hash')}`,
        `email:${ADDRESS('without-hash')}`,
        `email:${ADDRESS('provisioned')}`,
        'key:k-no-email',
      ].sort()
    );
    // Hashes were not asked for: no credential read, no password field.
    expect(exportCredentials).not.toHaveBeenCalled();
    expect(out.users?.every((u) => u.password == null)).toBe(true);
  });

  it('adds the hash only with includePasswordHashes, only to a user that has one', async () => {
    const { service, exportCredentials } = build();
    const out = await service.exportProjectCdm({
      projectId,
      scope,
      includeUserEmails: true,
      includePasswordHashes: true,
      syncJobId,
    });
    const byKey = new Map((out.users ?? []).map((u) => [u.key.value, u]));
    expect(byKey.get(ADDRESS('with-hash'))?.password).toEqual({
      algorithm: 'bcrypt',
      hash: HASH_ONE,
    });
    expect(byKey.get(ADDRESS('without-hash'))?.password).toBeUndefined();
    expect(byKey.get('k-no-email')?.password).toBeUndefined();

    // One read, through the credential export, for the email users only.
    expect(exportCredentials).toHaveBeenCalledTimes(1);
    const call = exportCredentials.mock.calls[0][0] as {
      userIds: string[];
      kinds: unknown[];
      auditMetadata: Record<string, unknown>;
    };
    expect(call.kinds).toEqual([CredentialKind.Password]);
    expect([...call.userIds].sort()).toEqual([withHash, withoutHash, provisioned].sort());
    expect(call.auditMetadata).toEqual({ source: 'cdm-export', syncJobId });
  });

  it('refuses hashes without addresses, before reading anything', async () => {
    const { service, getEmailsByUserIds, exportCredentials } = build();
    await expect(
      service.exportProjectCdm({ projectId, scope, includePasswordHashes: true })
    ).rejects.toThrow(/requires includeUserEmails/);
    expect(getEmailsByUserIds).not.toHaveBeenCalled();
    expect(exportCredentials).not.toHaveBeenCalled();
  });

  it('reads nothing when the users section is not exported', async () => {
    const { service, getEmailsByUserIds, exportCredentials } = build();
    await service.exportProjectCdm({
      projectId,
      scope,
      sections: ['roles'],
      includeUserEmails: true,
      includePasswordHashes: true,
    });
    expect(getEmailsByUserIds).not.toHaveBeenCalled();
    expect(exportCredentials).not.toHaveBeenCalled();
  });

  it('never logs an address or a hash, and never hands one to the audit metadata', async () => {
    const { service, exportCredentials } = build();
    await service.exportProjectCdm({
      projectId,
      scope,
      includeUserEmails: true,
      includePasswordHashes: true,
      syncJobId,
    });
    expect(logged()).not.toContain('example.test');
    expect(logged()).not.toContain(HASH_ONE);
    const auditMetadata = JSON.stringify(
      (exportCredentials.mock.calls[0][0] as unknown as { auditMetadata: unknown }).auditMetadata
    );
    expect(auditMetadata).not.toContain('example.test');
    expect(auditMetadata).not.toContain(HASH_ONE);
  });
});
