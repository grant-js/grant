import type {
  CdmApplyContext,
  IGroupPermissionService,
  IGroupService,
  IProjectPermissionService,
  IProjectResourceService,
  IProjectRolePermissionService,
  IRoleGroupService,
  IRolePermissionService,
  IRoleService,
} from '@grantjs/core';

import type { Transaction } from '@/lib/transaction-manager.lib';
import type {
  CdmMatchKind,
  ProjectImportRepository,
  ResolvedCdmPermission,
} from '@/repositories/project-import.repository';

import {
  buildMatchedCdmMetadata,
  type CdmMatch,
  isSameJson,
  matchCdmRowsByKey,
} from './cdm-key-match.lib';

/** The fields of a role or group a document says, as an update writes them. */
export interface CdmMatchedRowFields {
  /** The document key the row matched. */
  key: string;
  name: string;
  description: string | null;
  /** The document's `metadata`, to become the row's `cdmSource` together with `searchable`. */
  importerMetadata: unknown;
  searchable?: Record<string, unknown> | null;
}

export interface CdmMergeSupportDeps {
  importRepo: ProjectImportRepository;
  roles: IRoleService;
  groups: IGroupService;
  roleGroups: IRoleGroupService;
  rolePermissions: IRolePermissionService;
  groupPermissions: IGroupPermissionService;
  projectRolePermissions: IProjectRolePermissionService;
  projectPermissions: IProjectPermissionService;
  projectResources: IProjectResourceService;
}

/**
 * What a merge does to a role or group its key matched, the part `CdmEntityBuilder` has no
 * primitive for (it only creates). Every write goes through the same services the builder and the
 * UI use: `RoleService.updateRole`, `GroupService.updateGroup`, the link services.
 *
 * The rule for links is **additive**: a merge adds the links the document lists and the row lacks,
 * and never removes one. A replace is what makes a project match the document.
 */
export class CdmMergeSupport {
  /** Per import: the project's permission and resource links, loaded once, kept current. */
  private readonly projectLinks = new WeakMap<
    object,
    { permissionIds: Set<string>; resourceIds: Set<string> }
  >();

  constructor(private readonly deps: CdmMergeSupportDeps) {}

  /** One batched lookup of the document's keys among the project's rows of `kind`. */
  public matchRows(
    kind: CdmMatchKind,
    ctx: CdmApplyContext,
    keys: readonly string[]
  ): Promise<Map<string, CdmMatch>> {
    return matchCdmRowsByKey(this.deps.importRepo, {
      kind,
      projectId: ctx.projectId,
      keys,
      result: ctx.result,
      tx: ctx.tx as Transaction,
    });
  }

  /** Rewrites a matched role when its name, description or metadata differ. Returns whether it did. */
  public async updateRole(
    ctx: CdmApplyContext,
    match: CdmMatch,
    fields: CdmMatchedRowFields
  ): Promise<boolean> {
    const metadata = buildMatchedCdmMetadata({
      existing: match.row.metadata,
      projectId: ctx.projectId,
      kind: 'role',
      externalKey: fields.key,
      importerMetadata: fields.importerMetadata,
      searchable: fields.searchable,
    });
    if (
      match.row.name === fields.name &&
      (match.row.description ?? null) === fields.description &&
      isSameJson(match.row.metadata, metadata)
    ) {
      return false;
    }
    await this.deps.roles.updateRole(
      match.id,
      { scope: ctx.scope, name: fields.name, description: fields.description, metadata },
      ctx.tx as Transaction
    );
    ctx.result.rolesUpdated += 1;
    return true;
  }

  /** Rewrites a matched group when its name, description or metadata differ. Returns whether it did. */
  public async updateGroup(
    ctx: CdmApplyContext,
    match: CdmMatch,
    fields: CdmMatchedRowFields
  ): Promise<boolean> {
    const metadata = buildMatchedCdmMetadata({
      existing: match.row.metadata,
      projectId: ctx.projectId,
      kind: 'group',
      externalKey: fields.key,
      importerMetadata: fields.importerMetadata,
      searchable: fields.searchable,
    });
    if (
      match.row.name === fields.name &&
      (match.row.description ?? null) === fields.description &&
      isSameJson(match.row.metadata, metadata)
    ) {
      return false;
    }
    await this.deps.groups.updateGroup(
      match.id,
      { scope: ctx.scope, name: fields.name, description: fields.description, metadata },
      ctx.tx as Transaction
    );
    ctx.result.groupsUpdated += 1;
    return true;
  }

