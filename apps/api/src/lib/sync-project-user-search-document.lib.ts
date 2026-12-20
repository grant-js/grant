import type {
  IProjectUserRepository,
  IUserAuthenticationMethodRepository,
  IUserRepository,
} from '@grantjs/core';
import { UserAuthenticationMethodProvider } from '@grantjs/schema';

import { toMetadataRecord } from '@/lib/effective-project-user-metadata.lib';
import { Transaction } from '@/lib/transaction-manager.lib';

import {
  buildSearchDocument,
  CDM_SEARCHABLE_METADATA_KEY,
  mergeImporterMetadataWithSearchable,
} from './search-document.lib';

export interface SyncProjectUserSearchDocumentParams {
  projectId: string;
  userId: string;
  searchable?: Record<string, unknown> | null;
}

function readSearchableRecord(raw: unknown): Record<string, unknown> | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  return raw as Record<string, unknown>;
}

function mergeIdentityEmailsIntoSearchable(
  searchable: Record<string, unknown> | null,
  identityEmails: string[]
): Record<string, unknown> | null {
  if (identityEmails.length === 0) {
    return searchable;
  }
  const merged: Record<string, unknown> = { ...(searchable ?? {}) };
  identityEmails.forEach((email, index) => {
    merged[`identityEmail${index}`] = email;
  });
  return merged;
}

async function resolveIdentityEmails(
  authMethods: IUserAuthenticationMethodRepository | undefined,
  userId: string,
  transaction?: Transaction
): Promise<string[]> {
  if (!authMethods) {
    return [];
  }
  const methods = await authMethods.getUserAuthenticationMethods({ userId }, transaction);
  const emails = new Set<string>();
  for (const method of methods) {
    if (
      method.provider === UserAuthenticationMethodProvider.Email &&
      typeof method.providerId === 'string' &&
      method.providerId.includes('@')
    ) {
      emails.add(method.providerId.trim().toLowerCase());
    }
    const providerEmail = method.providerData?.email;
    if (typeof providerEmail === 'string' && providerEmail.includes('@')) {
      emails.add(providerEmail.trim().toLowerCase());
    }
  }
  return [...emails];
}

/**
 * Pure build: the `search_document` text a membership row should hold, from the CDM
 * searchable, pivot metadata, the global user identity fields and the auth-method emails.
 * Reads only; returns `null` when the user has no membership row in the project that the
 * transaction can see. `current` is the text the row holds now (`undefined` when the row
 * does not carry it, so the caller writes).
 */
export async function buildProjectUserSearchDocument(
  projectUsers: IProjectUserRepository,
  users: IUserRepository,
  params: SyncProjectUserSearchDocumentParams,
  transaction?: Transaction,
  authMethods?: IUserAuthenticationMethodRepository
): Promise<{ searchDocument: string; current: string | undefined } | null> {
  const rows = await projectUsers.getProjectUsers(
    { projectId: params.projectId, userId: params.userId },
    transaction
  );
  if (rows.length === 0) {
    return null;
  }
  const pivot = rows[0];
  const userPage = await users.getUsers({ ids: [params.userId], limit: 1 }, transaction);
  const globalUser = userPage.users[0];

  const pivotMetadata = toMetadataRecord(pivot.metadata);
  const explicitSearchable =
    params.searchable ??
    readSearchableRecord(
      (pivotMetadata.cdmSource as Record<string, unknown> | undefined)?.[
        CDM_SEARCHABLE_METADATA_KEY
      ]
    );
  const identityEmails = await resolveIdentityEmails(authMethods, params.userId, transaction);
  const searchable = mergeIdentityEmailsIntoSearchable(explicitSearchable, identityEmails);

  const searchDocument = buildSearchDocument({
    kind: 'user',
    name: pivot.displayName ?? globalUser?.name ?? undefined,
    displayName: pivot.displayName,
    globalUserName: globalUser?.name,
    searchable,
    metadata: pivotMetadata,
  });
  // The repository entity spreads the table row, so the column is present at runtime.
  const current = (pivot as { searchDocument?: unknown }).searchDocument;
  return { searchDocument, current: typeof current === 'string' ? current : undefined };
}

