import {
  CDM_EXPORT_SECTIONS,
  CdmModeStrategy,
  ProjectSortableField,
  ProjectSyncJobSortableField,
  SortOrder,
} from '@grantjs/schema';

import { assertValidCdmExportSections } from '@/constants/cdm-export.constants';
import {
  CDM_ENTITY_COLLECTIONS,
  cdmDocumentHeaderFields,
  cdmEntityCollectionFields,
  cdmModeSchema,
  MODE_REPLACE_REQUIRES_CONFIRMATION,
} from '@/lib/cdm/cdm-document.schemas';
import { z } from '@/lib/zod-openapi.lib';
import {
  createSuccessResponseSchema,
  jsonSchema,
  listQuerySchema,
  scopeSchema,
  tenantSchema,
} from '@/rest/schemas/common.schemas';

/** OpenAPI-friendly wrapper for downloadable CDM JSON (payload, snapshot, export). */
export const cdmJsonArtifactSchema = jsonSchema.openapi({
  description:
    'CDM JSON document with the same logical shape as SyncProjectInput (version, mode, roles, users, optional resources, permissions, groups, tags).',
});

/**
 * What `GET .../sync/jobs/{jobId}/payload` answers for a job started **by reference** (ADR 0009):
 * a description of the document, never the document, which is unredacted and deleted when the
 * job ends.
 */
export const projectSyncJobPayloadByReferenceSchema = z.object({
  byReference: z.literal(true),
  sizeBytes: z.number().int().openapi({
    description: 'Size in bytes of the uploaded document, as the store reported it at start.',
  }),
});

/** The `/payload` 200 body: the CDM document for an inline job, the description above by reference. */
export const projectSyncJobPayloadResponseSchema = z.union([
  cdmJsonArtifactSchema,
  projectSyncJobPayloadByReferenceSchema,
]);

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  pictureUrl: z.string().nullable().optional(),
  primaryColor: z.string().nullable().optional(),
  showHelpPanel: z.boolean().nullable().optional(),
  exportableApiKeySecrets: z.boolean().openapi({
    description:
      'Whether the project keeps an exportable, encrypted copy of a project user API-key secret at create and rotate. Off by default; set with PUT /api/projects/{id}/exportable-api-key-secrets.',
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable(),
});

export const projectWithRelationsSchema = projectSchema.extend({
  roles: z.array(z.unknown()).optional(),
  groups: z.array(z.unknown()).optional(),
  permissions: z.array(z.unknown()).optional(),
  users: z.array(z.unknown()).optional(),
  tags: z.array(z.unknown()).optional(),
});

const projectRelationsEnum = z.enum(['roles', 'groups', 'permissions', 'users', 'tags']);

export const getProjectsQuerySchema = listQuerySchema.omit({ relations: true }).extend({
  scopeId: z.uuid('errors.validation.invalidScopeId'),
  tenant: tenantSchema,
  sortField: z
    .enum(Object.values(ProjectSortableField) as [ProjectSortableField, ...ProjectSortableField[]])
    .optional(),
  sortOrder: z.nativeEnum(SortOrder).optional(),
  tagIds: z
    .union([z.string(), z.array(z.string())])
    .transform((val) => {
      if (typeof val === 'string') {
        return val.split(',').map((v) => v.trim());
      }
      return val;
    })
    .optional(),
  relations: z
    .array(projectRelationsEnum)
    .optional()
    .openapi({
      description: 'Related entities to include in the response',
      example: ['roles', 'users', 'tags'],
    }),
});

export const getProjectsResponseSchema = createSuccessResponseSchema(
  z.object({
    items: z.array(projectWithRelationsSchema),
    totalCount: z.number(),
    hasNextPage: z.boolean(),
  })
);

export const createProjectRequestSchema = z.object({
  name: z
    .string()
    .min(1, 'errors.validation.nameRequired')
    .max(255, 'errors.validation.nameTooLong')
    .openapi({
      description: 'Name of the project',
      example: 'Mobile App',
    }),
  description: z.string().optional().openapi({
    description: 'Description of the project',
    example: 'iOS and Android mobile application',
  }),
  scope: scopeSchema,
  tagIds: z
    .array(z.string())
    .optional()
    .openapi({
      description: 'Array of tag IDs to assign to the project',
      example: ['123e4567-e89b-12d3-a456-426614174001'],
    }),
  primaryTagId: z.string().optional().openapi({
    description: 'Primary tag ID for the project',
    example: '123e4567-e89b-12d3-a456-426614174001',
  }),
});

