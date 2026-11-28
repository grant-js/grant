import type { CdmApplyContext, IGroupTagService } from '@grantjs/core';

import { ValidationError } from '@/lib/errors';
import { readCdmInputSearchable } from '@/lib/search-document.lib';
import { mergeUserAssignmentImporterMetadata } from '@/lib/sync-project-user-search-document.lib';
import type { Transaction } from '@/lib/transaction-manager.lib';
import type { ResolvedCdmPermission } from '@/repositories/project-import.repository';

import type { CdmEntityBuilder } from './cdm-entity-builder';
import type { CdmPermissionRefInternal } from './cdm-internal.types';
import { type CdmMatch, resolveCdmConflict, syncTagPivots } from './cdm-key-match.lib';
import type { CdmMergeSupport } from './cdm-merge-links.lib';

/** The document group keys matched in the project, looked up once per import (one query). */
const groupMatchesByCtx = new WeakMap<CdmApplyContext, Promise<Map<string, CdmMatch>>>();

function matchedGroups(
  merge: CdmMergeSupport,
  ctx: CdmApplyContext
): Promise<Map<string, CdmMatch>> {
  let matches = groupMatchesByCtx.get(ctx);
  if (!matches) {
    matches = merge.matchRows('group', ctx, [...ctx.documentGroupsByKey.keys()]);
    groupMatchesByCtx.set(ctx, matches);
  }
  return matches;
}

/**
 * The one way an import creates a group from the document's `groups[]` entry: for a role that
 * names it (`roles[].groups`) and for a user that is in it (`users[].groups`). The group is
 * created once, with the document group key as its external key, and every later reference
 * to the same key gets the same row.
 *
 * It carries what the entry says: name, description, its own permissions, `searchable`,
 * `metadata`, and its tags (each must be in `tags[]`, `primaryTag` marks the primary one).
 * A key with no entry is refused with a `ValidationError` that starts with `position`.
 *
 * With `merge`, a key first looks for a group of the project (its import marker, or a group made
 * outside CDM that an export names by its generated key). A match is updated in place, gets the
 * permissions and tags it lacks (never loses one), and `created` is false; `mode.onConflict`
 * can leave it as it is (`skip`) or refuse the import (`fail`). Without `merge`, or with no
 * match, the group is created.
 */
export async function ensureCdmDocumentGroup(
  deps: { builder: CdmEntityBuilder; groupTags: IGroupTagService; merge?: CdmMergeSupport },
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
  const match = deps.merge ? (await matchedGroups(deps.merge, ctx)).get(groupKey) : undefined;
  if (deps.merge && match) {
    ctx.produced.groupIdsByKey.set(groupKey, match.id);
    if (!resolveCdmConflict(ctx, match, `groups[${groupKey}]`)) {
      return { groupId: match.id, created: false };
    }
    await deps.merge.updateGroup(ctx, match, {
      key: groupKey,
      name: deps.builder.truncateName(displayName.trim() !== '' ? displayName.trim() : groupKey),
      description,
      importerMetadata: doc.metadata,
      searchable,
    });
    ctx.result.groupPermissionsLinked += await deps.merge.linkGroupPermissions(
      ctx,
      match.id,
      perms
    );

    const desired = [...new Set((doc.tags ?? []).map((k) => k.trim()).filter((k) => k !== ''))].map(
      (tagKey) => {
        const tagId = ctx.produced.tagIds.get(tagKey);
        if (!tagId) {
          throw new ValidationError(
            `groups[${groupKey}]: unknown tagKey '${tagKey}'; must appear in the tags section`
          );
        }
        return { tagId, isPrimary: tagKey === (doc.primaryTag?.trim() ?? '') };
      }
    );
    if (desired.length > 0) {
      ctx.result.groupTagsLinked += await syncTagPivots(
        {
          add: async (groupId, tagId, isPrimary) => {
            await deps.groupTags.addGroupTag({ groupId, tagId, isPrimary }, tx);
          },
          setPrimary: async (groupId, tagId, isPrimary) => {
            await deps.groupTags.updateGroupTag({ groupId, tagId, isPrimary }, tx);
          },
        },
        match.id,
        desired,
        await deps.groupTags.getGroupTags({ groupId: match.id }, tx)
      );
    }
    return { groupId: match.id, created: false };
  }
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
