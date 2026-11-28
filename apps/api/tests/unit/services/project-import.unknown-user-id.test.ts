/**
 * The pre-pass of `ProjectImportService.applyProjectCdmImport` for `findBy: id` users.
 *
 * One batched lookup sorts the ids: a live id is left alone, an id with no row becomes a keyed
 * user under the same value (counted, one aggregated warning), a soft-deleted id is refused by
 * position before anything is applied. A spy handler records what the pipeline then receives.
 */
import type { ICdmEntityHandler } from '@grantjs/core';
import { CdmFindBy, CdmModeStrategy, type Scope, Tenant } from '@grantjs/schema';
import { describe, expect, it, vi } from 'vitest';

import type { CdmDocumentInput } from '@/lib/cdm/cdm-document.schemas';
import type { CdmUserProvisionInternal } from '@/lib/cdm/cdm-internal.types';
import { ValidationError } from '@/lib/errors';
import { ProjectImportService } from '@/services/project-import.service';

const accountId = '10000000-0000-4000-8000-000000000020';
const projectId = '10000000-0000-4000-8000-000000000011';
const scope: Scope = { tenant: Tenant.AccountProject, id: `${accountId}:${projectId}` };
const tx = {};

const LIVE_A = '20000000-0000-4000-8000-00000000000a';
const LIVE_B = '20000000-0000-4000-8000-00000000000b';
const UNKNOWN_A = '30000000-0000-4000-8000-00000000000a';
const UNKNOWN_B = '30000000-0000-4000-8000-00000000000b';
const UNKNOWN_C = '30000000-0000-4000-8000-00000000000c';
const DELETED = '40000000-0000-4000-8000-00000000000d';

const userRow = (value: string, findBy: CdmFindBy): CdmDocumentInput['users'][number] => ({
  key: { value, findBy },
  name: 'Person',
  roles: [],
  groups: [],
  permissions: [],
  tags: [],
  primaryTag: null,
  apiKeys: [],
  metadata: null,
});

function setup(classified: { live?: string[]; softDeleted?: string[] }) {
  const classifyUserIds = vi.fn().mockResolvedValue({
    live: new Set(classified.live ?? []),
    softDeleted: new Set(classified.softDeleted ?? []),
  });
  const seen: { provisioned: CdmUserProvisionInternal[]; assigned: unknown[] } = {
    provisioned: [],
    assigned: [],
  };
  const spy = (inputKey: string, sink: unknown[]): ICdmEntityHandler =>
    ({
      inputKey,
      validateInput: vi.fn(),
      collectPermissionRefs: () => [],
      teardown: vi.fn(),
      apply: vi.fn(async (_ctx: unknown, slice: readonly unknown[]) => {
        sink.push(...slice);
      }),
    }) as unknown as ICdmEntityHandler;
  // Constructor: the import repository, 33 collaborators the pre-pass never touches, then the
  // optional export repository and the handler registry.
  const unused = Array.from({ length: 33 }, () => ({}) as never);
  const Service = ProjectImportService as unknown as new (
    ...args: unknown[]
  ) => ProjectImportService;
  const service = new Service({ classifyUserIds }, ...unused, undefined, [
    spy('provisionedUsers', seen.provisioned),
    spy('userAssignments', seen.assigned),
  ]);
  const run = (users: CdmDocumentInput['users']) => {
    const input: CdmDocumentInput = {
      version: 1,
      id: null,
      mode: { strategy: CdmModeStrategy.Merge, onConflict: null, confirmDestructive: false },
      roles: [],
      users,
      resources: [],
      permissions: [],
      groups: [],
      tags: [],
    };
    const before = JSON.stringify(input);
    const result = service.importProjectCdm({ projectId, scope, input }, tx);
    return { input, before, result };
  };
  return { classifyUserIds, seen, run };
}

