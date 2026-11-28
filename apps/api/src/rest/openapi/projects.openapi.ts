import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';

import {
  authenticationErrorResponseSchema,
  cdmJsonArtifactSchema,
  clearProjectPictureRequestSchema,
  confirmProjectPictureUploadRequestSchema,
  createProjectRequestSchema,
  createProjectResponseSchema,
  deleteProjectQuerySchema,
  deleteProjectResponseSchema,
  errorResponseSchema,
  getProjectsQuerySchema,
  getProjectsResponseSchema,
  listProjectSyncJobsQuerySchema,
  listProjectSyncJobsResponseSchema,
  notFoundErrorResponseSchema,
  projectParamsSchema,
  projectSchema,
  projectSyncJobParamsSchema,
  projectSyncJobPayloadByReferenceSchema,
  projectSyncJobPayloadResponseSchema,
  projectSyncJobResponseSchema,
  projectSyncJobSchema,
  projectSyncJobScopeQuerySchema,
  projectWithRelationsSchema,
  requestProjectPictureUploadUrlRequestSchema,
  requestProjectPictureUploadUrlResponseSchema,
  requestProjectSyncUploadUrlRequestSchema,
  requestProjectSyncUploadUrlResponseSchema,
  setProjectExportableApiKeySecretsRequestSchema,
  setProjectExportableApiKeySecretsResponseSchema,
  startProjectExportJobRequestSchema,
  startProjectSyncRequestSchema,
  updateProjectRequestSchema,
  updateProjectResponseSchema,
  uploadProjectPictureRequestSchema,
  uploadProjectPictureResponseSchema,
  validationErrorResponseSchema,
} from '@/rest/schemas';
import { createSuccessResponseSchema } from '@/rest/schemas/common.schemas';

