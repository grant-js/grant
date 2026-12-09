# CDM (canonical data model) extension contract

Registry and entity implementations for project CDM import/export. Orchestrators
(`ProjectImportService`, `ProjectExportService`) iterate `ICdmEntityHandler[]`
from `createDefaultCdmEntities` in [`registry.ts`](registry.ts).

**Naming:** In Grant, **Handler** means `apps/api/src/handlers` (transport). CDM
implementations are **`*CdmEntity`** classes under [`entities/`](entities/) — not
transport handlers.

## Layout

| Concern                | Location                                                               |
| ---------------------- | ---------------------------------------------------------------------- |
| Port                   | `packages/@grantjs/core/src/ports/services/cdm-entity-handler.port.ts` |
| Registry               | `apps/api/src/lib/cdm/registry.ts` (`createDefaultCdmEntities`)        |
| Entity implementations | `apps/api/src/lib/cdm/entities/*.cdm-entity.ts`                        |
| Helpers                | `apps/api/src/lib/cdm/*.lib.ts`                                        |
| Zod (shared)           | `apps/api/src/services/cdm.schemas.ts`                                 |
| Import orchestrator    | `apps/api/src/services/project-import.service.ts`                      |
| Export orchestrator    | `apps/api/src/services/project-export.service.ts`                      |
| Worker                 | `apps/api/src/jobs/project-sync.job.ts`                                |

## Add a new CDM entity

1. Extend `SyncProjectInput` in `@grantjs/schema`; run `pnpm --filter @grantjs/schema generate`.
2. Add `entities/<entity>.cdm-entity.ts` implementing `ICdmEntityHandler` (`handlerKind`, `inputKey`, `order`, `validateInput`, `collectPermissionRefs`, `teardown`, `apply`, `export`).
3. Register in `createDefaultCdmEntities` sorted by `order`.
4. Add zod rules to `services/cdm.schemas.ts` when validation is shared.
5. Tests: `tests/unit/lib/cdm/<entity>.cdm-entity.test.ts`, extend `cdm-handler-registry.test.ts` and `cdm-round-trip.integration.test.ts`.

See `docs/core-concepts/cdm-import-export.md` for operator flows and metadata (`cdmImport` / `cdmSource`).

## Identity contract

CDM is for porting a project's auth graph between Grant instances. `externalKey` is
opaque and unique within the document. Grant ids live in metadata for traceability.

```
metadata.cdmImport = { projectId, kind, externalKey }
metadata.cdmSource = { ...importer JSON }
```

The Grant ids an export writes next to each row (`grantRoleId`, `grantGroupId`, `grantTagId`,
`grantResourceId`, `grantPermissionId`, `grantUserId`: `CDM_EXPORT_TRACE_KEYS`) are traces and are **not
stored**: `expandCdmSyncInput` runs every document `metadata` through `stripCdmExportTraces`, the one
place that drops them (top level only; `null` when nothing else was there). Catalog snapshot rows of
`resources[]` / `permissions[]` keep theirs in the expanded input, because the binding below reads them;
they are bound, never written. A first merge of a project's own export therefore rewrites no row (it used
to write the ids into every `cdmSource`). Rows an older import stored traces on are rewritten once.

`handlerKind` on the port matches `metadata.cdmImport.kind` for teardown lookup.

## Replace-import pivot sweep

> **Two meanings of "tombstone" in this directory.** Below, a _tombstone_ is the soft-delete
> (`deleted_at`) a replace import applies to CDM-managed rows. A _deletion tombstone_ is a row
> of `cdm_import_tombstones`: the fingerprint of an import key whose identity the person deleted
> themselves, which the import then does not create again (see "Deletion tombstones" below).
> They share no code.

Replace mode tombstones CDM-managed **entities** (`metadata.cdmImport` for the
project). When an entity row is soft-deleted, **every live pivot pointing at that
id must be soft-deleted too** — including pivots on non-CDM entities (for example
`project_app_tags` on manually created apps still referencing a removed CDM tag).

Bulk helpers live on `ProjectImportRepository`:

