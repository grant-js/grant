import { ResourceAction, ResourceSlug } from '@grantjs/constants';
import {
  CreateProjectMutationVariables,
  MutationDeleteProjectArgs,
  MutationUpdateProjectArgs,
  Project,
  ProjectSyncJob,
  ProjectSyncJobSortableField,
  ProjectSyncJobStatus,
  SyncProjectInput,
} from '@grantjs/schema';
import { ProjectSortInput } from '@grantjs/schema';
import { Response, Router } from 'express';

import { authorizeRestRoute, requireEmailThenMfaRest } from '@/lib/authorization';
import { assertMayExportCredentials } from '@/lib/authorization/export-credentials-gate.lib';
import { AuthenticationError } from '@/lib/errors';
import { resolveSyncJobEnqueuedById } from '@/lib/resolve-sync-job-enqueued-by.lib';
import { validate } from '@/middleware/validation.middleware';
import { requestContext } from '@/rest/request-context';
import {
  clearProjectPictureRequestSchema,
  confirmProjectPictureUploadRequestSchema,
  createProjectRequestSchema,
  deleteProjectQuerySchema,
  getProjectsQuerySchema,
  listProjectSyncJobsQuerySchema,
  projectParamsSchema,
  projectSyncJobParamsSchema,
  projectSyncJobScopeQuerySchema,
  requestProjectPictureUploadUrlRequestSchema,
  requestProjectSyncUploadUrlRequestSchema,
  setProjectExportableApiKeySecretsRequestSchema,
  startProjectExportJobRequestSchema,
  startProjectSyncRequestSchema,
  updateProjectRequestSchema,
  uploadProjectPictureRequestSchema,
} from '@/rest/schemas';
import { TypedRequest } from '@/rest/types';
import { buildSortInput, queryListCommons } from '@/rest/utils/list-query';
import { sendSuccessResponse } from '@/rest/utils/response';
import { RequestContext } from '@/types';

