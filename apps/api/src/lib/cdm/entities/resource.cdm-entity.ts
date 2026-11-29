import type {
  CdmApplyContext,
  CdmExportContext,
  CdmPermissionRefSpec,
  CdmTeardownContext,
  ICdmEntityHandler,
  IProjectResourceService,
  IResourceService,
} from '@grantjs/core';
import type { ResourceCdmInput } from '@grantjs/schema';

import {
  buildCdmImportMetadata,
  CDM_EXPORT_CATALOG_SNAPSHOT_KEY,
  isCdmCatalogRow,
  isCdmCatalogSnapshotMetadata,
  isProjectCdmImportKind,
  mergeCdmImporterMetadata,
  readGrantResourceIdFromCdmExportMetadata,
} from '@/constants/cdm-import.constants';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type { ProjectImportRepository } from '@/repositories/project-import.repository';

import { cdmExportKey, cdmTagKeyById } from '../cdm-export-key.lib';
import { extractCdmSourceMetadata } from '../cdm-export-metadata.lib';
import {
  buildMatchedCdmMetadata,
  isSameJson,
  matchCdmRowsByKey,
  resolveCdmConflict,
} from '../cdm-key-match.lib';
import { mapOwnerIdToExportedTagFields } from '../pivot-tag-export.lib';

const RESOURCE_INPUT_KEY = 'resources' as const;

/**
 * Handler for the CDM `resources` section. Owns CDM-marked resource rows
 * (`resources.metadata.cdmImport.kind === 'resource'`) and their
 * `project_resources` membership for the importing project.
 *
 * Export includes every resource linked to the project (catalog + CDM).
 * Catalog rows carry `metadata.cdmExportCatalogSnapshot` so apply binds to
 * existing entities instead of creating duplicates: by `grantResourceId` when that id is a
 * catalog row of this instance with the same slug, else by the catalog row with the same slug
 * (counted in `catalogRowsBoundBySlug`), else the import is refused naming the position.
 *
 * Order = 2: runs before {@link PermissionCdmEntity} (4), so permissions can
 * resolve `resourceKey` against `produced.resourceIds` populated here. Runs
 * before tags/roles/users so role-templates may reference custom permissions
 * that themselves reference these resources.
 *
 * Teardown deletes only CDM-marked resources belonging to this project plus
 * their pivot rows (`project_resources`, `resource_tags`). Grant's global
 * system catalog is never touched.
 *
 * Apply matches each custom resource's key against the project's CDM-marked resources first
 * (see {@link matchCdmRowsByKey}): a match is updated in place (or skipped, or refused, per
 * `mode.onConflict`), never created again.
 */
export class ResourceCdmEntity implements ICdmEntityHandler<ResourceCdmInput, ResourceCdmInput> {
  public readonly handlerKind = 'resource';
  public readonly inputKey = RESOURCE_INPUT_KEY;
  public readonly order = 2;

  constructor(
    private readonly importRepo: ProjectImportRepository,
    private readonly exportRepo: ProjectExportRepository,
    private readonly resources: IResourceService,
    private readonly projectResources: IProjectResourceService
  ) {}

  public validateInput(input: readonly ResourceCdmInput[]): void {
    const externalKeys = new Set<string>();
    for (const r of input) {
      const key = r.key?.trim() ?? '';
      if (key === '') {
        throw new ValidationError('resources[]: key is required for each resource');
      }
      if (externalKeys.has(key)) {
        throw new ValidationError(`Duplicate resources key: ${key}`);
      }
      externalKeys.add(key);
      if (typeof r.slug !== 'string' || r.slug.trim() === '') {
        throw new ValidationError(`resources[${key}]: slug is required`);
      }
      if (typeof r.name !== 'string' || r.name.trim() === '') {
        throw new ValidationError(`resources[${key}]: name is required`);
      }
      if (!Array.isArray(r.actions) || r.actions.length === 0) {
        throw new ValidationError(`resources[${key}]: actions must be a non-empty array`);
      }
    }
  }