| Teardown trigger              | Pivot tables swept                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CDM tags                      | `project_tags`, `role_tags`, `group_tags`, `user_tags`, `project_app_tags`, `permission_tags`, `resource_tags`                                                |
| CDM permissions               | `project_permissions`, `group_permissions`, `permission_tags`, `role_permissions`, `user_permissions`, `project_user_permissions`, `project_role_permissions` |
| CDM roles (`deleteCdmRole`)   | `role_permissions`, `project_role_permissions`                                                                                                                |
| CDM groups (`deleteCdmGroup`) | `user_groups`, `project_user_groups`                                                                                                                          |

Pivot soft-deletes use microsecond-staggered timestamps where the table has a
unique index on `deleted_at`. Non-CDM entities themselves are never removed;
only their attachments to tombstoned CDM rows are cleared.

## Permission refs

The orchestrator deduplicates refs from all entities, then resolves in one pass before
`apply`. Resolution order: `permissionKey` → `permissionId` → `(resourceSlug, action)`.

## Expand → apply mapping (v1)

`expandCdmSyncInput` projects the public document into handler slices:

| Document            | Internal slice                           | Persisted as                                   |
| ------------------- | ---------------------------------------- | ---------------------------------------------- |
| `users.permissions` | `userAssignments[].directPermissionRefs` | `user_permissions`, `project_user_permissions` |
| `users.groups`      | `userAssignments[].directGroupKeys`      | `user_groups`, `project_user_groups`           |
| `users.roles`       | `userAssignments[].roleTemplateKeys`     | `user_roles` (unique pairs; see below)         |
| `roles.permissions` | `roleTemplates[].permissionRefs`         | `role_permissions` or group path               |
| `roles.groups`      | `roleTemplates[].documentGroups`         | `role_groups`, `group_permissions`             |

A document group is created once, by `ensureCdmDocumentGroup` (`cdm-document-group.lib.ts`), on its
first reference: from `roles.groups` (role-template handler, order 10) or, when no role names it,
from `users.groups`. Same path for both: `CdmEntityBuilder.createDocumentGroup` writes the group
under the **document group key** with its name, description, own permissions, `searchable` and
`metadata`; its `tags` are linked as `group_tags` (`primaryTag` marked primary) and must appear in
the `tags` section. A later reference gets the same row (`produced.groupIdsByKey`).

A role template may have an empty `permissionRefs` list (a pure label role): the role is created with
no permission links and exported back with an empty `permissions` list.
The same holds on the group path (`roles[].groups` set, those groups carrying no permissions):
`validateInput` accepts the empty list and the role and its groups are created with no permission links.

### Role groups

`expandCdmSyncInput` refuses a `roles[].groups` key with no `groups[]` entry (`ValidationError`,
`roles[i].groups[j]`), before any write. The role-template handler then, per role: creates each named group
through `ensureCdmDocumentGroup` (a group two roles name is created once), creates the role with
`createRoleWithDirectPermissions` using only the permissions **no group of the role carries**
(compared by resolved permission id), and links each group with `role_groups`. It does not use
`CdmEntityBuilder.createRoleWithGroup`, which keys the paired group by the role's key and cannot take a
group key; that primitive is no longer called by an import (`cdm-entity-builder.ts` is unchanged).

Export: `ProjectExportRepository.getLiveGroupIdsByRoleIds` returns every live `role_groups` link to a live group
linked to the project (`project_groups`); `RoleTemplateCdmEntity.export` fills `linkedGrantGroups`,
sorted by group key, and the assembler writes each group once with `metadata: { ...cdmSource, grantGroupId }`.
The role's own `metadata.grantGroupId` is written only when it has exactly one group.

## One key per entity in an export

