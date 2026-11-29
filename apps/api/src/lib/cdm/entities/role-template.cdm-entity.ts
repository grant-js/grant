import type {
  CdmApplyContext,
  CdmExportContext,
  CdmPermissionRefSpec,
  CdmTeardownContext,
  ICdmEntityHandler,
  IGroupTagService,
  IRoleGroupService,
  IRoleTagService,
} from '@grantjs/core';

import { ValidationError } from '@/lib/errors';
import { extractCdmSearchableFromMetadata } from '@/lib/search-document.lib';
import { Transaction } from '@/lib/transaction-manager.lib';
import type { ProjectExportRepository } from '@/repositories/project-export.repository';
import type {
  ProjectImportRepository,
  ResolvedCdmPermission,
} from '@/repositories/project-import.repository';

import { ensureCdmDocumentGroup } from '../cdm-document-group.lib';
import type { CdmEntityBuilder } from '../cdm-entity-builder';
import { cdmExportKey, cdmTagKeyById, stripCdmRolePrefix } from '../cdm-export-key.lib';
import { extractCdmSourceMetadata } from '../cdm-export-metadata.lib';
import type {
  CdmExportedGrantGroup,
  CdmPermissionRefInternal,
  CdmRoleTemplateInternal,
} from '../cdm-internal.types';
import { resolveCdmConflict, syncTagPivots } from '../cdm-key-match.lib';
import type { CdmMergeSupport } from '../cdm-merge-links.lib';
import { isSyntheticCdmRoleMetadata } from '../cdm-synthetic.lib';

const ROLE_TEMPLATE_INPUT_KEY = 'roleTemplates' as const;

/**
 * Handler for `roleTemplates`. Owns CDM-marked role/group entities (metadata
 * `cdmImport.kind === 'role'` and `'group'`).
 *
 * Behavioural parity invariant: this handler must produce the exact same
 * counts and metadata writes that the monolithic `ProjectImportService`
 * used to produce, because the integration suite asserts the result counters
 * field-by-field.
 */
export class RoleTemplateCdmEntity implements ICdmEntityHandler<
  CdmRoleTemplateInternal,
  CdmRoleTemplateInternal