  public collectPermissionRefs(
    _input: readonly ResourceCdmInput[]
  ): readonly CdmPermissionRefSpec[] {
    return [];
  }

  public async teardown(ctx: CdmTeardownContext): Promise<void> {
    const tx = ctx.tx as Transaction;
    const resourceIds = await this.importRepo.listCdmResourceIdsForProject(ctx.projectId, tx);
    if (resourceIds.length === 0) return;
    await this.importRepo.bulkSoftDeleteCdmResources(resourceIds, ctx.projectId, tx);
  }

  public async apply(ctx: CdmApplyContext, input: readonly ResourceCdmInput[]): Promise<void> {
    const tx = ctx.tx as Transaction;
    // One batched lookup for the custom resources (catalog snapshot rows bind to the catalog below).
    const matches = await matchCdmRowsByKey(this.importRepo, {
      kind: 'resource',
      projectId: ctx.projectId,
      keys: input
        .filter((row) => !isCdmCatalogSnapshotMetadata(row.metadata))
        .map((row) => row.key?.trim() ?? ''),
      result: ctx.result,
      tx,
    });
    for (const [index, row] of input.entries()) {
      const key = row.key?.trim() ?? '';
      if (isCdmCatalogSnapshotMetadata(row.metadata)) {
        const grantResourceId = readGrantResourceIdFromCdmExportMetadata(row.metadata);
        const slugNorm = (row.slug ?? '').trim().toLowerCase();
        // The Grant id binds when it is a catalog row of this instance with the document's slug.
        // The id of another instance names nothing here (or a different row), so the catalog row
        // with the same slug binds instead and is counted. Neither: refused, naming the position.
        let existing = grantResourceId
          ? await this.resources.getResourceById(grantResourceId, tx)
          : null;
        if (!existing && grantResourceId) {
          const revivedFromTombstone =
            await this.importRepo.reviveCdmResourceAndProjectLinkForProject(
              grantResourceId,
              ctx.projectId,
              tx
            );
          if (revivedFromTombstone) {
            existing = await this.resources.getResourceById(grantResourceId, tx);
          }
        }
        if (existing && existing.slug.trim().toLowerCase() !== slugNorm) {
          existing = null;
        }
        // A row an import of this project made (one revived above) binds too; any other
        // project's custom resource is not a catalog row.
        if (
          existing &&
          !isCdmCatalogRow(existing.metadata) &&
          !isProjectCdmImportKind(existing.metadata, ctx.projectId, 'resource')
        ) {
          existing = null;
        }
        if (!existing) {
          const bySlug = await this.importRepo.listCatalogResourcesBySlug(slugNorm, tx);
          if (bySlug.length > 1) {
            throw new ValidationError(
              `resources[${index}]: more than one catalog resource on this instance has this slug`
            );
          }
          if (bySlug.length === 0) {
            throw new ValidationError(
              `resources[${index}]: no catalog resource on this instance matches this row`
            );
          }
          existing = await this.resources.getResourceById(bySlug[0].id, tx);
          if (!existing) {
            throw new NotFoundError('Resource');
          }
          ctx.result.catalogRowsBoundBySlug += 1;
        }
        try {
          await this.projectResources.addProjectResource(
            { projectId: ctx.projectId, resourceId: existing.id },
            tx
          );
          ctx.result.projectResourcesLinked += 1;
        } catch (e) {
          if (!(e instanceof ConflictError)) throw e;
        }
        ctx.produced.resourceIds.set(key, existing.id);
        continue;
      }

      const match = matches.get(key);
      if (match) {
        ctx.produced.resourceIds.set(key, match.id);
        if (!resolveCdmConflict(ctx, match, `resources[${key}]`)) continue;
        const slug = row.slug ?? slugFromName(row.name);
        const matchedMetadata = buildMatchedCdmMetadata({
          existing: match.row.metadata,
          projectId: ctx.projectId,
          kind: 'resource',
          externalKey: key,
          importerMetadata: row.metadata,
        });
        const description = row.description ?? null;
        if (
          match.row.name === row.name &&
          match.row.slug === slug &&
          (match.row.description ?? null) === description &&
          isSameJson(match.row.actions, row.actions) &&
          isSameJson(match.row.metadata, matchedMetadata)
        ) {
          continue;
        }
        await this.resources.updateResource(
          {
            id: match.id,
            input: {
              scope: ctx.scope,
              name: row.name,
              slug,
              description,
              actions: row.actions,
              metadata: matchedMetadata,
            },
          },
          tx
        );
        ctx.result.resourcesUpdated += 1;
        continue;
      }

      const metadata = mergeCdmImporterMetadata(
        buildCdmImportMetadata(ctx.projectId, 'resource', key),
        row.metadata
      );
      const resource = await this.resources.createResource(
        {
          name: row.name,
          slug: row.slug ?? slugFromName(row.name),
          description: row.description ?? null,
          actions: row.actions,
          isActive: true,
          metadata,
        },
        tx
      );
      await this.projectResources.addProjectResource(
        { projectId: ctx.projectId, resourceId: resource.id },
        tx
      );
      ctx.produced.resourceIds.set(key, resource.id);
      ctx.result.resourcesCreated += 1;
      ctx.result.projectResourcesLinked += 1;
    }
  }