`cdmExportKey` (`cdm-export-key.lib.ts`) is the single rule for the key of a tag, resource, permission,
role or group: the importer key in `metadata.cdmImport.externalKey` when the marker is for this project
and this kind, else `buildExternalKey(kind, grantId)`. The generated key is built from the kind and the
Grant id alone, never from a mutable field. Every place that writes a key or a reference uses it:
the five section handlers, the role, group and user permission refs, the `tags` lists of every
section (`cdmTagKeyById` maps a project's tags once; `mapOwnerIdToExportedTagFields` reads that map
for `resource_tags` / `permission_tags`) and `permissions[].resource`. Users keep their own rule below.
Two rows that carry the same importer key (projects merged before merge matched by key can hold
several) export the same key; `validateSyncInput` refuses such a document, as it does for roles. A merge no
longer makes more (see "Merge by key"), and matches the oldest one when it meets them.

`users.roles` listings are **not** collapsed at expand. Apply writes each unique
`(user, role)` pair once (`addUserRolesForCdmImport`) and still increments
`userRolesAssigned` **per listing**, including duplicates. HTTP `addUserRole` is
unchanged. Import-only existence loads (`getUsers` / `getRoles` / `getGroups` /
`getPermissions` / `getResources`) use `unboundedList` so a batch larger than
`PAGINATION_MAX_PAGE_SIZE` still resolves. `CdmEntityBuilder` pivot memos are
cleared at the start of each `importProjectCdm`.

`users[].apiKeys` are classified on **replace** by importer `externalKey` plus an
HMAC-SHA256 fingerprint stored on `metadata.cdmImport.secretFingerprint`. Hash
prep (`withHashedCdmApiKeySecrets`) bcrypts **create + rotate only**. Unchanged
keys are kept (no bcrypt). Rotate updates the stored hash in place (stable
`api_keys.id` / `clientId`). Keys without `externalKey` still tear down and
recreate. Merge still creates. Replace fails closed if the same `externalKey`
already exists on more than one CDM key. The worker logs `hashPrepSeconds` and
`secretCount` only — never secrets, hashes, or fingerprints. HTTP `createApiKey`
stays sequential. Key teardown is a no-op; apply owns the set-diff inside the
same import transaction. The HMAC key is resolver-backed
(`CDM_API_KEY_FINGERPRINT_HMAC_SECRET`); empty stays rotate-all.

A key without `clientSecret` (an export writes `null`) is never hashed or
created: the project's key that matches by `externalKey`, else `clientId`, is
kept (`projectUserApiKeysUnchanged`, and excluded from the replace set-diff so it
is not deleted); a key with no match is counted in
`projectUserApiKeysSkippedNoSecret`. Hash prep and apply number document keys
the same way (every key, with or without a secret), so anonymous classify keys
line up.

## Merge by key

Apply no longer creates a row its key already names in the project. The lookup is
`matchCdmRowsByKey` (`cdm-key-match.lib.ts`), one batched query per kind
(`ProjectImportRepository.listCdmKeyedRows` for the marker, `listUnmarkedProjectRows` for adoption):

- **By marker.** The live row linked to the project (`project_roles`, `project_groups`, `project_tags`,
  `project_resources`, `project_permissions`) with `metadata.cdmImport` = this project, this kind, this key.
  Several rows with one key: the oldest (`created_at`, then id) matches, the rest stay, nothing is deleted,
  and one warning per kind says how many (`<kind>: N duplicate row(s) for M key(s) ...`, never a key, name or id).
