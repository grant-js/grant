import type {
  IAccountProjectRepository,
  IAuditLogger,
  ICredentialService,
  IEventPublisher,
  IFileStorageService,
  IOrganizationProjectRepository,
  IProjectRepository,
  IProjectUserRepository,
  IProjectUserService,
  IUserAuthenticationMethodRepository,
  IUserRepository,
} from '@grantjs/core';
import {
  AddProjectUserInput,
  type EventExternalKey,
  type ProjectUser,
  RemoveProjectUserInput,
  type Scope,
} from '@grantjs/schema';

import { mergeCdmImporterMetadata } from '@/constants/cdm-import.constants';
import {
  mergeProjectUserMetadataApplyUpdate,
  toMetadataRecord,
} from '@/lib/effective-project-user-metadata.lib';
import { ConflictError, NotFoundError } from '@/lib/errors';
import { buildDelta, resolveExternalKeys } from '@/lib/events';
import { hydratePictureUrls, picturePathWhenSettingUrl } from '@/lib/picture-url.lib';
import { resolveProjectScope } from '@/lib/project-scope-resolver.lib';
import {
  repairProjectUserSearchDocument,
  syncProjectUserSearchDocument,
  syncUserProjectSearchDocuments,
} from '@/lib/sync-project-user-search-document.lib';
import { Transaction } from '@/lib/transaction-manager.lib';
import { DeleteParams } from '@/types';

import { createDynamicSingleSchema, validateInput, validateOutput } from './common';
import {
  addProjectUserParamsSchema,
  getProjectUsersParamsSchema,
  mergeProjectUserCdmMetadataParamsSchema,
  projectUserSchema,
  publishProjectUserEmailChangedParamsSchema,
  removeProjectUserParamsSchema,
  updateProjectUserMetadataParamsSchema,
  updateProjectUserProfileParamsSchema,
} from './project-users.schemas';

export class ProjectUserService implements IProjectUserService {
  constructor(
    private readonly projectRepository: IProjectRepository,
    private readonly userRepository: IUserRepository,
    private readonly projectUserRepository: IProjectUserRepository,
    private readonly organizationProjectRepository: IOrganizationProjectRepository,
    private readonly accountProjectRepository: IAccountProjectRepository,
    private readonly audit: IAuditLogger,
    private readonly events: IEventPublisher,
    private readonly fileStorage: IFileStorageService,
    private readonly credentials: ICredentialService,
    private readonly userAuthenticationMethods?: IUserAuthenticationMethodRepository
  ) {}

  private resolveProjectScope(
    projectId: string,
    transaction?: Transaction
  ): Promise<Scope | undefined> {
    return resolveProjectScope(
      {
        organizationProjects: this.organizationProjectRepository,
        accountProjects: this.accountProjectRepository,
      },
      projectId,
      transaction
    );
  }

  private async projectExists(projectId: string, transaction?: Transaction): Promise<void> {
    if (!(await this.projectRepository.existsById(projectId, transaction))) {
      throw new NotFoundError('Project');
    }
  }

  private async userExists(userId: string, transaction?: Transaction): Promise<void> {
    const users = await this.userRepository.getUsers({ ids: [userId], limit: 1 }, transaction);

    if (users.users.length === 0) {
      throw new NotFoundError('User');
    }
  }

  private async projectHasUser(
    projectId: string,
    userId: string,
    transaction?: Transaction
  ): Promise<boolean> {
    await this.projectExists(projectId, transaction);
    await this.userExists(userId, transaction);
    const existingProjectUsers = await this.projectUserRepository.getProjectUsers(
      {
        projectId,
      },
      transaction
    );

    return existingProjectUsers.some((pu) => pu.userId === userId);
  }

  public async getProjectUsers(
    params: { projectId?: string; userId?: string; userIds?: string[] },
    transaction?: Transaction
  ): Promise<ProjectUser[]> {
    const context = 'ProjectUserService.getProjectUsers';
    const validatedParams = validateInput(getProjectUsersParamsSchema, params, context);

    if (validatedParams.projectId) {
      await this.projectExists(validatedParams.projectId, transaction);
    }

    const result = await this.projectUserRepository.getProjectUsers(validatedParams, transaction);
    await hydratePictureUrls(this.fileStorage, result);
    return validateOutput(createDynamicSingleSchema(projectUserSchema).array(), result, context);
  }