  /**
   * Project current `project_resources` membership back to `ResourceCdmInput[]`.
   *
   * Identity: `key = cdmExportKey({ kind: 'resource', ... })`: the key the import gave the
   * resource, or a generated one built from the Grant id alone. The Grant id is preserved
   * under `metadata.grantResourceId` for traceability.
   *
   * Emits every linked resource (catalog + CDM). Catalog-only rows include
   * {@link CDM_EXPORT_CATALOG_SNAPSHOT_KEY} so apply reuses existing rows.
   */
  public async export(ctx: CdmExportContext): Promise<readonly ResourceCdmInput[]> {
    const tx = ctx.tx as Transaction | undefined;
    const [rows, tagRows, tagDefs] = await Promise.all([
      this.exportRepo.getProjectLinkedResourcesForExport(ctx.projectId, tx),
      this.exportRepo.getProjectResourceTagsForExport(ctx.projectId, tx),
      this.exportRepo.getProjectTagDefinitions(ctx.projectId, tx),
    ]);
    const tagByResource = mapOwnerIdToExportedTagFields(
      tagRows.map((t) => ({ ownerId: t.resourceId, tagId: t.tagId, isPrimary: t.isPrimary })),
      cdmTagKeyById(ctx.projectId, tagDefs)
    );
    return rows.map((r) => {
      const externalKey = cdmExportKey({
        kind: 'resource',
        projectId: ctx.projectId,
        grantId: r.resourceId,
        metadata: r.metadata,
      });
      const cdmSource = extractCdmSourceMetadata(r.metadata);
      const catalogSnapshot = !isProjectCdmImportKind(r.metadata, ctx.projectId, 'resource');
      const metadata: Record<string, unknown> = {
        ...(cdmSource ?? {}),
        grantResourceId: r.resourceId,
        ...(catalogSnapshot ? { [CDM_EXPORT_CATALOG_SNAPSHOT_KEY]: true } : {}),
      };
      const tagFields = tagByResource.get(r.resourceId);
      return {
        key: externalKey,
        slug: r.slug,
        name: r.name,
        description: r.description,
        actions: r.actions,
        metadata,
        ...(tagFields && tagFields.tagKeys.length > 0
          ? { tags: tagFields.tagKeys, primaryTag: tagFields.primaryTagKey }
          : {}),
      };
    });
  }
}

function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '.');
}
