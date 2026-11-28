import type { CdmApplyContext, IGroupTagService } from '@grantjs/core';

import { ValidationError } from '@/lib/errors';
import { readCdmInputSearchable } from '@/lib/search-document.lib';
import { mergeUserAssignmentImporterMetadata } from '@/lib/sync-project-user-search-document.lib';
import type { Transaction } from '@/lib/transaction-manager.lib';
import type { ResolvedCdmPermission } from '@/repositories/project-import.repository';

import type { CdmEntityBuilder } from './cdm-entity-builder';
import type { CdmPermissionRefInternal } from './cdm-internal.types';

/**
 * The one way an import creates a group from the document's `groups[]` entry: for a role that
 * names it (`roles[].groups`) and for a user that is in it (`users[].groups`). The group is
 * created once, with the document group key as its external key, and every later reference
 * to the same key gets the same row.
 *
 * It carries what the entry says: name, description, its own permissions, `searchable`,
 * `metadata`, and its tags (each must be in `tags[]`, `primaryTag` marks the primary one).
 * A key with no entry is refused with a `ValidationError` that starts with `position`.
 */
export async function ensureCdmDocumentGroup(
  deps: { builder: CdmEntityBuilder; groupTags: IGroupTagService },
  ctx: CdmApplyContext,
  params: {
    groupKey: string;
    permissionRefs: readonly CdmPermissionRefInternal[];
    /** Names where the reference is, for the error of an unknown key. */
    position: string;
  },
  tx: Transaction
): Promise<{ groupId: string; created: boolean }> {
  const { groupKey, permissionRefs, position } = params;
  const existing = ctx.produced.groupIdsByKey.get(groupKey);
  if (existing) return { groupId: existing, created: false };

  const doc = ctx.documentGroupsByKey.get(groupKey);
  if (!doc) {
    throw new ValidationError(
      `${position}: unknown groupKey '${groupKey}'; must appear in the groups section`
    );
  }
  const displayName =
    doc.name != null && String(doc.name).trim() !== '' ? String(doc.name).trim() : groupKey;
  const description =
    typeof doc.description === 'string' && doc.description.trim() !== ''
      ? doc.description.trim()
      : null;
  const perms = permissionRefs.map(
    (r) =>
      ctx.lookupResolvedRef({
        permissionKey: r.permissionKey ?? null,
        resourceSlug: r.resourceSlug ?? null,
        action: r.action ?? null,
        permissionId: r.permissionId ?? null,
        condition: (r.condition as Record<string, unknown> | null | undefined) ?? null,
      }) as ResolvedCdmPermission
  );
  const searchable = readCdmInputSearchable(doc.searchable);
  const importerMetadata = mergeUserAssignmentImporterMetadata(
    doc.metadata as Record<string, unknown> | null | undefined,
    searchable
  );
  const created = await deps.builder.createDocumentGroup(
    ctx.projectId,
    groupKey,
    displayName,
    description,
    perms,
    importerMetadata ?? doc.metadata,
    tx,
    searchable
  );
  const groupId = created.groupId;
  ctx.produced.groupIdsByKey.set(groupKey, groupId);

  const tagKeys = new Set((doc.tags ?? []).map((k) => k.trim()).filter((k) => k !== ''));
  const primaryTagKey = doc.primaryTag?.trim() ?? '';
  for (const tagKey of tagKeys) {
    const tagId = ctx.produced.tagIds.get(tagKey);
    if (!tagId) {
      throw new ValidationError(
        `groups[${groupKey}]: unknown tagKey '${tagKey}'; must appear in the tags section`
      );
    }
    await deps.groupTags.addGroupTag({ groupId, tagId, isPrimary: tagKey === primaryTagKey }, tx);
    ctx.result.groupTagsLinked += 1;
  }

  ctx.result.groupsCreated += 1;
  ctx.result.groupPermissionsLinked += created.groupPermissions;
  ctx.result.projectGroupsLinked += created.projectGroups;
  ctx.result.projectPermissionsLinked += created.projectPermissions;
  ctx.result.projectResourcesLinked += created.projectResources;
  return { groupId, created: true };
}