  public async addProjectUser(
    params: AddProjectUserInput,
    transaction?: Transaction
  ): Promise<ProjectUser> {
    const context = 'ProjectUserService.addProjectUser';
    const validatedParams = validateInput(addProjectUserParamsSchema, params, context);
    const { projectId, userId, metadata: metadataInput } = validatedParams;

    const hasUser = await this.projectHasUser(projectId, userId, transaction);

    if (hasUser) {
      throw new ConflictError('Project already has this user', 'ProjectUser', 'userId');
    }

    const metadata =
      metadataInput !== undefined
        ? mergeCdmImporterMetadata({}, metadataInput as Record<string, unknown>)
        : {};

    const projectUser = await this.projectUserRepository.addProjectUser(
      {
        projectId,
        userId,
        metadata,
      },
      transaction
    );

    await this.syncProjectUserSearchDocument({ projectId, userId }, transaction);

    const newValues = {
      id: projectUser.id,
      projectId: projectUser.projectId,
      userId: projectUser.userId,
      metadata: projectUser.metadata,
      createdAt: projectUser.createdAt,
      updatedAt: projectUser.updatedAt,
    };

    const auditMetadata = {
      context,
    };

    await this.audit.logCreate(projectUser.id, newValues, auditMetadata, transaction);

    const scope = await this.resolveProjectScope(projectUser.projectId, transaction);
    await this.events.publish(
      {
        type: 'project.user_added',
        ...(scope ? { scope } : {}),
        subjectUserId: projectUser.userId,
        aggregate: { kind: 'projectUser', id: projectUser.id },
        data: { after: newValues },
      },
      transaction
    );

    return validateOutput(createDynamicSingleSchema(projectUserSchema), projectUser, context);
  }

  public async publishProjectUserEmailChanged(
    params: { projectId: string; userId: string; operation: 'added' | 'changed' },
    transaction?: Transaction
  ): Promise<void> {
    const context = 'ProjectUserService.publishProjectUserEmailChanged';
    const { projectId, userId, operation } = validateInput(
      publishProjectUserEmailChangedParamsSchema,
      params,
      context
    );

    const isMember = await this.projectHasUser(projectId, userId, transaction);
    if (!isMember) {
      throw new NotFoundError('User');
    }

    const members = await this.projectUserRepository.getProjectUsers(
      { projectId, userId },
      transaction
    );
    const projectUser = members[0];
    if (!projectUser) {
      throw new NotFoundError('User');
    }

    const scope = await this.resolveProjectScope(projectId, transaction);
    await this.events.publish(
      {
        type: 'project.user_email_changed',
        ...(scope ? { scope } : {}),
        subjectUserId: userId,
        aggregate: { kind: 'projectUser', id: projectUser.id },
        data: { after: { projectId, userId, operation } },
      },
      transaction
    );
  }

  public async syncProjectUserSearchDocument(
    params: {
      projectId: string;
      userId: string;
      searchable?: Record<string, unknown> | null;
    },
    transaction?: Transaction
  ): Promise<void> {
    await syncProjectUserSearchDocument(
      this.projectUserRepository,
      this.userRepository,
      params,
      transaction,
      this.userAuthenticationMethods
    );
  }

  /**
   * Rebuilds the search text of every membership of the user that `transaction` can see.
   * Under the restricted role a project-scoped transaction sees only that project's row;
   * without a project scope (self-service) it sees them all.
   */
  public async syncUserProjectSearchDocuments(
    params: { userId: string },
    transaction?: Transaction
  ): Promise<void> {
    await syncUserProjectSearchDocuments(
      this.projectUserRepository,
      this.userRepository,
      params,
      transaction,
      this.userAuthenticationMethods
    );
  }

  public async listProjectUserKeys(
    params: { afterId?: string; limit: number; projectId?: string; userId?: string },
    transaction?: Transaction
  ): Promise<Array<{ id: string; projectId: string; userId: string }>> {
    return this.projectUserRepository.listProjectUserKeys(params, transaction);
  }

  public async repairProjectUserSearchDocument(
    params: { projectId: string; userId: string; dryRun: boolean },
    transaction?: Transaction
  ): Promise<'changed' | 'unchanged' | 'missing' | 'conflict'> {
    return repairProjectUserSearchDocument(
      this.projectUserRepository,
      this.userRepository,
      params,
      transaction,
      this.userAuthenticationMethods
    );
  }

  public async filterUserIdsBySearchDocument(
    params: {
      projectId: string;
      userIds: readonly string[];
      search: string;
    },
    transaction?: Transaction
  ): Promise<string[]> {
    return this.projectUserRepository.filterUserIdsBySearchDocument(params, transaction);
  }

  public async filterMemberUserIds(
    params: { projectId: string; userIds: readonly string[] },
    transaction?: Transaction
  ): Promise<string[]> {
    return this.projectUserRepository.filterMemberUserIds(params, transaction);
  }