> {
  public readonly handlerKind = 'roleTemplate';
  public readonly inputKey = ROLE_TEMPLATE_INPUT_KEY;
  public readonly order = 10;

  constructor(
    private readonly importRepo: ProjectImportRepository,
    private readonly exportRepo: ProjectExportRepository,
    private readonly builder: CdmEntityBuilder,
    private readonly roleTags: IRoleTagService,
    private readonly groupTags: IGroupTagService,
    private readonly roleGroups: IRoleGroupService,
    /** Matches roles and groups by key on apply; without it every role and group is created. */
    private readonly merge?: CdmMergeSupport
  ) {}

  /**
   * `permissionRefs` may be empty: a role with no permissions is a legitimate
   * "label role" (permissions can be attached later), so only identity and tag
   * references are validated here.
   */
  public validateInput(input: readonly CdmRoleTemplateInternal[]): void {
    const externalKeys = new Set<string>();
    for (const t of input) {
      if (externalKeys.has(t.externalKey)) {
        throw new ValidationError(`Duplicate role template externalKey: ${t.externalKey}`);
      }
      externalKeys.add(t.externalKey);
      assertUniqueStringArray(t.tagKeys, `roleTemplates[${t.externalKey}].tagKeys`);
      if (t.primaryRoleTagKey != null && t.primaryRoleTagKey !== '') {
        const tags = t.tagKeys ?? [];
        if (!tags.includes(t.primaryRoleTagKey)) {
          throw new ValidationError(
            `roleTemplates[${t.externalKey}]: primaryRoleTagKey must appear in tagKeys`
          );
        }
      }
    }
  }

  public collectPermissionRefs(
    input: readonly CdmRoleTemplateInternal[]
  ): readonly CdmPermissionRefSpec[] {
    const refs: CdmPermissionRefSpec[] = [];
    for (const t of input) {
      for (const r of [
        ...t.permissionRefs,
        ...(t.documentGroups ?? []).flatMap((g) => g.permissionRefs),
      ]) {
        if (r.permissionKey != null && r.permissionKey !== '') {
          refs.push({
            permissionKey: r.permissionKey,
            permissionId: r.permissionId ?? null,
            resourceSlug: r.resourceSlug ?? null,
            action: r.action ?? null,
            condition: (r.condition as Record<string, unknown> | null | undefined) ?? null,
          });
          continue;
        }
        refs.push({
          resourceSlug: r.resourceSlug ?? null,
          action: r.action ?? null,
          permissionId: r.permissionId ?? null,
          condition: (r.condition as Record<string, unknown> | null | undefined) ?? null,
        });
      }
    }
    return refs;
  }

  /**
   * Tear down all CDM-marked roles and groups for the project. Note: the
   * sweep also removes groups belonging to direct-user-role bundles owned by
   * the user-assignment handler, because direct-role groups share the
   * `metadata.cdmImport.kind = 'group'` marker. This is the legacy contract
   * the monolithic `teardownCdmEntities` followed; the user-assignment
   * handler's teardown is therefore a no-op (see its source for rationale).
   */
  public async teardown(ctx: CdmTeardownContext): Promise<void> {
    const tx = ctx.tx as Transaction;
    const roleIds = await this.importRepo.listCdmRoleIdsForProject(ctx.projectId, tx);
    const groupIds = await this.importRepo.listCdmGroupIdsForProject(ctx.projectId, tx);
    for (const roleId of roleIds) {
      await this.builder.deleteCdmRole(roleId, ctx.projectId, ctx.scope, tx);
    }
    for (const groupId of groupIds) {
      await this.builder.deleteCdmGroup(groupId, ctx.projectId, ctx.scope, tx);
    }
  }

  public async apply(
    ctx: CdmApplyContext,
    input: readonly CdmRoleTemplateInternal[]
  ): Promise<void> {
    const tx = ctx.tx as Transaction;
    // One batched lookup. A key that names a role of the project (its own import marker, or a
    // role made outside CDM that an export names by its generated key) is that role, not a new one.
    const matches = this.merge
      ? await this.merge.matchRows(
          'role',
          ctx,
          input.map((t) => t.externalKey)
        )
      : new Map();
    for (const tmpl of input) {
      const match = matches.get(tmpl.externalKey);
      if (match) {
        ctx.produced.roleIdsByKey.set(tmpl.externalKey, match.id);
        if (!resolveCdmConflict(ctx, match, `roleTemplates[${tmpl.externalKey}]`)) continue;
      }
      const perms = tmpl.permissionRefs.map((r) => this.lookupRef(ctx, r));
      // The role's groups first, each created once under its document group key (a group two
      // roles name is shared). What a group carries itself stays on the group; the role keeps
      // only the permissions no group of its own supplies, as direct role permissions.
      const groupIds: string[] = [];
      const groupPermissionIds = new Set<string>();
      for (const dg of tmpl.documentGroups ?? []) {
        const { groupId } = await ensureCdmDocumentGroup(
          { builder: this.builder, groupTags: this.groupTags, merge: this.merge },
          ctx,
          {
            groupKey: dg.groupKey,
            permissionRefs: dg.permissionRefs,
            position: `roleTemplates[${tmpl.externalKey}]`,
          },
          tx
        );
        groupIds.push(groupId);
        for (const ref of dg.permissionRefs) {
          groupPermissionIds.add(this.lookupRef(ctx, ref).id);
        }
      }
      const directPerms = perms.filter((p) => !groupPermissionIds.has(p.id));

      let roleId: string;
      if (match && this.merge) {
        roleId = match.id;
        await this.merge.updateRole(ctx, match, {
          key: tmpl.externalKey,
          name: this.builder.truncateName(tmpl.name.trim()),
          description: tmpl.description ?? null,
          importerMetadata: tmpl.metadata,
          searchable: tmpl.searchable,
        });
        // Additive: the links the document lists and the role lacks. Nothing is removed.
        await this.merge.linkRolePermissions(ctx, roleId, directPerms);
        for (const groupId of groupIds) {
          if (await this.merge.ensureRoleGroup(ctx, roleId, groupId)) {
            ctx.result.roleGroupsLinked += 1;
          }
        }
      } else {
        const { roleId: createdRoleId, counts } =
          await this.builder.createRoleWithDirectPermissions(
            ctx.projectId,
            ctx.scope,
            tmpl.externalKey,
            tmpl.name,
            tmpl.description ?? null,
            'role',
            directPerms,
            tmpl.metadata,
            tx,
            tmpl.searchable
          );
        roleId = createdRoleId;
        for (const groupId of groupIds) {
          await this.roleGroups.addRoleGroup({ roleId, groupId }, tx);
          ctx.result.roleGroupsLinked += 1;
        }
        ctx.produced.roleIdsByKey.set(tmpl.externalKey, roleId);
        ctx.result.rolesCreated += 1;
        ctx.result.groupPermissionsLinked += counts.groupPermissions;
        ctx.result.projectRolesLinked += counts.projectRoles;
        ctx.result.projectGroupsLinked += counts.projectGroups;
        ctx.result.projectPermissionsLinked += counts.projectPermissions;
        ctx.result.projectResourcesLinked += counts.projectResources;
      }

      const desiredTags = (tmpl.tagKeys ?? []).map((tagKey) => {
        const tagId = ctx.produced.tagIds.get(tagKey);
        if (!tagId) {
          throw new ValidationError(
            `roleTemplates[${tmpl.externalKey}]: unknown tagKey '${tagKey}'; must appear in the tags section`
          );
        }
        return { tagId, isPrimary: tagKey === (tmpl.primaryRoleTagKey ?? '') };
      });
      if (match && this.merge) {
        if (desiredTags.length > 0) {
          ctx.result.roleTagsLinked += await syncTagPivots(
            {
              add: async (ownerId, tagId, isPrimary) => {
                await this.roleTags.addRoleTag({ roleId: ownerId, tagId, isPrimary }, tx);
              },
              setPrimary: async (ownerId, tagId, isPrimary) => {
                await this.roleTags.updateRoleTag({ roleId: ownerId, tagId, isPrimary }, tx);
              },
            },
            roleId,
            desiredTags,
            await this.roleTags.getRoleTags({ roleId }, tx)
          );
        }
        continue;
      }
      for (const { tagId, isPrimary } of desiredTags) {
        await this.roleTags.addRoleTag({ roleId, tagId, isPrimary }, tx);
        ctx.result.roleTagsLinked += 1;
      }
    }
  }

  /**
   * Project current roles + their effective permissions back to the CDM
   * `RoleTemplateCdmInput` shape.
   *
   * Identity: every key comes from `cdmExportKey`, the one rule the tag, resource, permission and
   * user-assignment exports use too: an imported row keeps the key the importer gave it, any
   * other row a generated key built from the Grant id alone. Round-tripped exports never leak
   * Grant UUIDs as identity. The Grant ids are preserved under `metadata.grantRoleId` and, on
   * each exported group, `metadata.grantGroupId`.
   *
   * Groups: every live `role_groups` link of a role, to a live group of the project, is
   * exported (`linkedGrantGroups`), sorted by the group's key so the order does not depend on
   * the database.
   *
   * Permission refs prefer the opaque `permissionKey` form when the underlying
   * permission appears in the exported `permissions[]` slice (CDM-owned or
   * catalog snapshot). Otherwise we fall back to `resourceSlug + action + condition`.
   *
   * Tag references (`tagKeys`) use the tag handler's keys. Tags not in `project_tags` are
   * omitted because the cross-reference could not resolve on re-import.
   */
  public async export(ctx: CdmExportContext): Promise<readonly CdmRoleTemplateInternal[]> {
    const tx = ctx.tx as Transaction | undefined;
    const rows = await this.exportRepo.getProjectRolesWithPermissions(ctx.projectId, tx);
    if (rows.length === 0) return [];

    const exportableRows = rows.filter((r) => !isSyntheticCdmRoleMetadata(r.metadata));
    if (exportableRows.length === 0) return [];

    const roleIds = exportableRows.map((r) => r.roleId);
    const [roleTagAssoc, groupIdsByRoleId, projectTagDefs, cdmPermissions] = await Promise.all([
      this.exportRepo.getRoleTagsByRoleIds(roleIds, tx),
      this.exportRepo.getLiveGroupIdsByRoleIds(roleIds, ctx.projectId, tx),
      this.exportRepo.getProjectTagDefinitions(ctx.projectId, tx),
      this.exportRepo.getProjectLinkedPermissionsForExport(ctx.projectId, tx),
    ]);
    const groupIds = Array.from(new Set([...groupIdsByRoleId.values()].flat()));
    const [groupTagAssoc, groupRows, groupPermRows] = await Promise.all([
      this.exportRepo.getGroupTagsByGroupIds(groupIds, tx),
      this.exportRepo.getGroupsByIds(groupIds, tx),
      this.exportRepo.getGroupPermissionIdsByGroupIds(groupIds, tx),
    ]);

    const tagKeyByTagId = cdmTagKeyById(ctx.projectId, projectTagDefs);

    const permissionKeyById = new Map<string, string>();
    for (const p of cdmPermissions) {
      permissionKeyById.set(
        p.permissionId,
        cdmExportKey({
          kind: 'permission',
          projectId: ctx.projectId,
          grantId: p.permissionId,
          metadata: p.metadata,
        })
      );
    }

    const permissionKeysByGroupId = new Map<string, Set<string>>();
    for (const row of groupPermRows) {
      const pk = permissionKeyById.get(row.permissionId);
      if (!pk) continue;
      let acc = permissionKeysByGroupId.get(row.groupId);
      if (!acc) {
        acc = new Set<string>();
        permissionKeysByGroupId.set(row.groupId, acc);
      }
      acc.add(pk);
    }

    const tagKeysByRoleId = new Map<string, string[]>();
    const primaryRoleTagKeyByRoleId = new Map<string, string>();
    for (const a of roleTagAssoc) {
      const key = tagKeyByTagId.get(a.tagId);
      if (!key) continue;
      const arr = tagKeysByRoleId.get(a.ownerId) ?? [];
      arr.push(key);
      tagKeysByRoleId.set(a.ownerId, arr);
      if (a.isPrimary) {
        primaryRoleTagKeyByRoleId.set(a.ownerId, key);
      }
    }
    const tagKeysByGroupId = new Map<string, string[]>();
    const primaryGroupTagKeyByGroupId = new Map<string, string>();
    for (const a of groupTagAssoc) {
      const key = tagKeyByTagId.get(a.tagId);
      if (!key) continue;
      const arr = tagKeysByGroupId.get(a.ownerId) ?? [];
      arr.push(key);
      tagKeysByGroupId.set(a.ownerId, arr);
      if (a.isPrimary) {
        primaryGroupTagKeyByGroupId.set(a.ownerId, key);
      }
    }

    const exportedGroupById = new Map<string, CdmExportedGrantGroup>();
    for (const g of groupRows) {
      const groupTagKeys = (tagKeysByGroupId.get(g.groupId) ?? []).slice().sort();
      const pgk = primaryGroupTagKeyByGroupId.get(g.groupId);
      exportedGroupById.set(g.groupId, {
        grantGroupId: g.groupId,
        groupKey: cdmExportKey({
          kind: 'group',
          projectId: ctx.projectId,
          grantId: g.groupId,
          metadata: g.metadata,
        }),
        groupName: g.name,
        groupDescription: g.description,
        permissionKeys: [...(permissionKeysByGroupId.get(g.groupId) ?? [])].sort(),
        tagKeys: groupTagKeys,
        primaryGroupTagKey: pgk != null && groupTagKeys.includes(pgk) ? pgk : null,
        searchable: extractCdmSearchableFromMetadata(g.metadata),
        metadata: extractCdmSourceMetadata(g.metadata),
      });
    }

    return exportableRows.map((r) => {
      const linkedGrantGroups = (groupIdsByRoleId.get(r.roleId) ?? [])
        .map((groupId) => exportedGroupById.get(groupId))
        .filter((g): g is CdmExportedGrantGroup => g != null)
        .sort((a, b) => a.groupKey.localeCompare(b.groupKey));
      const tagKeys = (tagKeysByRoleId.get(r.roleId) ?? []).slice().sort();
      const prk = primaryRoleTagKeyByRoleId.get(r.roleId);
      const primaryRoleTagKey = prk != null && tagKeys.includes(prk) ? prk : undefined;
      const cdmSource = extractCdmSourceMetadata(r.metadata);
      const metadata = {
        ...(cdmSource ?? {}),
        grantRoleId: r.roleId,
        ...(linkedGrantGroups.length === 1
          ? { grantGroupId: linkedGrantGroups[0]!.grantGroupId }
          : {}),
      };
      return {
        externalKey: cdmExportKey({
          kind: 'role',
          projectId: ctx.projectId,
          grantId: r.roleId,
          metadata: r.metadata,
        }),
        name: stripCdmRolePrefix(r.name),
        description: r.description,
        permissionRefs: r.permissions.map((p) => {
          const permissionKey = permissionKeyById.get(p.permissionId);
          if (permissionKey) {
            return {
              permissionKey,
              resourceSlug: null,
              action: null,
              condition: null,
            };
          }
          return {
            resourceSlug: p.resourceSlug,
            action: p.action,
            condition: p.condition,
          };
        }),
        metadata,
        searchable: extractCdmSearchableFromMetadata(r.metadata),
        tagKeys: tagKeys.length > 0 ? tagKeys : undefined,
        primaryRoleTagKey,
        linkedGrantGroups: linkedGrantGroups.length > 0 ? linkedGrantGroups : undefined,
      };
    });
  }

  private lookupRef(ctx: CdmApplyContext, ref: CdmPermissionRefInternal): ResolvedCdmPermission {
    return ctx.lookupResolvedRef({
      permissionKey: ref.permissionKey ?? null,
      resourceSlug: ref.resourceSlug ?? null,
      action: ref.action ?? null,
      permissionId: ref.permissionId ?? null,
      condition: (ref.condition as Record<string, unknown> | null | undefined) ?? null,
    }) as ResolvedCdmPermission;
  }
}

/**
 * Throws when `values` contains duplicates. Used to surface duplicate `tagKeys`
 * during input validation.
 */
function assertUniqueStringArray(
  values: readonly string[] | null | undefined,
  label: string
): void {
  if (values == null) return;
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) {
      throw new ValidationError(`${label}: duplicate value '${v}'`);
    }
    seen.add(v);
  }
}