export function createProjectsRouter(fallback?: RequestContext): Router {
  const router = Router();

  router.get(
    '/',
    validate({ query: getProjectsQuerySchema }),
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Query,
    }),
    async (req: TypedRequest<{ query: typeof getProjectsQuerySchema }>, res: Response) => {
      const { page, limit, search, sortField, sortOrder, tagIds, scopeId, tenant, relations } =
        req.query;

      const { requestedFields, sort, scope } = queryListCommons<Project, ProjectSortInput>({
        relations,
        sortField,
        sortOrder,
        scopeId,
        tenant,
      });

      const result = await requestContext(req, fallback).handlers.projects.getProjects({
        page,
        limit,
        search,
        sort,
        tagIds,
        scope: scope!,
        requestedFields,
      });

      sendSuccessResponse(res, result);
    }
  );

  router.post(
    '/',
    validate({ body: createProjectRequestSchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Create,
    }),
    async (req, res) => {
      const variables: CreateProjectMutationVariables = {
        input: req.body,
      };

      const project: Project = await requestContext(req, fallback).handlers.projects.createProject(
        variables
      );

      sendSuccessResponse(res, project, 201);
    }
  );

  router.post(
    '/:id/sync/upload-url',
    validate({ params: projectParamsSchema, body: requestProjectSyncUploadUrlRequestSchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof requestProjectSyncUploadUrlRequestSchema;
      }>,
      res: Response
    ) => {
      const { id } = req.params;
      const { scope, contentLength, contentType } = req.body;

      const result = await requestContext(
        req,
        fallback
      ).handlers.projects.requestProjectSyncUploadUrl({
        id,
        scope,
        input: { contentLength, contentType },
      });

      sendSuccessResponse(res, result);
    }
  );

  router.post(
    '/:id/sync/jobs',
    validate({ params: projectParamsSchema, body: startProjectSyncRequestSchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof startProjectSyncRequestSchema;
      }>,
      res: Response
    ) => {
      const { id } = req.params;
      const { scope, ...input } = req.body;

      const enqueuedById = resolveSyncJobEnqueuedById(requestContext(req, fallback).user);
      if (!enqueuedById) {
        throw new AuthenticationError('Authenticated user required to start a sync job');
      }

      /**
       * `input` is the Zod-validated CDM body minus `scope`. We forward every
       * remaining field (incl. `tags`, `projectUserApiKeys`) to the handler.
       * Zod parses `Date` fields (e.g. `projectUserApiKeys[].expiresAt`) as
       * strings; the handler/service layer normalises them to `Date` again,
       * so the cast through `unknown` is a contract gap, not a runtime bug.
       */
      const job: ProjectSyncJob = await requestContext(
        req,
        fallback
      ).handlers.projects.startProjectSync({
        id,
        scope,
        input: input as unknown as SyncProjectInput,
        enqueuedById,
      });

      sendSuccessResponse(res, job, 202);
    }
  );

  router.post(
    '/:id/sync/jobs/export',
    validate({ params: projectParamsSchema, body: startProjectExportJobRequestSchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof startProjectExportJobRequestSchema;
      }>,
      res: Response
    ) => {
      const { id } = req.params;
      const {
        scope,
        version,
        jobName,
        sections,
        includeUserApiKeys,
        includeUserEmails,
        includePasswordHashes,
        mode,
      } = req.body;

      const enqueuedById = resolveSyncJobEnqueuedById(requestContext(req, fallback).user);
      if (!enqueuedById) {
        throw new AuthenticationError('Authenticated user required to start an export job');
      }
      // Checked when the export is requested, like the credential export itself.
      if (includePasswordHashes === true) {
        await assertMayExportCredentials(requestContext(req, fallback).handlers.auth);
      }

      const job: ProjectSyncJob = await requestContext(
        req,
        fallback
      ).handlers.projects.startProjectExport({
        id,
        scope,
        input: {
          version,
          jobName: jobName ?? undefined,
          sections: sections ?? undefined,
          includeUserApiKeys: includeUserApiKeys ?? undefined,
          includeUserEmails: includeUserEmails ?? undefined,
          includePasswordHashes: includePasswordHashes ?? undefined,
          mode: mode ?? undefined,
        },
        enqueuedById,
      });

      sendSuccessResponse(res, job, 202);
    }
  );

  router.get(
    '/:id/sync/jobs',
    validate({
      params: projectParamsSchema,
      query: listProjectSyncJobsQuerySchema,
    }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Query,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        query: typeof listProjectSyncJobsQuerySchema;
      }>,
      res: Response
    ) => {
      const { id } = req.params;
      const { scopeId, tenant, page, limit, search, sortField, sortOrder, status } = req.query;

      const sort = buildSortInput<ProjectSyncJobSortableField>(sortField, sortOrder);

      const result = await requestContext(req, fallback).handlers.projects.listProjectSyncJobs({
        id,
        scope: { id: scopeId, tenant },
        page,
        limit,
        search,
        sort,
        status: (status ?? null) as ProjectSyncJobStatus | null,
      });

      sendSuccessResponse(res, result);
    }
  );

  router.get(
    '/:id/sync/jobs/:jobId/payload',
    validate({
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Query,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectSyncJobParamsSchema;
        query: typeof projectSyncJobScopeQuerySchema;
      }>,
      res: Response
    ) => {
      const { id, jobId } = req.params;
      const { scopeId, tenant } = req.query;

      const result = await requestContext(req, fallback).handlers.projects.getProjectSyncJobPayload(
        {
          id,
          jobId,
          scope: { id: scopeId, tenant },
        }
      );

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (result.byReference) {
        // The document is an object in the store, unredacted, and was never readable here:
        // describe it, do not re-hydrate it, and do not offer it as a download (ADR 0009).
        res.status(200).send(JSON.stringify({ byReference: true, sizeBytes: result.sizeBytes }));
        return;
      }

      const filename = `cdm-${result.jobName ?? jobId}.json`;
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(JSON.stringify(result.payload));
    }
  );

  router.get(
    '/:id/sync/jobs/:jobId/snapshot',
    validate({
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Query,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectSyncJobParamsSchema;
        query: typeof projectSyncJobScopeQuerySchema;
      }>,
      res: Response
    ) => {
      const { id, jobId } = req.params;
      const { scopeId, tenant } = req.query;

      const context = requestContext(req, fallback);
      const { snapshot, holdsPasswordHashes } =
        await context.handlers.projects.getProjectSyncJobSnapshot({
          id,
          jobId,
          scope: { id: scopeId, tenant },
        });
      // An export that carries password hashes is stored with the job, which `ProjectSyncJob:Query`
      // alone can read: reading it needs the permission that exporting hashes needs.
      if (holdsPasswordHashes) {
        await assertMayExportCredentials(context.handlers.auth);
        res.setHeader('Cache-Control', 'no-store');
      }

      const filename = `cdm-snapshot-${jobId}.json`;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(JSON.stringify(snapshot));
    }
  );

  router.get(
    '/:id/sync/jobs/:jobId',
    validate({
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Query,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectSyncJobParamsSchema;
        query: typeof projectSyncJobScopeQuerySchema;
      }>,
      res: Response
    ) => {
      const { id, jobId } = req.params;
      const { scopeId, tenant } = req.query;

      const job = await requestContext(req, fallback).handlers.projects.getProjectSyncJob({
        id,
        jobId,
        scope: { id: scopeId, tenant },
      });

      sendSuccessResponse(res, job);
    }
  );

  router.delete(
    '/:id/sync/jobs/:jobId',
    validate({
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.ProjectSyncJob,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectSyncJobParamsSchema;
        query: typeof projectSyncJobScopeQuerySchema;
      }>,
      res: Response
    ) => {
      const { id, jobId } = req.params;
      const { scopeId, tenant } = req.query;

      const job = await requestContext(req, fallback).handlers.projects.cancelProjectSync({
        id,
        jobId,
        scope: { id: scopeId, tenant },
      });

      sendSuccessResponse(res, job);
    }
  );

  router.patch(
    '/:id',
    validate({ params: projectParamsSchema, body: updateProjectRequestSchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof updateProjectRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;

      const variables: MutationUpdateProjectArgs = {
        id,
        input: req.body,
      };

      const project: Project = await requestContext(req, fallback).handlers.projects.updateProject(
        variables
      );

      sendSuccessResponse(res, project);
    }
  );

  router.post(
    '/:id/picture',
    validate({ params: projectParamsSchema, body: uploadProjectPictureRequestSchema }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof uploadProjectPictureRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;
      const { file, filename, contentType, scope } = req.body;
      const result = await requestContext(req, fallback).handlers.projects.uploadProjectPicture({
        projectId: id,
        file,
        filename,
        contentType,
        scope,
      });
      sendSuccessResponse(res, result, 201);
    }
  );

  router.post(
    '/:id/picture/upload-url',
    validate({ params: projectParamsSchema, body: requestProjectPictureUploadUrlRequestSchema }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof requestProjectPictureUploadUrlRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;
      const { filename, contentType, contentLength, scope } = req.body;
      const result = await requestContext(
        req,
        fallback
      ).handlers.projects.requestProjectPictureUploadUrl({
        projectId: id,
        filename,
        contentType,
        contentLength,
        scope,
      });
      sendSuccessResponse(res, result);
    }
  );

  router.post(
    '/:id/picture/confirm',
    validate({ params: projectParamsSchema, body: confirmProjectPictureUploadRequestSchema }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof confirmProjectPictureUploadRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;
      const { filename, scope } = req.body;
      const result = await requestContext(
        req,
        fallback
      ).handlers.projects.confirmProjectPictureUpload({
        projectId: id,
        filename,
        scope,
      });
      sendSuccessResponse(res, result, 201);
    }
  );

  router.put(
    '/:id/exportable-api-key-secrets',
    validate({
      params: projectParamsSchema,
      body: setProjectExportableApiKeySecretsRequestSchema,
    }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.SetExportableApiKeySecrets,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof setProjectExportableApiKeySecretsRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;
      const { scope, enabled } = req.body;
      const project = await requestContext(
        req,
        fallback
      ).handlers.projects.setProjectExportableApiKeySecrets({
        input: { scope, enabled },
        pathProjectId: id,
      });
      sendSuccessResponse(res, project);
    }
  );

  router.delete(
    '/:id/picture',
    validate({ params: projectParamsSchema, body: clearProjectPictureRequestSchema }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    // codeql[js/missing-rate-limiting]: Global rateLimitMiddleware in create-app covers REST; CodeQL cannot see app-level middleware from this route factory.
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Update,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        body: typeof clearProjectPictureRequestSchema;
      }>,
      res
    ) => {
      const { id } = req.params;
      const project = await requestContext(req, fallback).handlers.projects.clearProjectPicture({
        projectId: id,
        scope: req.body.scope,
      });
      sendSuccessResponse(res, project);
    }
  );

  router.delete(
    '/:id',
    validate({ params: projectParamsSchema, query: deleteProjectQuerySchema }),
    requireEmailThenMfaRest({ allowPersonalContext: true }, { allowPersonalContext: true }),
    authorizeRestRoute({
      resource: ResourceSlug.Project,
      action: ResourceAction.Delete,
      resourceResolver: 'project',
    }),
    async (
      req: TypedRequest<{
        params: typeof projectParamsSchema;
        query: typeof deleteProjectQuerySchema;
      }>,
      res: Response
    ) => {
      const { id } = req.params;
      const { scopeId, tenant } = req.query;

      const variables: MutationDeleteProjectArgs = {
        id,
        scope: { id: scopeId, tenant },
      };

      const project: Project = await requestContext(req, fallback).handlers.projects.deleteProject(
        variables
      );

      sendSuccessResponse(res, project);
    }
  );

  return router;
}