describe('ProjectImportService findBy id pre-pass', () => {
  it('leaves a live id untouched and counts nothing', async () => {
    const { classifyUserIds, seen, run } = setup({ live: [LIVE_A] });
    const { result } = run([userRow(LIVE_A, CdmFindBy.Id)]);

    const out = await result;

    expect(out.usersKeyedFromUnknownId).toBe(0);
    expect(out.warnings).toEqual([]);
    expect(seen.provisioned).toHaveLength(0);
    expect(seen.assigned).toMatchObject([{ userId: LIVE_A, userKey: null }]);
    expect(classifyUserIds).toHaveBeenCalledWith([LIVE_A], tx);
  });

  it('rewrites an unknown id to a keyed user under the same value, counts it and warns once', async () => {
    const { seen, run } = setup({});
    const { result } = run([userRow(UNKNOWN_A, CdmFindBy.Id)]);

    const out = await result;

    expect(out.usersKeyedFromUnknownId).toBe(1);
    expect(seen.provisioned).toMatchObject([{ externalKey: UNKNOWN_A, findBy: 'key' }]);
    expect(seen.assigned).toMatchObject([{ userId: null, userKey: UNKNOWN_A }]);
    const warnings = out.warnings.filter((w) => w.includes('findBy id reference'));
    expect(warnings).toEqual([
      'users: 1 findBy id reference(s) name no user on this instance; imported as keyed users under the same value',
    ]);
    expect(out.warnings.join('\n')).not.toContain(UNKNOWN_A);
  });

  it('handles a mix of live and unknown ids with one aggregated warning', async () => {
    const { seen, run } = setup({ live: [LIVE_A, LIVE_B] });
    const { result } = run([
      userRow(UNKNOWN_A, CdmFindBy.Id),
      userRow(LIVE_A, CdmFindBy.Id),
      userRow(UNKNOWN_B, CdmFindBy.Id),
      userRow(LIVE_B, CdmFindBy.Id),
      userRow('plain-key', CdmFindBy.Key),
    ]);

    const out = await result;

    expect(out.usersKeyedFromUnknownId).toBe(2);
    expect(out.warnings.filter((w) => w.includes('findBy id reference'))).toHaveLength(1);
    expect(out.warnings.find((w) => w.includes('findBy id reference'))).toContain('users: 2 ');
    expect(seen.provisioned.map((p) => p.externalKey).sort()).toEqual(
      [UNKNOWN_A, UNKNOWN_B, 'plain-key'].sort()
    );
    expect(
      seen.assigned.map((a) => (a as { userId: string | null }).userId).filter(Boolean)
    ).toEqual([LIVE_A, LIVE_B]);
  });

  it('refuses a soft-deleted id with a position-only message', async () => {
    const { seen, run } = setup({ softDeleted: [DELETED] });
    const { result } = run([userRow(UNKNOWN_A, CdmFindBy.Id), userRow(DELETED, CdmFindBy.Id)]);

    const failure = await result.catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ValidationError);
    expect((failure as Error).message).toBe('users[1]: findBy id names a deleted user');
    expect((failure as Error).message).not.toContain(DELETED);
    expect(seen.provisioned).toHaveLength(0);
    expect(seen.assigned).toHaveLength(0);
  });

  it('does not mutate the caller input', async () => {
    const { run } = setup({ live: [LIVE_A] });
    const { input, before, result } = run([
      userRow(UNKNOWN_A, CdmFindBy.Id),
      userRow(LIVE_A, CdmFindBy.Id),
    ]);

    await result;

    expect(JSON.stringify(input)).toBe(before);
    expect(input.users[0].key.findBy).toBe(CdmFindBy.Id);
  });

  it('asks the repository once for many ids, and not at all without findBy id users', async () => {
    const many = setup({ live: [LIVE_A] });
    await many.run([
      userRow(LIVE_A, CdmFindBy.Id),
      userRow(UNKNOWN_A, CdmFindBy.Id),
      userRow(UNKNOWN_B, CdmFindBy.Id),
      userRow(UNKNOWN_C, CdmFindBy.Id),
      userRow('k', CdmFindBy.Key),
    ]).result;

    expect(many.classifyUserIds).toHaveBeenCalledTimes(1);
    expect(many.classifyUserIds.mock.calls[0][0]).toEqual([
      LIVE_A,
      UNKNOWN_A,
      UNKNOWN_B,
      UNKNOWN_C,
    ]);

    const none = setup({});
    await none.run([userRow('k', CdmFindBy.Key)]).result;
    expect(none.classifyUserIds).not.toHaveBeenCalled();
  });

  it('refuses an unknown id that a findBy key entry shares by value, by position and without the value', async () => {
    const { run } = setup({});
    const { result } = run([userRow(UNKNOWN_A, CdmFindBy.Id), userRow(UNKNOWN_A, CdmFindBy.Key)]);

    const failure = await result.catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ValidationError);
    expect((failure as Error).message).toMatch(/^users\[0\]: /);
    expect((failure as Error).message).not.toContain(UNKNOWN_A);
  });
});

describe('ProjectImportService legacy export entries', () => {
  const GENERATED_A = 'cdm-user-0123456789abcdef';
  const GENERATED_B = 'cdm-user-fedcba9876543210';
  const legacyRow = (value: string) => ({
    ...userRow(value, CdmFindBy.Key),
    metadata: { grantUserId: LIVE_A },
  });

  it('drops every matching entry, counts them and warns once without a key', async () => {
    const { seen, run } = setup({});
    const { input, before, result } = run([
      legacyRow(GENERATED_A),
      userRow('plain-key', CdmFindBy.Key),
      legacyRow(GENERATED_B),
    ]);

    const out = await result;

    expect(out.usersSkippedLegacyExportEntry).toBe(2);
    expect(seen.provisioned.map((p) => p.externalKey)).toEqual(['plain-key']);
    expect(seen.assigned).toHaveLength(1);
    expect(out.warnings).toEqual([
      'users: 2 entries from an older export (generated key, no assignments) were skipped',
    ]);
    expect(out.warnings.join('\n')).not.toContain('cdm-user-');
    expect(JSON.stringify(input)).toBe(before);
  });

  it('keeps an entry that has a role', async () => {
    const { seen, run } = setup({});
    const { result } = run([{ ...legacyRow(GENERATED_A), roles: ['role-a'] }]);

    const out = await result.catch((e: unknown) => e);

    expect(seen.provisioned.map((p) => p.externalKey)).toEqual([GENERATED_A]);
    expect((out as { usersSkippedLegacyExportEntry?: number }).usersSkippedLegacyExportEntry).toBe(
      0
    );
  });

  it('keeps the id pre-pass positions pointing at the document sent', async () => {
    const { run } = setup({ softDeleted: [DELETED] });
    const { result } = run([legacyRow(GENERATED_A), userRow(DELETED, CdmFindBy.Id)]);

    const failure = await result.catch((e: unknown) => e);

    expect((failure as Error).message).toBe('users[1]: findBy id names a deleted user');
  });
});