- **By adoption** (roles, groups, tags only). Else a live row of the project with **no** `cdmImport` marker
  whose `buildExternalKey(kind, id)` is the key. Looked up only when a key starts with `cdm-<kind>-`.
  Resources and permissions do not adopt: a row made outside CDM is a catalog snapshot and binds (see "Catalog
  snapshot rows and permission references").

What a match gets (merge and replace alike; in a replace, teardown has already removed every marked row, so
only adopted rows can match):

| Kind       | Update through                                                                                                                                      | Links added (never removed)                          |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| tag        | `TagService.updateTag`                                                                                                                              | (`project_tags` row is the match condition)          |
| resource   | `ResourceService.updateResource`                                                                                                                    | tags (`syncTagPivots`, in `ProjectImportService`)    |
| permission | `PermissionService.updatePermission`                                                                                                                | tags (`syncTagPivots`, in `ProjectImportService`)    |
| role       | `RoleService.updateRole` (`CdmMergeSupport.updateRole`)                                                                                             | direct permissions, `role_groups`, tags              |
| group      | `GroupService.updateGroup` (`CdmMergeSupport.updateGroup`)                                                                                          | permissions, tags (both in `ensureCdmDocumentGroup`) |
| API key    | none for name/description/expiry; pivot metadata through `updateCdmProjectUserApiKeyMetadata`; secret kept or rotated by `classifyCdmApiKeyReplace` |                                                      |

`CdmEntityBuilder` only creates, so the link additions the builder has no primitive for live in
`CdmMergeSupport` (`cdm-merge-links.lib.ts`): it reads what the row has, adds what is missing, and has no
remove method. **A merge is additive**; replace is what makes a project match the document. A row is written
only when its name, description or metadata differ (`isSameJson`), and only then counted in `…Updated`.
`buildMatchedCdmMetadata` writes the marker (this is what adopts a row), replaces `cdmSource` with the
document's metadata and `searchable`, and keeps top-level keys set outside CDM.

Tag pivots go through `syncTagPivots`: add the missing ones, move the primary flag (the owner has one
primary: when the document names one, another primary pivot of the owner loses the flag), never unlink. Users'
tags use it too: before, a merge threw `ConflictError` for a user that already had the tag. A user's pivots are
global (`user_tags` has no project), so the import hands `syncTagPivots` only the pivots of the importing
project's tags (its `project_tags` plus the document's): it never reads or writes the primary flag on another
project's tag.

**`mode.onConflict`** is read once, by `cdmConflictAction` / `resolveCdmConflict`, into
`CdmApplyContext.onConflict`: `update` (also omitted/null) rewrites, `skip` leaves the matched row alone and
records its id in `CdmApplyContext.skippedRowIds` (the tag-pivot step reads it), `fail` throws a
`ValidationError` naming the position. A replace always reads it as `update`. Users are not matched by this.

**Rollback.** A rollback snapshot is a replayable export (`project-sync.job.ts` captures it before the import
and never reads it back); replaying it is a new import chosen by the operator. Nothing in the job changed.
Replay as merge now updates in place instead of copying every row; replay as replace adopts the rows made
outside CDM instead of copying them.

## User identity paths

`UserProvisionCdmEntity.apply` resolves each `users[]` entry through one of three paths:

| `findBy`        | Resolution                                                                                                                                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | No provisioning entry: the value is an existing user id; the assignment step attaches it (no marker).                                                                                                                             |
| `email`         | Email authentication method of a live user first (a deleted account's method is not an identity), then the key lookup, else create unless a deletion tombstone covers the key.                                                    |
| `key` (default) | `findUserIdByCdmImport` (global marker, then the live membership row's), else the optional `key.grantUserId` match, else create unless a deletion tombstone covers the key. The match rule is the pure `grant-user-match.lib.ts`. |

The `key.grantUserId` match records the named user as the key's user without creating one and without touching the global user's metadata; the assignment step writes the marker on the membership row. Every refusal is a `ValidationError` naming the document position only (a key can be an address). `findLiveUserCdmMarkers` is the one read behind the rule and returns nothing for a missing or soft-deleted user.

## Deletion tombstones

`UserService.deleteUser` records one `cdm_import_tombstones` row per project when a person deletes
**themselves** and their identity carries an import key (`cdm-import-tombstone.lib.ts` holds the
three decisions as pure functions: which keys, whether to write, whether to create; the key is
hashed with `fingerprintCdmExternalKey`, never stored). `UserProvisionCdmEntity.apply` reads the
tombstones once per import and skips an identity only at the two places it would **create** one;
a key that resolves to a live identity (marker, e-mail method of a live user, `grantUserId` match)
is never blocked. A skipped key is put on `ctx.skippedUserKeys` and counted in
`usersSkippedTombstoned`; the assignment, API-key and password steps drop it without error.
Nothing in this path logs, returns or embeds a key: positions and counts only.

## Unknown `findBy: id` users

An export names a user without the project's marker by Grant user id. `ProjectImportService.keyUnknownUserIds`
runs once before `expandCdmSyncInput`: one `ProjectImportRepository.classifyUserIds` query (columns `id` and
`deleted_at` only) sorts the document's `findBy: id` values. A live id is left alone. An id with no row is
rewritten to `findBy: key` under the same value on a **copy** of the input (the caller's object is never
mutated), so the keyed path in `UserProvisionCdmEntity` creates the user once and finds it again through its
marker; `usersKeyedFromUnknownId` counts these and one aggregated warning reports the count. A soft-deleted id,
or an unknown id that a `findBy: key` entry shares by value, is a `ValidationError` naming the position only.
Nothing here logs or returns an id.

## Exports from Grant 1.32 and earlier

Those exports carry, for every user an import created, a bare duplicate entry next to the real one (the
provisioned-user export keyed it with `buildExternalKey('user', …)`, the assignment export with the importer key,
so the assembler never merged them). `isLegacyExportUserEntry` (`legacy-user-entry.lib.ts`) matches an entry only
when ALL hold: a `cdm-user-` plus 16 hex characters key with `findBy` `key` or absent; a string
`metadata.grantUserId`; no roles, groups, direct permissions, tags or primary tag; no API keys and no password. `applyProjectCdmImport`
picks those positions from the original input, runs `keyUnknownUserIds` (its errors keep naming the caller's
positions; a legacy entry is `findBy: key`, so it never touches it), then removes them from the copy before
`expandCdmSyncInput`. A skipped entry writes no user, marker, membership or tag and logs nothing; users are
referenced only by their own entry, so no API key or password refers to it. `usersSkippedLegacyExportEntry` counts
them and one warning reports the count, never a key. A new-format export can match only for a user that had no
import key and no assignments, who would get no membership anyway. Before this the import created each entry as an
orphan global user with a project marker and one "no roleTemplateKeys" warning.

## Project display names

`UserProvisionCdmEntity` records the trimmed `name` of every provisioned user (created, reused or
matched) in `ctx.produced.userNamesByKey`. `UserAssignmentCdmEntity.syncProjectDisplayName` then
sets the membership's `project_users.display_name` to it when it differs, through
`IProjectUserService.updateProjectUserProfile` (the one write path: an audit row; events such as
`project.user_profile_updated` are suppressed during an import). In project scope `User.name` is
`displayName ?? users.name`, so each project keeps its own name for a person and the global
name is untouched, for a shared user too. A blank name is written as `null`, never `''`; a name
longer than 255 characters (the column size) fails the import in `validateInput`, as `users.name`
already does, and is never truncated. The write rebuilds the search document, so the import's
own sync is skipped for that user. The count is `projectDisplayNamesUpdated`. **An operator's or
self-service edit of the project display name is overwritten by the next replace import.**

## User names on re-import

The document's `name` never reaches the global `users.name`. `createUser` gets the name a
first-time sign-up would (`lib/sign-up-name.lib.ts`: the address before `@` for `findBy: email`,
`User` for `findBy: key`; the column is `NOT NULL`). A reused or matched user is never renamed,
including one an earlier import of this project created: the person may since have been invited,
signed up, claimed the identity or renamed themselves, and the name is theirs. The document's name
reaches the project through `display_name` (above), and `ProjectExportRepository.getProjectCdmProvisionedUsers`
exports `coalesce(display_name, users.name)`, so an export gives it back. A claim gives the person
the sign-up name of the path they claim through (`AuthHandler.takeSignUpNameOnClaim`).
An **assigned** user's `name` is the same `coalesce(display_name, users.name)`, read in
`getProjectUsersWithRoleIds` and written by `assembleExportedSyncProjectInput` (the key or id only when
the name is blank), so a user rewritten from an unknown `findBy: id` gets the person's name on re-import.
`SyncProjectResult.usersRenamed` is deprecated and always 0.

Synthetic per-user roles are **not** generated. Legacy `synthetic:role:user:*` keys in
`users.roles` are stripped during expand with a warning on the import result.

## One user key in an export

`resolveCdmUserImporterKey` (`cdm-export-key.lib.ts`) is the single rule for the key of a user an
export names: the `cdmImport` marker (`kind: 'user'`, this project) on the **membership row**
first, then the global user's. `ProjectExportRepository.getProjectUserImporterKeys` applies it to
every live member and every live user the project's import created; the assignment and API-key
exports read that map, and the provisioned-user export applies the same function to its rows
(`getProjectCdmProvisionedUsers` returns both metadata objects), falling back to a generated
`buildExternalKey('user', …)` only when no importer key exists. A user matched by e-mail or
`grantUserId` has only the membership marker, so without it the export wrote `findBy: id`.

Provisioned rows carry `userId` and assignments carry `exportUserId` (export-only). The assembler
drops a provisioned user whose id an assignment already exports, **by id, not by key**: an
assignment is keyed or by id, so the key never identified the same user on both sides, and a
bare duplicate then re-imported as a new user every cycle. Every export read of users
(`getProjectUsersWithRoleIds`, `getProjectUserApiKeysForCdmExport`, `getProjectUserImporterKeys`,
`getProjectCdmProvisionedUsers`) excludes `users.deleted_at IS NOT NULL`: import refuses a deleted id.

## Permission metadata

`expandCdmSyncInput` does not copy a permission's `groups`, `tags` or `primaryTag` into
`metadata`; the pivots are their only source. `assembleExportedSyncProjectInput` no longer
reads them back from metadata, and `PermissionCdmEntity.export` strips the three fields from
`cdmSource`, so rows written by earlier imports export clean. (Resources still fall back to
`metadata.tags` / `primaryTag` in the assembler; they were never written there by an import.)

## Catalog snapshot rows and permission references

A row an export flags `cdmExportCatalogSnapshot` (any resource or permission with no `cdmImport` marker for
the exported project) is bound, never created (`isCdmCatalogRow` = no marker at all):

- **Resource** (`ResourceCdmEntity.apply`): `getResourceById(grantResourceId)` (then the old revive of a
  soft-deleted row of this project) binds when the row is a catalog row, or one this project's import made, with
  the document's slug. Otherwise `ProjectImportRepository.listCatalogResourcesBySlug` (oldest first): exactly one
  binds and counts `catalogRowsBoundBySlug`; none or several throw `ValidationError('resources[<index>]: …')`.
- **Permission** (`PermissionCdmEntity.apply`): `ProjectImportRepository.resolvePermission` with
  `catalogOnly: true` and the Grant id as a preference. The id binds when it is a catalog permission of that
  resource slug and action (`boundBySlug: false`); otherwise slug + action + condition binds
  (`boundBySlug: true`, counted). The sentinel errors become `ValidationError('permissions[<index>]: …')`.
  Messages name the position only: no key, id or slug.

`catalogRowsBoundBySlug` is wired like `usersKeyedFromUnknownId`: GraphQL type and job operation, generated
code, `normalizeSyncJobResult`, `compactResultSummary`, the REST zod schema and OpenAPI test list, the
unit-test result fixtures and the web result card (`en`, `de`).

`resolvePermission(params)` (also used for every `slug:action` reference, via `resolveSinglePermissionRef(importRepo,
ref, projectId, tx)`) only considers permissions with no `cdmImport` marker or one for `params.projectId`, so
another project's custom permission is never matched. Conditions compare with `isSameJson` (key order does not
matter; `null` and `{}` both mean none).

**Reference format** (`cdm-permission-document-ref.lib.ts`): a declared `permissions[].key`, or
`resourceSlug:action`, optionally followed by `?condition=<JSON object>`. `serializePermissionRefForCdmDocument`
writes the condition with keys sorted; `parseCdmPermissionDocumentString` reads it and refuses a non-object
condition by naming `resourceSlug:action` only. Documents with no `?condition=` parse as before.

**Export side.** `getProjectLinkedPermissionsForExport` returns only permissions with a live resource, and
`getProjectLinkedResourcesForExport` also returns the resource of every linked permission, so a permission is
always exported with its resource and every role, group and user key points at an exported permission. The
role, group and user handlers fall back to a `slug:action` reference (with condition) only for a permission
the project does not link.

## Opt-in user identities in an export

`includeUserEmails` and `includePasswordHashes` (REST `startProjectExportJobRequestSchema`, GraphQL
`StartProjectExportInput`, `ProjectSyncJobExportPayload`, `ProjectExportService.exportProjectCdm`) are off
by default; with both off nothing changes. Hashes need emails (a hash only imports for `findBy: email`).

- **Where it is applied.** After the handler slices are read: `ProjectExportService.readUserIdentities`
  reads the live Email method of every user the export names (`getEmailsByUserIds`: live, oldest first,
  chunked) and passes a `userId -> { email, password? }` map to `assembleExportedSyncProjectInput`
  (`identities`). The assembler keys a user in the map as `{ value: address, findBy: email }`, for
  assignments (`exportUserId ?? userId`) and for provisioned users alike; others are untouched.
  `cdm-entity-builder.ts` and the entity `export()` methods are unchanged. Only when `users` is exported.
- **Hashes: one read.** `IProjectUserCredentialExportService.exportCredentials` (kinds `PASSWORD`) is the
  one place a project hash leaves; it writes the summary audit row (counts and kinds; `auditMetadata`
  adds `source` and `syncJobId`) in the export's transaction. Nothing here logs or audits an address or hash.
- **Authorization is the transport's, at request time** (`assertMayExportCredentials`, `ProjectUser:
ExportCredentials`, in the REST route and the GraphQL resolver; the service and the worker have no
  caller). The download route re-checks it for a job whose payload has `includePasswordHashes`
  (`getProjectSyncJobSnapshot` -> `holdsPasswordHashes`), because `ProjectSyncJob:Query` alone reads the
  snapshot column. A running export with other identity options is not handed back for the same
  `jobName` (`ConflictError`).
- **Storage.** The export is the job's `snapshot` jsonb (no file-storage object); the payload holds the two
  flags. The import job's rollback snapshot passes both options as `false` explicitly (a unit test pins it).
- **Tests.** Unit: `project-export.service.identities.test.ts`, `projects.handler.start-project-export`,
  `projects.handler.sync-job-snapshot`, `project-sync.integration` (403 and download gating),
  `export-credentials-gate.lib.test.ts`. Postgres: the `E5` block of the round-trip test (same-instance
  and foreign-instance round trip, stored hash, audit row, rollback snapshot).

## Partial exports

`ProjectExportService.exportProjectCdm` with `sections` reads the handlers those sections can reference
(`exportHandlersForSections`; users only for the users section), assembles the complete document, then
`restrictCdmExportToSections` (`cdm-export-closure.lib.ts`) keeps the entries of the selected sections plus
everything they reference: role to groups, permission keys and tags; group to permissions and tags; user to
roles, groups, permission keys and tags; permission to its resource and tags; resource to tags. A permission's
`groups` list is the one reference not followed (it is cut to the kept groups). The groups section keeps the
roles too, as it always did. No section combination is refused: the closure always exists. A full export
(`includeAll`) skips the restriction. Postgres test: one case per combination the dialog offers (47).

## Round-trip test

`tests/integration/cdm-round-trip.postgres.integration.test.ts` (needs `GRANT_TEST_DATABASE_URL`)
seeds a project from `fullCoverageCdm` (`tests/helpers/cdm-sync-fixtures.ts`), exports, imports
into an empty project, exports, imports again and exports, then compares with
`normaliseCdmExport` (`tests/helpers/cdm-round-trip-normalise.ts`). A defect a later slice fixes is an
`it.fails('[En] ...')` case; flip it to `it` in that slice. The mocked
`cdm-round-trip.integration.test.ts` feeds the real `UserProvisionCdmEntity.export` into the assembler.

## Export sections

REST `sections=` uses `CDM_EXPORT_SECTIONS` from `@grantjs/schema`. Partial export
assembly is in `cdm-export-assemble.lib.ts`.