  public async mergeProjectUserCdmMetadata(
    params: {
      projectId: string;
      userId: string;
      importerMetadata: Record<string, unknown> | null | undefined;
      userExternalKey?: string | null;
    },
    transaction?: Transaction
  ): Promise<ProjectUser> {
    const context = 'ProjectUserService.mergeProjectUserCdmMetadata';
    const validatedParams = validateInput(mergeProjectUserCdmMetadataParamsSchema, params, context);

    await this.projectExists(validatedParams.projectId, transaction);
    await this.userExists(validatedParams.userId, transaction);

    const projectUser = await this.projectUserRepository.mergeProjectUserCdmMetadata(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
        importerMetadata: validatedParams.importerMetadata ?? null,
        userExternalKey: validatedParams.userExternalKey ?? null,
      },
      transaction
    );

    await this.syncProjectUserSearchDocument(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
      },
      transaction
    );

    return validateOutput(createDynamicSingleSchema(projectUserSchema), projectUser, context);
  }

  public async updateProjectUserMetadata(
    params: {
      projectId: string;
      userId: string;
      metadata: Record<string, unknown>;
    },
    transaction?: Transaction
  ): Promise<ProjectUser> {
    const context = 'ProjectUserService.updateProjectUserMetadata';
    const validatedParams = validateInput(updateProjectUserMetadataParamsSchema, params, context);

    await this.projectExists(validatedParams.projectId, transaction);
    await this.userExists(validatedParams.userId, transaction);

    const existingRows = await this.projectUserRepository.getProjectUsers(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
      },
      transaction
    );
    if (existingRows.length === 0) {
      throw new NotFoundError('ProjectUser');
    }

    const previous = existingRows[0];
    const currentMd = toMetadataRecord(previous.metadata);
    const mergedMd = mergeProjectUserMetadataApplyUpdate(currentMd, validatedParams.metadata);

    const projectUser = await this.projectUserRepository.updateProjectUserMetadata(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
        metadata: mergedMd,
      },
      transaction
    );

    const oldValues = {
      id: previous.id,
      projectId: previous.projectId,
      userId: previous.userId,
      metadata: previous.metadata,
      createdAt: previous.createdAt,
      updatedAt: previous.updatedAt,
    };

    const newValues = {
      id: projectUser.id,
      projectId: projectUser.projectId,
      userId: projectUser.userId,
      metadata: projectUser.metadata,
      createdAt: projectUser.createdAt,
      updatedAt: projectUser.updatedAt,
    };

    await this.audit.logUpdate(projectUser.id, oldValues, newValues, { context }, transaction);

    const scope = await this.resolveProjectScope(projectUser.projectId, transaction);
    await this.events.publish(
      {
        type: 'project.user_updated',
        ...(scope ? { scope } : {}),
        subjectUserId: projectUser.userId,
        aggregate: { kind: 'projectUser', id: projectUser.id },
        data: { before: oldValues, after: newValues, delta: buildDelta(oldValues, newValues) },
      },
      transaction
    );

    await this.syncProjectUserSearchDocument(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
      },
      transaction
    );

    return validateOutput(createDynamicSingleSchema(projectUserSchema), projectUser, context);
  }

  public async updateProjectUserProfile(
    params: {
      projectId: string;
      userId: string;
      displayName?: string | null;
      pictureUrl?: string | null;
      picturePath?: string | null;
    },
    transaction?: Transaction
  ): Promise<ProjectUser> {
    const context = 'ProjectUserService.updateProjectUserProfile';
    const validatedParams = validateInput(
      updateProjectUserProfileParamsSchema,
      picturePathWhenSettingUrl(params),
      context
    );

    await this.projectExists(validatedParams.projectId, transaction);
    await this.userExists(validatedParams.userId, transaction);

    const existingRows = await this.projectUserRepository.getProjectUsers(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
      },
      transaction
    );
    if (existingRows.length === 0) {
      throw new NotFoundError('ProjectUser');
    }

    const previous = existingRows[0];
    const projectUser = await this.projectUserRepository.updateProjectUserProfile(
      validatedParams,
      transaction
    );

    const oldValues = {
      id: previous.id,
      projectId: previous.projectId,
      userId: previous.userId,
      metadata: previous.metadata,
      displayName: previous.displayName,
      pictureUrl: previous.pictureUrl,
      createdAt: previous.createdAt,
      updatedAt: previous.updatedAt,
    };

    const newValues = {
      id: projectUser.id,
      projectId: projectUser.projectId,
      userId: projectUser.userId,
      metadata: projectUser.metadata,
      displayName: projectUser.displayName,
      pictureUrl: projectUser.pictureUrl,
      createdAt: projectUser.createdAt,
      updatedAt: projectUser.updatedAt,
    };

    await this.audit.logUpdate(projectUser.id, oldValues, newValues, { context }, transaction);

    const scope = await this.resolveProjectScope(projectUser.projectId, transaction);
    await this.events.publish(
      {
        type: 'project.user_profile_updated',
        ...(scope ? { scope } : {}),
        subjectUserId: projectUser.userId,
        aggregate: { kind: 'projectUser', id: projectUser.id },
        data: { before: oldValues, after: newValues, delta: buildDelta(oldValues, newValues) },
      },
      transaction
    );

    await this.syncProjectUserSearchDocument(
      {
        projectId: validatedParams.projectId,
        userId: validatedParams.userId,
      },
      transaction
    );

    return validateOutput(createDynamicSingleSchema(projectUserSchema), projectUser, context);
  }

  public async removeProjectUser(
    params: RemoveProjectUserInput & DeleteParams,
    transaction?: Transaction
  ): Promise<ProjectUser> {
    const context = 'ProjectUserService.removeProjectUser';
    const validatedParams = validateInput(removeProjectUserParamsSchema, params, context);

    const { projectId, userId, hardDelete } = validatedParams;

    const hasUser = await this.projectHasUser(projectId, userId, transaction);

    if (!hasUser) {
      throw new NotFoundError('User');
    }

    const isHardDelete = hardDelete === true;

    const projectUser = isHardDelete
      ? await this.projectUserRepository.hardDeleteProjectUser({ projectId, userId }, transaction)
      : await this.projectUserRepository.softDeleteProjectUser({ projectId, userId }, transaction);

    const oldValues = {
      id: projectUser.id,
      projectId: projectUser.projectId,
      userId: projectUser.userId,
      createdAt: projectUser.createdAt,
      updatedAt: projectUser.updatedAt,
    };

    const newValues = {
      ...oldValues,
      deletedAt: projectUser.deletedAt,
    };

    // The credential belongs to the membership: removing the member soft-deletes it in this
    // transaction, so re-adding them never revives an old password (ADR 0011 § 8).
    await this.credentials.removeCredential({ scope: 'project', projectId }, userId, transaction);

    const metadata = {
      context,
      hardDelete,
    };

    if (isHardDelete) {
      await this.audit.logHardDelete(projectUser.id, oldValues, metadata, transaction);
    } else {
      await this.audit.logSoftDelete(projectUser.id, oldValues, newValues, metadata, transaction);
    }

    const scope = await this.resolveProjectScope(projectUser.projectId, transaction);
    const externalKeys = await this.externalKeysOf(projectUser, transaction);
    await this.events.publish(
      {
        type: 'project.user_removed',
        ...(scope ? { scope } : {}),
        subjectUserId: projectUser.userId,
        aggregate: { kind: 'projectUser', id: projectUser.id },
        data: { before: { ...oldValues, externalKeys } },
      },
      transaction
    );

    return validateOutput(createDynamicSingleSchema(projectUserSchema), projectUser, context);
  }

  /**
   * The removed member's import key for the removed project only: the membership row the
   * delete returned (its marker is gone from the table, not from this object) plus the global
   * user, which a membership removal leaves in place.
   */
  private async externalKeysOf(
    projectUser: ProjectUser,
    transaction?: Transaction
  ): Promise<EventExternalKey[]> {
    const { users } = await this.userRepository.getUsers(
      { ids: [projectUser.userId], limit: 1 },
      transaction
    );
    return resolveExternalKeys(users[0]?.metadata, [
      { projectId: projectUser.projectId, metadata: projectUser.metadata },
    ]);
  }

  public async getUserProjectMemberships(
    userId: string,
    transaction?: Transaction
  ): Promise<
    Array<{
      projectId: string;
      projectName: string;
      displayName: string | null;
      pictureUrl: string | null;
      metadata: Record<string, unknown>;
      role: string | null;
      joinedAt: Date;
      organizationId: string | null;
      organizationName: string | null;
      accountId: string | null;
    }>
  > {
    const memberships = await this.projectUserRepository.getProjectUserMemberships(
      userId,
      transaction
    );
    await hydratePictureUrls(this.fileStorage, memberships);

    return memberships.map((m) => ({
      projectId: m.projectId,
      projectName: m.projectName,
      displayName: m.displayName,
      pictureUrl: m.pictureUrl,
      metadata: m.metadata,
      role: m.role,
      joinedAt: m.joinedAt instanceof Date ? m.joinedAt : new Date(m.joinedAt),
      organizationId: m.organizationId,
      organizationName: m.organizationName,
      accountId: m.accountId,
    }));
  }
}
