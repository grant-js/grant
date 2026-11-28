import type {
  CdmApplyContext,
  CdmExportContext,
  CdmPermissionRefSpec,
  CdmTeardownContext,
  ICdmEntityHandler,
  IProjectTagService,
  ITagService,
} from '@grantjs/core';
import { TagCdmInput } from '@grantjs/schema';

import { buildCdmImportMetadata, mergeCdmImporterMetadata } from '@/constants/cdm-import.constants';
import { ValidationError } from '@/lib/errors';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type { ProjectImportRepository } from '@/repositories/project-import.repository';

import { cdmExportKey } from '../cdm-export-key.lib';
import { extractCdmSourceMetadata } from '../cdm-export-metadata.lib';
import {
  buildMatchedCdmMetadata,
  isSameJson,
  matchCdmRowsByKey,
  resolveCdmConflict,
} from '../cdm-key-match.lib';

const TAG_INPUT_KEY = 'tags' as const;

/**
 * Handler for the CDM `tags` section. Owns CDM-marked tag rows
 * (`tags.metadata.cdmImport.kind === 'tag'`) and their `project_tags`
 * membership for the importing project.
 *
 * Order = 5: runs before `RoleTemplateCdmEntity` (10) and
 * `UserAssignmentCdmEntity` (20) so those handlers can resolve `tagKeys` /
 * `groupTagKeys` against `produced.tagIds` populated here.
 *
 * Teardown deletes only CDM-marked tags belonging to this project plus
 * their pivot rows (`project_tags`, `role_tags`, `group_tags`, `user_tags`,
 * `project_app_tags`, `permission_tags`, `resource_tags`).
 * User-created tags are never touched.
 *
 * Apply matches each key against the project's tags first (see {@link matchCdmRowsByKey}): a
 * match is updated in place (or skipped, or refused, per `mode.onConflict`), never created again.
 */
export class TagCdmEntity implements ICdmEntityHandler<TagCdmInput, TagCdmInput> {
  public readonly handlerKind = 'tag';
  public readonly inputKey = TAG_INPUT_KEY;
  public readonly order = 5;

  constructor(
    private readonly importRepo: ProjectImportRepository,
    private readonly exportRepo: ProjectExportRepository,
    private readonly tags: ITagService,
    private readonly projectTags: IProjectTagService
  ) {}

  public validateInput(input: readonly TagCdmInput[]): void {
    const externalKeys = new Set<string>();
    for (const t of input) {
      const key = t.key?.trim() ?? '';
      if (key === '') {
        throw new ValidationError('tags[]: key is required for each tag');
      }
      if (externalKeys.has(key)) {
        throw new ValidationError(`Duplicate tags key: ${key}`);
      }
      externalKeys.add(key);
      if (typeof t.name !== 'string' || t.name.trim() === '') {
        throw new ValidationError(`tags[${key}]: name is required`);
      }
      if (typeof t.color !== 'string' || t.color.trim() === '') {
        throw new ValidationError(`tags[${key}]: color is required`);
      }
    }
  }

  public collectPermissionRefs(_input: readonly TagCdmInput[]): readonly CdmPermissionRefSpec[] {
    return [];
  }

  public async teardown(ctx: CdmTeardownContext): Promise<void> {
    const tx = ctx.tx as Transaction;
    const tagIds = await this.importRepo.listCdmTagIdsForProject(ctx.projectId, tx);
    if (tagIds.length === 0) return;
    await this.importRepo.bulkSoftDeleteCdmTags(tagIds, ctx.projectId, tx);
  }

  public async apply(ctx: CdmApplyContext, input: readonly TagCdmInput[]): Promise<void> {
    const tx = ctx.tx as Transaction;
    // One batched lookup. A key that names a tag of the project (its own import marker, or a
    // tag made outside CDM that an export names by its generated key) is that tag, not a new one.
    const matches = await matchCdmRowsByKey(this.importRepo, {
      kind: 'tag',
      projectId: ctx.projectId,
      keys: input.map((row) => row.key?.trim() ?? ''),
      result: ctx.result,
      tx,
    });
    for (const row of input) {
      const key = row.key?.trim() ?? '';
      const match = matches.get(key);
      if (match) {
        ctx.produced.tagIds.set(key, match.id);
        if (!resolveCdmConflict(ctx, match, `tags[${key}]`)) continue;
        const metadata = buildMatchedCdmMetadata({
          existing: match.row.metadata,
          projectId: ctx.projectId,
          kind: 'tag',
          externalKey: key,
          importerMetadata: row.metadata,
        });
        if (
          match.row.name === row.name &&
          match.row.color === row.color &&
          isSameJson(match.row.metadata, metadata)
        ) {
          continue;
        }
        await this.tags.updateTag(
          match.id,
          { scope: ctx.scope, name: row.name, color: row.color, metadata },
          tx
        );
        ctx.result.tagsUpdated += 1;
        continue;
      }
      const tagMetadata = mergeCdmImporterMetadata(
        buildCdmImportMetadata(ctx.projectId, 'tag', key),
        row.metadata
      );
      const tag = await this.tags.createTag(
        {
          name: row.name,
          color: row.color,
          metadata: tagMetadata,
        },
        tx
      );
      await this.projectTags.addProjectTag(
        {
          projectId: ctx.projectId,
          tagId: tag.id,
          isPrimary: false,
        },
        tx
      );
      ctx.produced.tagIds.set(key, tag.id);
      ctx.result.tagsCreated += 1;
      ctx.result.projectTagsLinked += 1;
    }
  }

  /**
   * Project current `project_tags` membership back to `TagCdmInput[]`.
   *
   * Identity: `key = cdmExportKey({ kind: 'tag', ... })`: the key the import gave the tag, or
   * a generated one built from the Grant id alone (never the name or colour, which a rename
   * changes). Every other handler maps its own pivot rows (`role_tags`, `group_tags`,
   * `user_tags`, `resource_tags`, `permission_tags`) back to the same key through the same
   * function. The Grant id is preserved under `metadata.grantTagId` for traceability.
   *
   * Metadata: importer-supplied `cdmSource` is forwarded; Grant strips the
   * reserved `cdmImport` envelope on export and adds `grantTagId` for
   * traceability.
   */
  public async export(ctx: CdmExportContext): Promise<readonly TagCdmInput[]> {
    const tx = ctx.tx as Transaction | undefined;
    const rows = await this.exportRepo.getProjectTagDefinitions(ctx.projectId, tx);
    return rows.map((r) => {
      const cdmSource = extractCdmSourceMetadata(r.metadata);
      const metadata = {
        ...(cdmSource ?? {}),
        grantTagId: r.tagId,
      };
      return {
        key: cdmExportKey({
          kind: 'tag',
          projectId: ctx.projectId,
          grantId: r.tagId,
          metadata: r.metadata,
        }),
        name: r.name,
        color: r.color,
        metadata,
      };
    });
  }
}