export function registerProjectsOpenApi(registry: OpenAPIRegistry) {
  registry.register('Project', projectSchema);
  registry.register('ProjectWithRelations', projectWithRelationsSchema);
  registry.register('GetProjectsQuery', getProjectsQuerySchema);
  registry.register('GetProjectsResponse', getProjectsResponseSchema);
  registry.register('GetProjectResponse', createSuccessResponseSchema(projectWithRelationsSchema));
  registry.register('ProjectParams', projectParamsSchema);
  registry.register('StartProjectSyncRequest', startProjectSyncRequestSchema);
  registry.register('ProjectSyncJob', projectSyncJobSchema);
  registry.register('ProjectSyncJobResponse', projectSyncJobResponseSchema);
  registry.register('ListProjectSyncJobsQuery', listProjectSyncJobsQuerySchema);
  registry.register('ListProjectSyncJobsResponse', listProjectSyncJobsResponseSchema);
  registry.register('StartProjectExportJobRequest', startProjectExportJobRequestSchema);
  registry.register('ProjectSyncJobParams', projectSyncJobParamsSchema);
  registry.register('ProjectSyncJobScopeQuery', projectSyncJobScopeQuerySchema);
  registry.register('CdmJsonArtifact', cdmJsonArtifactSchema);
  registry.register('ProjectSyncJobPayloadByReference', projectSyncJobPayloadByReferenceSchema);
  registry.register('ProjectSyncJobPayloadResponse', projectSyncJobPayloadResponseSchema);
  registry.register('UploadProjectPictureRequest', uploadProjectPictureRequestSchema);
  registry.register('UploadProjectPictureResponse', uploadProjectPictureResponseSchema);
  registry.register(
    'RequestProjectPictureUploadUrlRequest',
    requestProjectPictureUploadUrlRequestSchema
  );
  registry.register(
    'RequestProjectPictureUploadUrlResponse',
    requestProjectPictureUploadUrlResponseSchema
  );
  registry.register('ConfirmProjectPictureUploadRequest', confirmProjectPictureUploadRequestSchema);
  registry.register(
    'SetProjectExportableApiKeySecretsRequest',
    setProjectExportableApiKeySecretsRequestSchema
  );
  registry.register('RequestProjectSyncUploadUrlRequest', requestProjectSyncUploadUrlRequestSchema);
  registry.register(
    'RequestProjectSyncUploadUrlResponse',
    requestProjectSyncUploadUrlResponseSchema
  );

  /**
   * GET /api/projects
   */
  registry.registerPath({
    method: 'get',
    path: '/api/projects',
    operationId: 'getApiProjects',
    tags: ['Projects'],
    summary: 'List projects',
    description: `
List projects with optional filtering, pagination, and relation loading.

### Relations
You can load related data by specifying the \`relations\` query parameter:
- \`roles\`: Load project's roles
- \`groups\`: Load project's groups
- \`permissions\`: Load project's permissions
- \`users\`: Load project's users
- \`tags\`: Load project's tags

Example: \`?relations=roles,users,tags\`

### Scope
Projects are scoped to a parent tenant context. You must provide:
- \`scopeId\`: The UUID of the parent scope (account or organization)
- \`tenant\`: The parent tenant type (\`account\` or \`organization\`)

**Note**: Projects can contain nested resources but cannot be nested within other projects.

### Filtering
- \`search\`: Search by project name or slug
- \`tagIds\`: Filter by tag IDs (comma-separated or array)
- \`sortField\`: Sort by field (\`name\`, \`slug\`, \`createdAt\`, \`updatedAt\`)
- \`sortOrder\`: Sort order (\`ASC\` or \`DESC\`)

### Pagination
- \`page\`: Page number (default: 1)
- \`limit\`: Items per page (default: 50, use -1 for all)
    `.trim(),
    request: {
      query: getProjectsQuerySchema,
    },
    responses: {
      200: {
        description: 'Successfully retrieved projects',
        content: {
          'application/json': {
            schema: getProjectsResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * POST /api/projects
   */
  registry.registerPath({
    method: 'post',
    path: '/api/projects',
    operationId: 'postApiProjects',
    tags: ['Projects'],
    summary: 'Create a new project',
    description: `
Create a new project within a parent scope.

### Scope
The project is created within the specified parent scope:
- \`scope.id\`: The UUID of the parent scope (account or organization)
- \`scope.tenant\`: The parent tenant type (\`account\` or \`organization\`)

**Important**: Projects can only be created under accounts or organizations, not under other projects.

### Project Slug
A URL-friendly slug is automatically generated from the project name and can be used for:
- Human-readable URLs
- API queries by slug (where supported)
- Public-facing identifiers

### Tags
You can optionally assign tags to the project:
- \`tagIds\`: Array of tag UUIDs
- \`primaryTagId\`: UUID of the primary tag (must be included in tagIds)

### Use Cases
Projects are ideal for:
- Multi-tenant SaaS applications (one project per customer)
- Team workspaces
- Isolated environments (dev/staging/prod)
- Client projects in an agency
    `.trim(),
    request: {
      body: {
        content: {
          'application/json': {
            schema: createProjectRequestSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Project created successfully',
        content: {
          'application/json': {
            schema: createProjectResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request body',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * POST /api/projects/:id/sync/jobs
   */
  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/sync/jobs',
    operationId: 'postApiProjectsByIdSyncJobs',
    tags: ['Projects'],
    summary: 'Start an asynchronous CDM import job',
    description: `
Enqueue an asynchronous CDM import job for the project. The endpoint returns
immediately with the created job descriptor in \`PENDING\` status; the actual import runs
in the background. Poll \`GET /api/projects/{id}/sync/jobs/{jobId}\` for status.

Requires a verified email and the same MFA policy as other mutating project routes, when
enforced. The body must include an \`accountProject\` or \`organizationProject\` scope.

This operation migrates external permission models into Grant using explicit CDM v1
assignment fields. Supported paths:

- \`users.roles\` + \`roles.groups\` + \`groups.permissions\` → User → Role → Group → Permission
- \`users.groups\` + \`groups.permissions\` → User → Group → Permission
- \`users.roles\` + \`roles.permissions\` → User → Role → Permission
- \`users.permissions\` → User → Permission

Synthetic per-user roles are **not** generated. Legacy \`synthetic:role:user:*:direct\` keys
in \`users.roles\` are stripped with an import warning — use \`users.permissions\` instead.

### Large documents: import by reference

A document too large for a request body (the API Gateway and Lambda cap is about 5 MiB on
AWS) is sent by reference: \`POST /api/projects/{id}/sync/upload-url\` returns a presigned
\`PUT\` URL and an \`uploadId\`; \`PUT\` the JSON document to that URL, then call this endpoint
with \`source: { uploadId }\`, the \`mode\` the document was written for, and **none** of the
entity arrays (\`roles\`, \`users\`, \`resources\`, \`permissions\`, \`groups\`, \`tags\`). The
inline shape is unchanged and stays the default.

The request is validated for authorization, \`mode\` and the upload itself (it exists, is
non-empty, is within \`CDM_UPLOAD_MAX_BYTES\` and is JSON). **The document is not read on
the request path.** The worker downloads it, validates it with the same schema and rules as an
inline body, and refuses it if it holds more than \`CDM_IMPORT_MAX_ENTITIES\` entities (default
5,000; \`0\` is unlimited), all before the import transaction opens. So for a by-reference job a
schema error, a \`mode\` or \`version\` that differs from the request's, or an over-limit entity
count is a \`FAILED\` job whose \`errorMessage\` starts with a code (for example
\`CDM_IMPORT_TOO_MANY_ENTITIES\`), **not** a synchronous \`4xx\`. The uploaded object is deleted
when the job reaches a terminal state. An upload can start one job only.

### Idempotency

Pass optional \`id\` on the CDM body as a stable **job name** for idempotent retries: if an active job (\`PENDING\`,
\`RUNNING\`, or \`COMPLETED\`) already exists for the same \`(project, operation=IMPORT, jobName)\`, the
existing job is returned instead of creating a new one.

### Metadata

Optional \`metadata\` on role templates and user assignments is stored under the
\`cdmSource\` key on created roles, groups, and \`project_users\` rows (do not send a
top-level \`cdmImport\` key in importer metadata).

### Password credentials (\`users[].password\`)

A user identified by \`key.findBy: "email"\` may carry \`password: { algorithm: "bcrypt", hash }\`, an
existing bcrypt hash (\`$2a$\`, \`$2b$\` or \`$2y$\`, cost 4 to 15) such as Go's
\`bcrypt.GenerateFromPassword\` writes. It is stored as a **credential of the importing project only**
(ADR 0011), marked as imported; it never opens the Grant console and is never written to the user's
global identity. The person must be a member of the project after the import, either assigned in the
same document (\`roles\`, \`groups\` or \`permissions\`) or already a member: a password for anyone else
fails the import, which rolls back, naming the position in \`users[]\`. The importing system owns the
credential until the person resets or changes it: a later import of this project with a different hash
replaces it, an identical one changes nothing, and once the password is set, changed or reset in Grant an
import never touches it again. An absent \`password\` never deletes one. Verified and GitHub or Google
linked identities are not excluded: the credential opens this project's apps only. The result counts
\`passwordsImported\`, \`passwordsUpdated\`, \`passwordsUnchanged\` and \`passwordsSkippedExisting\`
(the person owns the project credential).
A \`password\` on any other user, or an invalid hash, is a validation error that never echoes the
hash. The hash is never kept in metadata, search tokens, audit values or events, is removed
from the stored job payload when the job ends, and is replaced by \`[redacted]\` in the payload download.

### User names

The document's \`name\` never becomes a user's global \`name\`, which belongs to the person. A user
the import creates gets the name a first-time sign-up would: the address before \`@\` for
\`findBy: email\`, \`User\` for \`findBy: key\`. The import never changes it afterwards; claiming the
identity (Google, GitHub, invitation register) gives the person that sign-up path's name.
\`usersRenamed\` is deprecated and always 0.

Each project keeps its own name for a person: for every provisioned user (created, reused or
matched) the import sets the membership's display name to the document's \`name\` when it differs
(\`projectDisplayNamesUpdated\` counts them; the global name is not touched). A later replace import
overwrites an operator's or self-service edit of the project display name. A \`name\` longer than 255
characters fails the import.

### Deletion tombstones

When a person deletes an identity that a CDM import created or marked, Grant records a tombstone
for the project: the key's fingerprint, never the key (it can be an address) and no personal data.
A later import of the project does not create that identity again, and writes no membership,
credential or API key for it; \`usersSkippedTombstoned\` counts these users. A document user that
resolves to a live identity is never blocked. Tombstones need \`CDM_API_KEY_FINGERPRINT_HMAC_SECRET\`
and are never removed by Grant.

### Users named by an id this instance does not have

An export names a user without this project's import marker by Grant user id (\`findBy: id\`). On
another instance that id exists nowhere, so the import creates the user as a keyed user under the
same value instead: created once, reused by later imports of the same document, with no address.
\`usersKeyedFromUnknownId\` counts these users and one warning reports the count. An id that belongs
to a deleted user refuses the whole import before anything is written.

### Entries from an older export

Exports from Grant 1.32.0 and earlier carry a bare duplicate entry for every user an import
created: a generated \`cdm-user-\` key, \`metadata.grantUserId\`, and no roles, groups, permissions,
API keys or password. The import skips them: no user, marker or membership is written.
\`usersSkippedLegacyExportEntry\` counts them and one warning reports the count, without keys.

### Catalog rows from another instance

An export lists the catalog resources and permissions a project uses as \`cdmExportCatalogSnapshot\`
rows and an import binds them, never creating one. A row binds by its Grant id when that id is a catalog
row of this instance, else by the catalog row with the same slug (a permission: the same resource slug,
action and condition); \`catalogRowsBoundBySlug\` counts these. A row neither finds is refused, naming
its position in \`resources[]\` or \`permissions[]\`. A permission reference in a role or user is a
document key or \`resourceSlug:action\`, with \`?condition={JSON object}\` when the permission has a
condition; it resolves only to catalog permissions and the importing project's own.

### Merge matches by key

A merge looks every role, group, tag, custom resource, custom permission and project-user API key up
in the importing project by its key. A key that names a row of the project updates that row in place
(\`rolesUpdated\`, \`groupsUpdated\`, \`tagsUpdated\`, \`resourcesUpdated\`, \`permissionsUpdated\`,
\`projectUserApiKeysUpdated\`) and adds the links the document lists; it never removes a link, and
replace is what makes a project match the document. \`mode.onConflict\` decides the match: \`update\`
(default), \`skip\` (leave the row) or \`fail\` (refuse the import); a replace ignores it. A role, group or
tag made outside CDM whose generated key the document names is adopted (matched and marked) instead
of copied, in merge and replace. Several rows with one key match the oldest, add a warning with the
kind and the counts, and delete nothing.

### Project user API keys (\`projectUserApiKeys\`)

Optional array of per-member API keys. **Import:** a key with a plaintext \`clientSecret\`
(BYOK, minimum length 32) is created, kept or rotated; the worker never logs the secret.
**Export and rollback snapshots** never include secrets: they write \`clientSecret: null\`, and
such a document imports as it is. A key without a secret creates nothing: the importing
project's key that matches by \`key\` (importer \`externalKey\`) or \`clientId\` is left as it
is and counted in \`projectUserApiKeysUnchanged\` (on replace it is not deleted); a key with no
match is skipped and counted in \`projectUserApiKeysSkippedNoSecret\`. Supply \`clientSecret\` to
create a key in a project that does not hold it yet.

### Tags (\`tags\`)

Optional array of project tag definitions. When present, the worker recreates a
CDM-marked \`tags\` row + \`project_tags\` membership for each entry, then exposes
them to other CDM entities via \`externalKey\`. \`roleTemplates[].tagKeys\` and
\`groupTagKeys\` attach \`role_tags\`/\`group_tags\`; \`userAssignments[].tagKeys\`
attaches \`user_tags\`. **Note:** \`user_tags\` are global rows (cross-project effect).

### Resources and permissions (\`resources\`, \`permissions\`)

Optional arrays of project-scoped custom resources and permissions. When present,
the worker recreates CDM-marked \`resources\` / \`permissions\` rows plus their
\`project_resources\` / \`project_permissions\` membership for the importing project.
Permissions reference resources from the same document via \`resourceKey\`. Role
templates and user assignments may reference these permissions via
\`permissionRefs[i].permissionKey\`. Grant's global / system catalog is **not**
emitted as CDM — system permissions are referenced by \`resourceSlug\`+\`action\`.

### External keys (identity contract)

\`externalKey\` is opaque to Grant. Importer-supplied keys are accepted as-is and
must be unique within their section. Grant's exporter emits derived,
non-UUID-looking keys (e.g. \`cdm-tag-3f2a9b1c\`) so round-tripped exports never
leak Grant UUIDs as identity. Original Grant ids are preserved under
\`metadata.cdmSource\` (e.g. \`grantTagId\`, \`grantRoleId\`) for traceability.

### Permission ref resolution order

Inside \`permissionRefs[]\`: (1) \`permissionKey\` against permissions declared in
the same CDM document; (2) \`permissionId\` against an existing Grant permission
UUID (kept for back-compat); (3) \`(resourceSlug, action [, condition])\` against
the global catalog.
    `.trim(),
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: startProjectSyncRequestSchema,
          },
        },
      },
    },
    responses: {
      202: {
        description: 'Sync job enqueued',
        content: {
          'application/json': {
            schema: projectSyncJobResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request body',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project not found, or the `source.uploadId` names no upload',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      409: {
        description: 'The `source.uploadId` is already attached to another sync job',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      413: {
        description:
          'The uploaded document exceeds the maximum upload size (`CDM_UPLOAD_MAX_BYTES`)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description:
          'Internal server error (may include misconfiguration such as jobs adapter disabled)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * POST /api/projects/:id/sync/jobs/export
   */
  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/sync/jobs/export',
    operationId: 'postApiProjectsByIdSyncJobsExport',
    tags: ['Projects'],
    summary: 'Enqueue an asynchronous CDM export job',
    description: `
Enqueue an asynchronous CDM **export** job. Returns \`202\` with a \`ProjectSyncJob\`
descriptor (\`operation: EXPORT\`). Poll \`GET .../sync/jobs/{jobId}\` until \`COMPLETED\`,
then download the generated CDM JSON from \`GET .../sync/jobs/{jobId}/snapshot\`.

Same MFA and \`Project:update\` authorization as \`POST .../sync/jobs\` (import).

Optional \`jobName\` provides idempotency: an active job with the same
\`(project, operation=EXPORT, jobName)\` is returned instead of creating a duplicate. If that
running job was started with other identity options, the request is refused with \`409\`.

**Identities (opt-in, off by default).** \`includeUserEmails\` writes each user who has an Email
sign-in method as \`key: { value: <address>, findBy: "email" }\`, so an import on another
instance can rebuild the identity. \`includePasswordHashes\` (requires \`includeUserEmails\`)
also writes each such user's project password hash as \`password: { algorithm, hash }\`; it
needs the \`ProjectUser:ExportCredentials\` permission, otherwise the request is refused with
\`403\` (the option is never dropped silently), and it writes an audit row with counts only. The
resulting file contains personal data and, with hashes, secrets-equivalent data: treat it like a
credential export. It is stored with the job (the snapshot), which only a caller with
\`ProjectUser:ExportCredentials\` can download when hashes were requested. Rollback snapshots
never contain identities.
    `.trim(),
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: startProjectExportJobRequestSchema,
          },
        },
      },
    },
    responses: {
      202: {
        description: 'Export job enqueued',
        content: {
          'application/json': {
            schema: projectSyncJobResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request body',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description:
          'Internal server error (may include misconfiguration such as jobs adapter disabled)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * GET /api/projects/:id/sync/jobs
   */
  registry.registerPath({
    method: 'get',
    path: '/api/projects/{id}/sync/jobs',
    operationId: 'getApiProjectsByIdSyncJobs',
    tags: ['Projects'],
    summary: 'List project sync jobs',
    description: `
List asynchronous CDM import/export jobs for a project. Supports pagination, status filtering,
search by \`jobName\`, and sorting by \`enqueuedAt\`, \`startedAt\`, \`completedAt\`, \`status\`,
or \`jobName\`.

Each job row includes snapshot metadata (\`hasSnapshot\`, \`snapshotTakenAt\`, \`snapshotSizeBytes\`).

Use this endpoint to render a job history view; use \`GET .../sync/jobs/{jobId}\` to poll a single
job's lifecycle.
    `.trim(),
    request: {
      params: projectParamsSchema,
      query: listProjectSyncJobsQuerySchema,
    },
    responses: {
      200: {
        description: 'Paginated list of sync jobs',
        content: {
          'application/json': {
            schema: listProjectSyncJobsResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * GET /api/projects/:id/sync/jobs/:jobId/payload
   */
  registry.registerPath({
    method: 'get',
    path: '/api/projects/{id}/sync/jobs/{jobId}/payload',
    operationId: 'getApiProjectsByIdSyncJobsByJobIdPayload',
    tags: ['Projects'],
    summary: 'Download the original CDM JSON payload for a sync job',
    description: `
Download the original \`SyncProjectInput\` JSON body that was submitted when the
sync job was enqueued. For an inline job the response uses \`Content-Type: application/json\` and a
\`Content-Disposition: attachment\` header so browsers prompt for a save.

Imported password hashes (\`users[].password.hash\`) are never returned: they read \`[redacted]\`
here, which also makes a downloaded payload fail validation if re-submitted unchanged.

A job started **by reference** has no body in the database, and the uploaded document is
deleted when the job ends, so this endpoint does not return it. It answers
\`{ "byReference": true, "sizeBytes": <bytes> }\` instead, with no attachment header.
    `.trim(),
    request: {
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    },
    responses: {
      200: {
        description:
          'Inline job: the original CDM payload as a downloadable JSON file (`Content-Disposition: attachment`). Job started by reference: `{ byReference: true, sizeBytes }`, with no attachment header and no document.',
        content: {
          'application/json': {
            schema: projectSyncJobPayloadResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project or sync job not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * GET /api/projects/:id/sync/jobs/:jobId/snapshot
   */
  registry.registerPath({
    method: 'get',
    path: '/api/projects/{id}/sync/jobs/{jobId}/snapshot',
    operationId: 'getApiProjectsByIdSyncJobsByJobIdSnapshot',
    tags: ['Projects'],
    summary: 'Download the CDM JSON snapshot attached to a sync job',
    description: `
For **import** jobs: download the pre-sync rollback snapshot captured by the worker
inside the import transaction, just before the project's permissions were modified.

For **export** jobs (\`operation: EXPORT\`): download the generated CDM artifact after
the job reaches \`COMPLETED\` (returns 404 while the job is still running or if it failed).

The body has the same \`SyncProjectInput\` shape in both cases. An export that was asked to
carry password hashes (\`includePasswordHashes\`) can only be downloaded by a caller who holds
\`ProjectUser:ExportCredentials\` (\`403\` otherwise) and is sent with \`Cache-Control: no-store\`.
A rollback snapshot never contains identities.

The response uses \`Content-Type: application/json\` and a \`Content-Disposition:
attachment\` header so browsers prompt for a save.
    `.trim(),
    request: {
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    },
    responses: {
      200: {
        description: 'Pre-sync snapshot as a downloadable JSON file',
        content: {
          'application/json': {
            schema: cdmJsonArtifactSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project, sync job, or snapshot not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * GET /api/projects/:id/sync/jobs/:jobId
   */
  registry.registerPath({
    method: 'get',
    path: '/api/projects/{id}/sync/jobs/{jobId}',
    operationId: 'getApiProjectsByIdSyncJobsByJobId',
    tags: ['Projects'],
    summary: 'Get the status of a project sync job',
    description: `
Read the current state of an asynchronous CDM import or export job. Use this endpoint
to poll the lifecycle of a job started via \`POST .../sync/jobs\` (import) or
\`POST .../sync/jobs/export\` (export).

Snapshot metadata (\`hasSnapshot\`, \`snapshotTakenAt\`, \`snapshotSizeBytes\`) indicates whether
\`GET .../sync/jobs/{jobId}/snapshot\` will return a CDM JSON artifact (rollback snapshot for imports;
generated export for export jobs once \`COMPLETED\`).

Statuses:
- \`PENDING\`  — enqueued, not started yet
- \`RUNNING\`  — worker has picked up the job
- \`COMPLETED\` — successful run (\`result\` populated for imports; null for exports)
- \`FAILED\`    — worker errored (\`errorMessage\` populated)
- \`CANCELLED\` — cancelled before or during execution
    `.trim(),
    request: {
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    },
    responses: {
      200: {
        description: 'Sync job status retrieved',
        content: {
          'application/json': {
            schema: projectSyncJobResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project or sync job not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * DELETE /api/projects/:id/sync/jobs/:jobId
   */
  registry.registerPath({
    method: 'delete',
    path: '/api/projects/{id}/sync/jobs/{jobId}',
    operationId: 'deleteApiProjectsByIdSyncJobsByJobId',
    tags: ['Projects'],
    summary: 'Cancel a project sync job',
    description: `
Cancel a pending or running project sync job. Requires the same verified-email /
MFA gate as \`POST .../sync/jobs\`.

- If the job is \`PENDING\`, cancellation is immediate — the worker will not run.
- If the job is \`RUNNING\`, cancellation is recorded and the worker stops at the next
  checkpoint between phases (best-effort).
- Terminal statuses (\`COMPLETED\`, \`FAILED\`, \`CANCELLED\`) cannot be cancelled.
    `.trim(),
    request: {
      params: projectSyncJobParamsSchema,
      query: projectSyncJobScopeQuerySchema,
    },
    responses: {
      200: {
        description: 'Sync job cancelled (or cancellation requested)',
        content: {
          'application/json': {
            schema: projectSyncJobResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project or sync job not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      409: {
        description: 'Job is in a terminal state and cannot be cancelled',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  /**
   * PATCH /api/projects/:id
   */
  registry.registerPath({
    method: 'patch',
    path: '/api/projects/{id}',
    operationId: 'patchApiProjectsById',
    tags: ['Projects'],
    summary: 'Update a project',
    description: `
Update an existing project's details.

All fields are optional - only provide the fields you want to update.

### Name and Description
- \`name\`: Update the project name (slug will be regenerated if name changes)
- \`description\`: Update or clear the project description

### Tags
- \`tagIds\`: Replace all tags with new array
- \`primaryTagId\`: Set or update the primary tag (must be included in tagIds)

**Note**: Updating a project's name will regenerate its slug, which may affect URLs and integrations.
    `.trim(),
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: updateProjectRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Project updated successfully',
        content: {
          'application/json': {
            schema: updateProjectResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters or body',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/picture',
    operationId: 'postApiProjectsByIdPicture',
    tags: ['Projects'],
    summary: 'Upload a project picture',
    description:
      'Upload a project logo (jpeg/png/gif/webp, max 5MB). Requires Project:Update on an accountProject or organizationProject scope that matches the project id.',
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: uploadProjectPictureRequestSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Picture uploaded successfully',
        content: { 'application/json': { schema: uploadProjectPictureResponseSchema } },
      },
      400: {
        description: 'Invalid request body or file validation failed',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      404: {
        description: 'Project not found',
        content: { 'application/json': { schema: notFoundErrorResponseSchema } },
      },
      500: {
        description: 'Internal server error',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  /**
   * POST /api/projects/:id/sync/upload-url
   */
  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/sync/upload-url',
    operationId: 'postApiProjectsByIdSyncUploadUrl',
    tags: ['Projects'],
    summary: 'Request a direct-upload URL for a CDM import document',
    description: `
Mint a presigned URL to \`PUT\` a CDM import document to storage directly, so it does not
pass through this API's request body and its size limit. Start the import from it with
\`POST /api/projects/{id}/sync/jobs\` and \`source.uploadId\`.

Authorized like starting an import: \`ProjectSyncJob:update\`, a verified email and the
same MFA policy. The storage key is derived on the server from the project in \`scope\` and
a server-minted \`uploadId\`; the client never supplies a path. The URL commits to exactly
\`contentLength\` bytes of \`application/json\` (at most \`CDM_UPLOAD_MAX_BYTES\`, default
64 MiB) and expires after \`STORAGE_UPLOAD_URL_EXPIRY_SECONDS\` (default 5 minutes). Send the
returned \`headers\` verbatim with the \`PUT\`.
    `.trim(),
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: requestProjectSyncUploadUrlRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Upload URL issued',
        content: { 'application/json': { schema: requestProjectSyncUploadUrlResponseSchema } },
      },
      400: {
        description: 'Invalid content type, length, or scope',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      413: {
        description: '`contentLength` exceeds the maximum upload size (`CDM_UPLOAD_MAX_BYTES`)',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      500: {
        description: 'Internal server error',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/picture/upload-url',
    operationId: 'postApiProjectsByIdPictureUploadUrl',
    tags: ['Projects'],
    summary: 'Request a direct-upload URL for a project picture',
    description:
      'Mint a storage URL to PUT the bytes directly. Confirm with POST /api/projects/{id}/picture/confirm.',
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: requestProjectPictureUploadUrlRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Upload URL issued',
        content: { 'application/json': { schema: requestProjectPictureUploadUrlResponseSchema } },
      },
      400: {
        description: 'Invalid content type, extension, size, or scope',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      500: {
        description: 'Internal server error',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/projects/{id}/picture/confirm',
    operationId: 'postApiProjectsByIdPictureConfirm',
    tags: ['Projects'],
    summary: 'Record a completed direct upload of a project picture',
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: confirmProjectPictureUploadRequestSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Upload recorded; the project pictureUrl now points at it',
        content: { 'application/json': { schema: uploadProjectPictureResponseSchema } },
      },
      400: {
        description: 'No uploaded file found, or it exceeds the size policy',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      500: {
        description: 'Internal server error',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/projects/{id}/picture',
    operationId: 'deleteApiProjectsByIdPicture',
    tags: ['Projects'],
    summary: 'Clear a project picture',
    description:
      'Nulls picture_path and picture_url. Orphan blob cleanup is deferred. Requires Project:Update.',
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: clearProjectPictureRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Picture cleared',
        content: { 'application/json': { schema: updateProjectResponseSchema } },
      },
      400: {
        description: 'Invalid request',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      404: {
        description: 'Project not found',
        content: { 'application/json': { schema: notFoundErrorResponseSchema } },
      },
      500: {
        description: 'Internal server error',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  /**
   * PUT /api/projects/:id/exportable-api-key-secrets
   */
  registry.registerPath({
    method: 'put',
    path: '/api/projects/{id}/exportable-api-key-secrets',
    operationId: 'putApiProjectsByIdExportableApiKeySecrets',
    tags: ['Projects'],
    summary: 'Opt a project in or out of exportable API-key secrets',
    description: `
Turn the per-project opt-in for exportable API-key secrets on or off. Project scope only
(\`accountProject\` or \`organizationProject\`), and the project in the scope must be the one in the path.

Requires \`Project:SetExportableApiKeySecrets\`, held by the Owner and Admin roles and not by Dev
(extensible through groups), plus a verified email and the same MFA policy as other project writes.
Enabling fails with a configuration error while \`API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY\` is not
set; disabling never needs it. Each change writes one audit row on the project with the old and new
value. Setting the value the project already has changes nothing and writes no audit row. Nothing is
back-filled: keys that exist before the opt-in keep only their hash.
    `.trim(),
    request: {
      params: projectParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: setProjectExportableApiKeySecretsRequestSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'The project with its current value',
        content: {
          'application/json': { schema: setProjectExportableApiKeySecretsResponseSchema },
        },
      },
      400: {
        description: 'Invalid request, or a scope that is not a project scope for this project',
        content: { 'application/json': { schema: validationErrorResponseSchema } },
      },
      401: {
        description: 'Authentication required',
        content: { 'application/json': { schema: authenticationErrorResponseSchema } },
      },
      403: {
        description: 'Forbidden - Project:SetExportableApiKeySecrets required',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
      404: {
        description: 'Project not found',
        content: { 'application/json': { schema: notFoundErrorResponseSchema } },
      },
      500: {
        description:
          'Internal server error, including a missing API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY when enabling',
        content: { 'application/json': { schema: errorResponseSchema } },
      },
    },
  });

  /**
   * DELETE /api/projects/:id
   */
  registry.registerPath({
    method: 'delete',
    path: '/api/projects/{id}',
    operationId: 'deleteApiProjectsById',
    tags: ['Projects'],
    summary: 'Delete a project',
    description: `
Delete a project (soft delete by default).

### Scope
You must provide the parent scope context:
- \`scopeId\`: The UUID of the parent scope where the project exists
- \`tenant\`: The parent tenant type (\`account\` or \`organization\`)

### Deletion Type
- By default, projects are soft deleted (marked as deleted but retained in the database)
- Set \`hardDelete=true\` to permanently delete the project

**Warning**: 
- Deleting a project affects all nested resources (users, roles, groups, permissions)
- Hard deletion is irreversible and will cascade to all child resources
- Consider archiving or soft-deleting projects for audit and compliance purposes
- Soft-deleted projects can be restored if needed
    `.trim(),
    request: {
      params: projectParamsSchema,
      query: deleteProjectQuerySchema,
    },
    responses: {
      200: {
        description: 'Project deleted successfully',
        content: {
          'application/json': {
            schema: deleteProjectResponseSchema,
          },
        },
      },
      400: {
        description: 'Invalid request parameters',
        content: {
          'application/json': {
            schema: validationErrorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized - Authentication required',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden - insufficient permissions for this resource or scope',
        content: {
          'application/json': {
            schema: authenticationErrorResponseSchema,
          },
        },
      },
      404: {
        description: 'Project not found',
        content: {
          'application/json': {
            schema: notFoundErrorResponseSchema,
          },
        },
      },
      500: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });
}