/**
 * Recomputes `project_users.search_document` (see `buildProjectUserSearchDocument`) and
 * persists it only when it differs from what the row holds, so an unchanged row keeps its
 * `updated_at`.
 */
export async function syncProjectUserSearchDocument(
  projectUsers: IProjectUserRepository,
  users: IUserRepository,
  params: SyncProjectUserSearchDocumentParams,
  transaction?: Transaction,
  authMethods?: IUserAuthenticationMethodRepository
): Promise<void> {
  const built = await buildProjectUserSearchDocument(
    projectUsers,
    users,
    params,
    transaction,
    authMethods
  );
  if (!built || built.current === built.searchDocument) {
    return;
  }
  await projectUsers.updateProjectUserSearchDocument(
    {
      projectId: params.projectId,
      userId: params.userId,
      searchDocument: built.searchDocument,
    },
    transaction
  );
}

export type RepairProjectUserSearchDocumentOutcome =
  'changed' | 'unchanged' | 'missing' | 'conflict';

/**
 * Same build and persist-if-changed as `syncProjectUserSearchDocument`, for the repair job:
 * reports what happened and, in a dry run, writes nothing.
 *
 * The write is conditional on the text this call read, so a concurrent writer (another
 * repair for the same user, an import, an inline rebuild) is never overwritten with older
 * text. A miss re-reads and retries once, since the row now holds a newer writer's text that
 * may itself be stale; a second miss reports `conflict`. That is safe to leave: every
 * address write enqueues its own repair after it commits, and the next run converges.
 */
export async function repairProjectUserSearchDocument(
  projectUsers: IProjectUserRepository,
  users: IUserRepository,
  params: SyncProjectUserSearchDocumentParams & { dryRun: boolean },
  transaction?: Transaction,
  authMethods?: IUserAuthenticationMethodRepository
): Promise<RepairProjectUserSearchDocumentOutcome> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const built = await buildProjectUserSearchDocument(
      projectUsers,
      users,
      params,
      transaction,
      authMethods
    );
    if (!built) {
      return 'missing';
    }
    if (built.current === built.searchDocument) {
      return 'unchanged';
    }
    if (params.dryRun) {
      return 'changed';
    }
    const written = await projectUsers.updateProjectUserSearchDocument(
      {
        projectId: params.projectId,
        userId: params.userId,
        searchDocument: built.searchDocument,
        // A row that does not carry the column cannot be compared: write unconditionally.
        ...(built.current !== undefined ? { expectedCurrent: built.current } : {}),
      },
      transaction
    );
    if (written !== null) {
      return 'changed';
    }
  }
  return 'conflict';
}

/**
 * Rebuilds the search text of every membership of `userId` that the caller's transaction can
 * see. Addresses belong to the user, so one address change affects all of the user's
 * memberships. Under the restricted database role a project-scoped transaction sees only
 * that project's `project_users` row (RLS on `app.current_project_id`), so there it rebuilds
 * the current project's row only; a transaction without a project scope (self-service)
 * sees every membership. Same build and persist path as `syncProjectUserSearchDocument`.
 */
export async function syncUserProjectSearchDocuments(
  projectUsers: IProjectUserRepository,
  users: IUserRepository,
  params: { userId: string },
  transaction?: Transaction,
  authMethods?: IUserAuthenticationMethodRepository
): Promise<void> {
  const memberships = await projectUsers.getProjectUsers({ userId: params.userId }, transaction);
  for (const membership of memberships) {
    await syncProjectUserSearchDocument(
      projectUsers,
      users,
      { projectId: membership.projectId, userId: params.userId },
      transaction,
      authMethods
    );
  }
}

export function mergeUserAssignmentImporterMetadata(
  metadata: Record<string, unknown> | null | undefined,
  searchable: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
  return mergeImporterMetadataWithSearchable(metadata ?? undefined, searchable ?? undefined);
}