export const createProjectResponseSchema = createSuccessResponseSchema(projectSchema);

export const updateProjectRequestSchema = z.object({
  scope: scopeSchema,
  name: z
    .string()
    .min(1, 'errors.validation.nameRequired')
    .max(255, 'errors.validation.nameTooLong')
    .optional()
    .openapi({
      description: 'Updated name of the project',
      example: 'Mobile App v2',
    }),
  description: z.string().optional().openapi({
    description: 'Updated description of the project',
    example: 'Next generation mobile application',
  }),
  tagIds: z
    .array(z.string())
    .optional()
    .openapi({
      description: 'Array of tag IDs to assign to the project',
      example: ['123e4567-e89b-12d3-a456-426614174001'],
    }),
  primaryTagId: z.string().optional().openapi({
    description: 'Primary tag ID for the project',
    example: '123e4567-e89b-12d3-a456-426614174001',
  }),
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional()
    .openapi({ description: 'Brand hex color (#RRGGBB). Null resets to Grant default.' }),
  showHelpPanel: z
    .boolean()
    .nullable()
    .optional()
    .openapi({ description: 'OAuth help panel visibility. Null resets to Grant default (shown).' }),
});

export const projectParamsSchema = z.object({
  id: z.uuid('errors.validation.invalidProjectId').openapi({
    description: 'UUID of the project',
    example: '123e4567-e89b-12d3-a456-426614174005',
    param: { in: 'path', name: 'id' },
  }),
});

export const updateProjectResponseSchema = createSuccessResponseSchema(projectSchema);

export const deleteProjectQuerySchema = z.object({
  scopeId: z.uuid('errors.validation.invalidScopeId'),
  tenant: tenantSchema,
  hardDelete: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
});

export const deleteProjectResponseSchema = createSuccessResponseSchema(projectSchema);

/**
 * Where a by-reference import's document is: an upload the caller made through
 * `POST /api/projects/:id/sync/upload-url` (ADR 0009).
 */
/** The hint is stored in an `integer` column; a larger value would be a 500, not a 400. */
const INT32_MAX = 2_147_483_647;

const startProjectSyncSourceSchema = z.object({
  uploadId: z.uuid('errors.validation.invalidUploadId').openapi({
    description: 'The `uploadId` returned by `POST /api/projects/{id}/sync/upload-url`.',
    example: '123e4567-e89b-12d3-a456-426614174077',
  }),
  entityCount: z.number().int().min(0).max(INT32_MAX).optional().openapi({
    description:
      'How many entities (roles, users, resources, permissions, groups, tags) the uploaded document holds. A hint, recorded for the job list and never trusted: the worker counts the document itself.',
  }),
});

const BY_REFERENCE_FORBIDS_INLINE = 'must be absent when `source` is present';
const INLINE_REQUIRES = 'is required when `source` is absent';

/**
 * Body for POST /api/projects/:id/sync/jobs.
 *
 * Enqueues an asynchronous CDM import job. The request
 * returns immediately with a job descriptor; clients poll the job resource
 * for status. Pass `id` to make the request idempotent — if an active
 * job already exists for the same `(project, id)` it is returned instead
 * of creating a new one.
 *
 * Two shapes, one endpoint. Inline (the default, unchanged) carries the whole document in
 * the body. By reference carries `source` and omits `version` and the entity arrays: the
 * document is the file the caller uploaded, and it is validated asynchronously by the worker,
 * so its schema and entity-count errors surface as a `FAILED` job rather than a 4xx here.
 */