  /** Links the permissions a group lacks. Returns the number linked. */
  public async linkGroupPermissions(
    ctx: CdmApplyContext,
    groupId: string,
    perms: readonly ResolvedCdmPermission[]
  ): Promise<number> {
    const tx = ctx.tx as Transaction;
    const has = new Set(
      (await this.deps.groupPermissions.getGroupPermissions({ groupId }, tx)).map(
        (gp) => gp.permissionId
      )
    );
    const missing = [...new Set(perms.map((p) => p.id))].filter((id) => !has.has(id));
    if (missing.length > 0) {
      await this.deps.groupPermissions.addGroupPermissionsForCdmImport(
        { links: missing.map((permissionId) => ({ groupId, permissionId })) },
        tx
      );
    }
    await this.ensureProjectLinks(ctx, perms);
    return missing.length;
  }

  /** Gives a role the direct permissions it lacks. Returns the number of role permissions linked. */
  public async linkRolePermissions(
    ctx: CdmApplyContext,
    roleId: string,
    perms: readonly ResolvedCdmPermission[]
  ): Promise<{ rolePermissions: number; projectRolePermissions: number }> {
    const tx = ctx.tx as Transaction;
    const wanted = [...new Set(perms.map((p) => p.id))];
    let rolePermissions = 0;
    let projectRolePermissions = 0;
    if (wanted.length > 0) {
      const has = new Set(
        (await this.deps.rolePermissions.getRolePermissions({ roleId }, tx)).map(
          (rp) => rp.permissionId
        )
      );
      const hasProject = new Set(
        (
          await this.deps.projectRolePermissions.getProjectRolePermissions(
            { projectId: ctx.projectId, roleId },
            tx
          )
        ).map((prp) => prp.permissionId)
      );
      for (const permissionId of wanted) {
        if (!has.has(permissionId)) {
          await this.deps.rolePermissions.assignRolePermission(
            { roleId, permissionId, scope: ctx.scope },
            tx
          );
          rolePermissions += 1;
        }
        if (!hasProject.has(permissionId)) {
          await this.deps.projectRolePermissions.addProjectRolePermission(
            { projectId: ctx.projectId, roleId, permissionId },
            tx
          );
          projectRolePermissions += 1;
        }
      }
    }
    await this.ensureProjectLinks(ctx, perms);
    return { rolePermissions, projectRolePermissions };
  }

  /** Links a role to a group when it is not yet. Returns whether it added the link. */
  public async ensureRoleGroup(
    ctx: CdmApplyContext,
    roleId: string,
    groupId: string
  ): Promise<boolean> {
    const tx = ctx.tx as Transaction;
    const linked = await this.deps.roleGroups.getRoleGroups({ roleId }, tx);
    if (linked.some((rg) => rg.groupId === groupId)) return false;
    await this.deps.roleGroups.addRoleGroup({ roleId, groupId }, tx);
    return true;
  }

  /** The project's own permission and resource links for what a matched row now carries. */
  private async ensureProjectLinks(
    ctx: CdmApplyContext,
    perms: readonly ResolvedCdmPermission[]
  ): Promise<void> {
    const tx = ctx.tx as Transaction;
    let state = this.projectLinks.get(ctx);
    if (!state) {
      state = {
        permissionIds: new Set(
          (
            await this.deps.projectPermissions.getProjectPermissions(
              { projectId: ctx.projectId },
              tx
            )
          ).map((row) => row.permissionId)
        ),
        resourceIds: new Set(
          (
            await this.deps.projectResources.getProjectResources({ projectId: ctx.projectId }, tx)
          ).map((row) => row.resourceId)
        ),
      };
      this.projectLinks.set(ctx, state);
    }
    const missingPermissionIds = [
      ...new Set(perms.map((p) => p.id).filter((id) => !state.permissionIds.has(id))),
    ];
    const missingResourceIds = [
      ...new Set(
        perms
          .map((p) => p.resourceId)
          .filter((id): id is string => id != null && !state.resourceIds.has(id))
      ),
    ];
    if (missingPermissionIds.length > 0) {
      const added = await this.deps.projectPermissions.addProjectPermissionsForCdmImport(
        { projectId: ctx.projectId, permissionIds: missingPermissionIds },
        tx
      );
      for (const id of missingPermissionIds) state.permissionIds.add(id);
      ctx.result.projectPermissionsLinked += added.length;
    }
    if (missingResourceIds.length > 0) {
      const added = await this.deps.projectResources.addProjectResourcesForCdmImport(
        { projectId: ctx.projectId, resourceIds: missingResourceIds },
        tx
      );
      for (const id of missingResourceIds) state.resourceIds.add(id);
      ctx.result.projectResourcesLinked += added.length;
    }
  }
}