export const startProjectSyncRequestSchema = z
  .object({
    scope: scopeSchema,
    ...cdmDocumentHeaderFields,
    // Optional here and required below when `source` is absent: a by-reference request
    // carries no document, only the `mode` it asks to apply under.
    version: cdmDocumentHeaderFields.version.optional(),
    ...cdmEntityCollectionFields,
    roles: cdmEntityCollectionFields.roles.optional(),
    users: cdmEntityCollectionFields.users.optional(),
    source: startProjectSyncSourceSchema.optional().openapi({
      description:
        'Import a document uploaded beforehand through `POST /api/projects/{id}/sync/upload-url` instead of sending it inline. When present, the entity arrays must be absent; `mode` is still required and must match the uploaded document.',
    }),
  })
  .superRefine((data, ctx) => {
    if (data.mode.strategy === CdmModeStrategy.Replace && data.mode.confirmDestructive !== true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: MODE_REPLACE_REQUIRES_CONFIRMATION,
      });
    }

    if (data.source) {
      for (const field of CDM_ENTITY_COLLECTIONS) {
        if (data[field] !== undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${field} ${BY_REFERENCE_FORBIDS_INLINE}`,
          });
        }
      }
      return;
    }

    for (const field of ['version', 'roles', 'users'] as const) {
      if (data[field] === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `${field} ${INLINE_REQUIRES}`,
        });
      }
    }
  });

/** Body for POST /api/projects/:id/sync/upload-url. */
export const requestProjectSyncUploadUrlRequestSchema = z.object({
  scope: scopeSchema,
  contentLength: z.number().int().positive().openapi({
    description:
      'Exact byte length of the CDM JSON file the client will PUT. The URL commits to it, and it may not exceed `CDM_UPLOAD_MAX_BYTES` (default 64 MiB).',
    example: 6291456,
  }),
  contentType: z.string().min(1).optional().openapi({
    description: 'Defaults to `application/json`, the only type accepted.',
    example: 'application/json',
  }),
});

export const requestProjectSyncUploadUrlResponseSchema = createSuccessResponseSchema(
  z.object({
    uploadId: z.string().openapi({
      description: 'Pass as `source.uploadId` to `POST /api/projects/{id}/sync/jobs`.',
    }),
    url: z.string(),
    method: z.string(),
    headers: z.array(z.object({ name: z.string(), value: z.string() })),
    expiresAt: z.string(),
  }),
  'Direct-upload URL issued for a CDM import document'
);

export const projectSyncJobParamsSchema = z.object({
  id: z.uuid('errors.validation.invalidProjectId').openapi({
    description: 'UUID of the project',
    example: '123e4567-e89b-12d3-a456-426614174005',
    param: { in: 'path', name: 'id' },
  }),
  jobId: z.uuid('errors.validation.invalidJobId').openapi({
    description: 'UUID of the project sync job',
    example: '123e4567-e89b-12d3-a456-426614174099',
    param: { in: 'path', name: 'jobId' },
  }),
});

export const projectSyncJobScopeQuerySchema = z.object({
  /**
   * Project sync jobs only operate against `accountProject` or `organizationProject`
   * scopes whose id is a composite `${parentId}:${projectId}` — so we accept any
   * non-empty string here and let the handler enforce the precise format.
   */
  scopeId: z.string().min(1, 'errors.validation.invalidScopeId'),
  tenant: tenantSchema,
});

const CDM_EXPORT_SECTION_IDS = new Set<string>(CDM_EXPORT_SECTIONS);

/**
 * When a client mistakenly iterates a section name string for `append('sections', …)`,
 * the query becomes repeated single-character values. Collapse those back into one
 * token when they spell a known CDM section id.
 */
function normalizeCdmExportSectionsQueryInput(val: unknown): unknown {
  if (val === undefined || val === '') return val;
  if (!Array.isArray(val)) return val;
  const strings = val.filter((x): x is string => typeof x === 'string');
  if (strings.length < 2) return val;
  if (!strings.every((s) => s.length === 1)) return val;
  const merged = strings.join('');
  return CDM_EXPORT_SECTION_IDS.has(merged) ? merged : val;
}

/**
 * Body for POST /api/projects/:id/sync/jobs/export — enqueue async CDM export.
 */
export const startProjectExportJobRequestSchema = z
  .object({
    scope: scopeSchema,
    version: z.number().int().openapi({ example: 1 }),
    jobName: z.string().min(1).optional().nullable().openapi({
      description: 'Optional idempotency key; same as GraphQL `StartProjectExportInput.jobName`.',
    }),
    sections: z
      .preprocess(
        normalizeCdmExportSectionsQueryInput,
        z.union([z.string(), z.array(z.string())]).optional()
      )
      .transform((val) => {
        if (val === undefined || val === '') return undefined;
        if (typeof val === 'string') {
          return val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        }
        return val.map((s) => s.trim()).filter(Boolean);
      })
      .optional()
      .openapi({
        description:
          'CDM slices to include. Omit or empty for full export. Keep `permissions` paired with `resources`.',
        example: ['roles', 'users'],
      }),
    includeUserApiKeys: z.boolean().optional().openapi({
      description:
        'When users are exported, include `users[].apiKeys` rows (identity only). Default true when omitted.',
    }),
    includeUserEmails: z.boolean().optional().openapi({
      description:
        'Opt-in, default false. When users are exported, a user who has an Email sign-in method is written as `key: { value: <address>, findBy: "email" }`, so an import on another instance can rebuild the identity. The file then contains personal data (email addresses): treat it like a credential export. Needs no permission beyond the export itself.',
    }),
    includePasswordHashes: z.boolean().optional().openapi({
      description:
        'Opt-in, default false; requires `includeUserEmails`. Writes the project password hash of each exported email user as `password: { algorithm, hash }`, the shape an import accepts. The file then contains secrets-equivalent hashes: treat it like a credential export. Requires the `ProjectUser:ExportCredentials` permission (refused with 403 otherwise, nothing is dropped silently), writes an audit row with counts only, and the finished job can only be downloaded by a caller who holds that permission.',
    }),
    mode: cdmModeSchema.optional().openapi({
      description:
        'Re-import defaults embedded in the exported CDM `mode` block; does not affect export execution.',
    }),
  })
  .superRefine((data, ctx) => {
    const sections = data.sections;
    if (sections == null || sections.length === 0) return;
    try {
      assertValidCdmExportSections(sections);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message,
      });
    }
  })
  .superRefine((data, ctx) => {
    if (data.includePasswordHashes === true && data.includeUserEmails !== true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['includePasswordHashes'],
        message: 'includePasswordHashes requires includeUserEmails',
      });
    }
  });

/**
 * Query for legacy tests of export `sections` query parsing (standalone GET export removed).
 * sync-job endpoints; `version` defaults to 1 — the only supported version
 * — so existing callers can omit it.
 */
export const exportProjectPermissionsQuerySchema = z.object({
  scopeId: z.string().min(1, 'errors.validation.invalidScopeId'),
  tenant: tenantSchema,
  version: z
    .union([z.string(), z.number()])
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return undefined;
      return typeof val === 'string' ? parseInt(val, 10) : val;
    })
    .pipe(z.number().int().min(1).optional()),
  /**
   * CDM slices to include. Repeat `sections=` or use a comma-separated value.
   * Omit or leave empty for a full export (same as sync rollback snapshot).
   * Keep `permissions` paired with `resources` for complete references.
   */
  sections: z
    .preprocess(
      normalizeCdmExportSectionsQueryInput,
      z.union([z.string(), z.array(z.string())]).optional()
    )
    .transform((val) => {
      if (val === undefined || val === '') return undefined;
      if (typeof val === 'string') {
        return val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      return val.map((s) => s.trim()).filter(Boolean);
    })
    .openapi({
      description:
        'CDM slices to include (repeat `sections` query param or comma-separated). Omit or empty = full export. A partial export is self-contained: it also carries the entries the selected sections reference (a roles export lists the permissions, resources, groups and tags its roles use), so it imports into an empty project.',
      example: 'roles,users',
    }),
  /**
   * When `users` is included, whether to emit CDM-managed project user API key
   * rows (identity only; never secrets). Omit or `true` = include; `false` =
   * omit keys while still exporting user assignments. Ignored when `users` is not exported.
   */
  includeUserApiKeys: z
    .preprocess((val: unknown) => {
      if (val === undefined || val === null || val === '') return undefined;
      const v = Array.isArray(val) ? val[0] : val;
      if (typeof v === 'boolean') return v;
      if (typeof v === 'number') return v !== 0;
      const s = String(v).trim().toLowerCase();
      if (s === 'true' || s === '1' || s === 'yes') return true;
      if (s === 'false' || s === '0' || s === 'no') return false;
      return val;
    }, z.boolean().optional())
    .openapi({
      description:
        'Include project user API keys in `users[].apiKeys` when the `users` section is exported. Default true.',
      example: true,
    }),
});

const syncProjectResultSchema = z.object({
  projectId: z.string(),
  importId: z.string().nullable(),
  rolesCreated: z.number(),
  groupsCreated: z.number(),
  roleGroupsLinked: z.number(),
  groupPermissionsLinked: z.number(),
  projectRolesLinked: z.number(),
  projectGroupsLinked: z.number(),
  projectPermissionsLinked: z.number(),
  projectResourcesLinked: z.number(),
  projectUsersEnsured: z.number(),
  usersCreated: z.number(),
  userRolesAssigned: z.number(),
  projectUserApiKeysCreated: z.number(),
  projectUserApiKeysUnchanged: z.number().openapi({
    description:
      'CDM-managed project-user API keys whose externalKey and secret fingerprint already matched on replace.',
  }),
  projectUserApiKeysRotated: z.number().openapi({
    description:
      'Existing CDM-managed project-user API keys whose secret changed (or had no fingerprint yet).',
  }),
  projectUserApiKeysDeleted: z.number().openapi({
    description:
      'CDM-managed project-user API keys present before replace and missing from the document.',
  }),
  projectUserApiKeysSkippedNoSecret: z.number().openapi({
    description:
      'Document API keys without a clientSecret (an export never carries one) that matched no key of the importing project by key or clientId, so none was created. A matched key is left as it is and counted in projectUserApiKeysUnchanged.',
  }),
  passwordsImported: z.number().openapi({
    description:
      "Users whose `password` hash was stored as the importing project's credential for the first time.",
  }),
  passwordsUpdated: z.number().openapi({
    description:
      'Users whose project credential was replaced because an earlier import of this project had stored a different hash.',
  }),
  passwordsUnchanged: z.number().openapi({
    description:
      'Users whose project credential, stored by an earlier import of this project, already equalled the hash in the document.',
  }),
  passwordsSkippedExisting: z.number().openapi({
    description:
      'Users whose project credential was not written because the person owns it: it was set or reset in Grant, not imported.',
  }),
  usersSkippedTombstoned: z.number().openapi({
    description:
      'Document users not created because the person deleted this imported identity; their membership, credential and API keys were not written either.',
  }),
  usersKeyedFromUnknownId: z.number().openapi({
    description:
      'Document users that named a Grant user id (findBy id) no user on this instance has, imported instead as keyed users under the same value: created by the first import, reused by later ones.',
  }),
  usersSkippedLegacyExportEntry: z.number().openapi({
    description:
      'Document users skipped because they are bare duplicate entries written by Grant 1.32.0 and earlier (generated cdm-user- key, metadata.grantUserId, no roles, groups, permissions, API keys or password). No user, marker or membership is written for them.',
  }),
  catalogRowsBoundBySlug: z.number().openapi({
    description:
      'Catalog snapshot rows (resources and permissions) bound by slug (and action and condition, for a permission) because their Grant id names nothing on this instance, as when the document comes from another instance. Nothing is created for them.',
  }),
  usersRenamed: z.number().openapi({
    deprecated: true,
    description:
      "Deprecated, always 0. An import no longer changes a user's global name: it seeds the name only when it creates the user, and the document's name goes to the project display name (projectDisplayNamesUpdated).",
  }),
  projectDisplayNamesUpdated: z.number().openapi({
    description:
      "Project memberships whose display name was set to the document's name for that user, because it differed from the stored one. A user keeps one display name per project; the global name is not touched.",
  }),
  tagsCreated: z.number(),
  projectTagsLinked: z.number(),
  roleTagsLinked: z.number(),
  groupTagsLinked: z.number(),
  userTagsLinked: z.number(),
  resourcesCreated: z.number(),
  permissionsCreated: z.number(),
  rolesUpdated: z.number().openapi({
    description:
      'Roles a merge matched by key (or adopted from a row made outside CDM) and rewrote in place instead of creating a second one. Only a row whose name, description or metadata differed is counted and written.',
  }),
  groupsUpdated: z.number().openapi({
    description: 'Groups matched by key and updated in place. Counted like rolesUpdated.',
  }),
  tagsUpdated: z.number().openapi({
    description: 'Tags matched by key and updated in place. Counted like rolesUpdated.',
  }),
  resourcesUpdated: z.number().openapi({
    description: 'Custom resources matched by key and updated in place. Counted like rolesUpdated.',
  }),
  permissionsUpdated: z.number().openapi({
    description:
      'Custom permissions matched by key and updated in place. Counted like rolesUpdated.',
  }),
  projectUserApiKeysUpdated: z.number().openapi({
    description:
      'Project-user API keys matched by externalKey in a merge whose import metadata was rewritten. The secret, name, description and expiry are not changed by this (see projectUserApiKeysRotated for a secret).',
  }),
  warnings: z.array(z.string()),
});

const projectSyncJobStatusEnum = z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']);

const projectSyncJobOperationEnum = z.enum(['IMPORT', 'EXPORT']);

export const projectSyncJobSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  status: projectSyncJobStatusEnum,
  cdmVersion: z.number().int(),
  jobName: z.string().nullable(),
  operation: projectSyncJobOperationEnum,
  modeStrategy: z.enum(['merge', 'replace']).nullable(),
  result: syncProjectResultSchema.nullable(),
  warnings: z.array(z.string()),
  errorMessage: z.string().nullable(),
  enqueuedAt: z.string(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  hasSnapshot: z.boolean().openapi({
    description:
      'Whether a CDM JSON snapshot exists on this job (pre-import rollback for IMPORT; generated export artifact for EXPORT when completed).',
  }),
  snapshotTakenAt: z.string().nullable().openapi({
    description:
      'ISO timestamp when the snapshot was captured (imports) or when the export artifact was written (exports).',
  }),
  snapshotSizeBytes: z.number().int().nullable().openapi({
    description: 'Serialized snapshot JSON size in bytes, if a snapshot exists.',
  }),
});

export const projectSyncJobResponseSchema = createSuccessResponseSchema(projectSyncJobSchema);

/**
 * Query for listing project sync jobs.
 * Reuses the standard pagination/search shape and adds a status filter and the
 * scope query params shared with the single-job endpoint.
 */
export const listProjectSyncJobsQuerySchema = listQuerySchema
  .omit({ relations: true, ids: true })
  .extend({
    scopeId: z.string().min(1, 'errors.validation.invalidScopeId'),
    tenant: tenantSchema,
    sortField: z
      .enum(
        Object.values(ProjectSyncJobSortableField) as [
          ProjectSyncJobSortableField,
          ...ProjectSyncJobSortableField[],
        ]
      )
      .optional(),
    sortOrder: z.nativeEnum(SortOrder).optional(),
    status: z.enum(['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED']).optional().openapi({
      description: 'Filter by lifecycle status',
      example: 'PENDING',
    }),
  });

export const listProjectSyncJobsResponseSchema = createSuccessResponseSchema(
  z.object({
    jobs: z.array(projectSyncJobSchema),
    totalCount: z.number(),
    hasNextPage: z.boolean(),
  })
);

export const uploadProjectPictureRequestSchema = z.object({
  scope: scopeSchema,
  file: z.string().min(1, 'errors.validation.fileRequired'),
  filename: z.string().min(1, 'errors.validation.filenameRequired'),
  contentType: z.string().min(1, 'errors.validation.contentTypeRequired'),
});

export const uploadProjectPictureResponseSchema = createSuccessResponseSchema(
  z.object({
    url: z.string(),
    path: z.string(),
  }),
  'Successfully uploaded project picture'
);

export const requestProjectPictureUploadUrlRequestSchema = z.object({
  scope: scopeSchema,
  filename: z.string().min(1, 'errors.validation.filenameRequired'),
  contentType: z.string().min(1, 'errors.validation.contentTypeRequired'),
  contentLength: z.number().int().positive(),
});

export const requestProjectPictureUploadUrlResponseSchema = createSuccessResponseSchema(
  z.object({
    url: z.string(),
    method: z.string(),
    headers: z.array(z.object({ name: z.string(), value: z.string() })),
    expiresAt: z.string(),
  }),
  'Direct-upload URL issued for a project picture'
);

export const confirmProjectPictureUploadRequestSchema = z.object({
  scope: scopeSchema,
  filename: z.string().min(1, 'errors.validation.filenameRequired'),
});

export const clearProjectPictureRequestSchema = z.object({
  scope: scopeSchema,
});

export const setProjectExportableApiKeySecretsRequestSchema = z.object({
  scope: scopeSchema.openapi({
    description:
      'The authorized project scope: accountProject or organizationProject, whose id names the same project as the path.',
  }),
  enabled: z.boolean().openapi({
    description:
      'true opts the project in; false opts it out and deletes every exportable copy the project holds. The value the project already has changes nothing and is not audited.',
  }),
});

export const setProjectExportableApiKeySecretsResponseSchema =
  createSuccessResponseSchema(projectSchema);
