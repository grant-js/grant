# @grantjs/schema

## 1.36.0

### Minor Changes

- 0120ef0: Creating a project user (GraphQL `createUser`, REST `POST /api/users`) accepts an optional `password`. It is project-scope only, must meet the password policy and requires `ProjectUser:SetPassword` in addition to `User:Create`. The credential is written in the same transaction as the create, through the same call the set-password operation uses (source `admin-set`), so a failed write creates no user. The value is never returned, logged or placed in an event, an audit row or an error. The permission check that guards the `email` field is now one helper shared by both fields.

  An operator-set address (create with an `email`, set email) that is already used by a member of the same project is now refused up front with a 409 `ConflictError` whose `reason` is `EMAIL_HELD_BY_PROJECT_MEMBER` (GraphQL `extensions.reason`, REST body `extensions.reason`), before anything is written. Before, a create ended in the link step, whose second call was refused for the same cause and left a user without the address behind. An address held by someone outside the project keeps the generic conflict.

## 1.35.5

No changes in this release.

## 1.35.4

No changes in this release.

## 1.35.3

No changes in this release.

## 1.35.2

No changes in this release.

## 1.35.1

No changes in this release.

## 1.35.0

### Minor Changes

- 3a4e4ba: Relationship lists name a permission by what it allows: the resource and the action (`Policy · policyget`) instead of the permission's name, which for an imported permission is often its owner's name, so a group's list no longer repeats the group's name on every row. A permission without a resource shows its name with the action; a permission with a condition gets a small filter mark. One `PermissionLabel` is used by the Permissions chips of the group and user lists, an API key's permissions chip and the Permissions cards of group, user and role pages; the cards' Action column, hidden by default, is folded into the label. Chip previews are ordered by resource, then action, then name. `GetGroupRelationsPreview` and `GetUserRelationsPreview` select each permission's `action`, `resource { id name }` and `condition`, and `GetApiKeys` its `condition`. German strings for the group Permissions card are added.
- 71a6106: Every relationship card on the user, role, group and permission pages has the list pages' toolbar: refresh, search, sort and the column menu. The read-only cards (a group's Members and Roles, a role's Users, a permission's Groups and Users) gain all four, searching and sorting in the API through the relationship lists' new `search` and `sort`, with the page count following the search; the cards that assign gain the sort control their stores already held. Each card uses the matching list page's own sorter (`UserSorter`, `GroupSorter`, `RoleSorter`, `PermissionSorter`, `TagSorter`, which now also take a card's own sort), and the API keys card shows its sorter again. Users cards show Name and Email as two columns, with "—" for a user without an Email sign-in; Groups and Roles cards add a Description column, hidden by default. The Permissions cards of group, user and role pages show the same columns as the permission pickers (Name, Resource, Action, Condition), so the name cell shows the permission's name rather than the resource-and-action label, which stays in the chips. `GetGroupRelationsPreview`, `GetRoleRelationsPreview` and `GetPermissionRelationsPreview` take `$search` and a sort per relationship and select `description` for groups and roles.
- 823153a: The relationship lists a detail page pages through take the matching list's search and sort: `Group.users`, `Group.roles`, `Role.users`, `Permission.users` and `Permission.groups` accept optional `search: String` and `sort` (`UserSortInput`, `RoleSortInput`, `GroupSortInput`), passed to the users, roles and groups lists, so they search and sort exactly as those lists do (a user search matches the project's display name and email). Without `sort` they stay sorted by name. `Group.userCount`, `Group.roleCount`, `Role.userCount`, `Permission.userCount` and `Permission.groupCount` accept an optional `search`, so a searched list knows its total. A searched count tells who matches, so it is checked like its list (`User:Query`, `Role:Query`, `Group:Query`); without `search` a count resolves as before. Both arguments are additive; existing queries are unchanged.

## 1.34.0

### Minor Changes

- fec703a: A CDM export can carry user identities, so an import on another Grant instance can rebuild them. Both options are opt-in and off by default.

  - **`includeUserEmails`.** A user who has an Email sign-in method is exported as `key: { value: <address>, findBy: "email" }` instead of their importer key or Grant id. Every other user is exported as before. Needs no permission beyond starting the export. The file then contains personal data.
  - **`includePasswordHashes`** (requires `includeUserEmails`). Each such user's project password hash is exported as `password: { algorithm, hash }`, the shape an import accepts. It requires `ProjectUser:ExportCredentials`, checked when the export is requested (`403` naming the permission otherwise), reads the hashes through the credential export and writes one audit row with counts only. The finished job can only be downloaded by a caller who holds that permission. The file then contains secrets-equivalent hashes: treat it like a credential export.
  - No address or hash reaches a log, an audit row, a job's payload, `warnings`, `error_message` or `result`; the export itself is stored in the job's `snapshot`. Rollback snapshots never contain identities.
  - `StartProjectExportInput` and the REST export request gain both options; the export dialog gets two unchecked rows (English and German).
  - A second export request with the same `jobName` while one is running with other identity options is refused with a conflict instead of returning the running job.
  - The live-only filter of `getEmailsByUserIds` (soft-deleted Email methods are no longer returned) also applies to its notification use.

- 4b2004f: A CDM document exported from one Grant instance can now be imported into another, even when it names users by id.

  An export lists a user that has no import marker for the project by Grant user id, and on another instance that id belongs to nobody. The import used to fail with "User not found". It now creates that user as a keyed user under the same value: once, and the same user again on every later import of the same document, with its roles and groups linked. The user has no email address and shows as "User". An id that belongs to a deleted user still refuses the whole import, naming only the position in the document; an id of a live user behaves as before.

  `SyncProjectResult.usersKeyedFromUnknownId` counts these users, and one warning reports the count. The import job's result card shows it.

  An export also carries each assigned user's name for the project, which used to be their key or id, so an imported user shows the person's name.

- 7fcc4f5: A CDM import now skips the bare duplicate user entries that exports from Grant 1.32.0 and earlier carry.

  Those exports list, for every user an import created, a second entry with a generated `cdm-user-` key and nothing assigned. Importing them created an orphan user per entry and one warning each. An entry is skipped only when it has a generated key, `metadata.grantUserId`, no roles, groups or permissions, no API keys and no password. `SyncProjectResult.usersSkippedLegacyExportEntry` counts them, and one warning reports the count. The import job's result card shows it.

- 7ddafd0: A CDM merge matches roles, groups, tags, custom resources, custom permissions and project-user API keys by key instead of creating them again, and a replace no longer copies the roles, groups and tags made outside CDM.

  A key that names a row of the importing project is now that row. A merge updates it in place (name, description, colour, actions, condition, metadata, `searchable`, tag pivots including the primary tag) and adds the links the document lists and the row lacks; it never removes a link, so the document no longer listing a link leaves it. Replace is what makes a project match the document. Importing an export into the project it came from creates nothing, and a second merge of the same document changes nothing. A user that already had a tag no longer fails a merge.

  `mode.onConflict` now means something on a merge: `update` (the default, also when omitted) rewrites the matched row, `skip` leaves it, `fail` refuses the import at the first key that names a row of the project. A replace ignores it.

  A role, group or tag made in the UI or through the API has no import marker, and an export names it by a generated key. A row of the importing project with no marker whose generated key is a key of the document is now adopted (matched, updated and marked), in merge and in replace, instead of being created a second time; a replace of a project's own export ends with one row per key. Only rows of the importing project are adopted. Teardown is unchanged: a replace removes only marked rows and leaves an unmarked row the document does not name.

  Projects merged before this change can hold several rows with one key. A merge matches the oldest and adds a warning that names the kind and the counts, never a key, a name or an id. Nothing is deleted.

  A merge also keeps a project-user API key whose `externalKey` and secret match, or rotates it when the secret differs, instead of creating another one. Its name, description and expiry are not rewritten.

  `SyncProjectResult` adds `rolesUpdated`, `groupsUpdated`, `tagsUpdated`, `resourcesUpdated`, `permissionsUpdated` and `projectUserApiKeysUpdated` (GraphQL, REST, OpenAPI, the sync job result and its card in the web app, in English and German).

- 74398d3: A CDM export now imports on another Grant instance, whole or in part.

  - **Catalog rows bind by slug.** A catalog resource or permission an export lists binds by its Grant id when that id is a catalog row of the importing instance, and otherwise by the catalog row with the same slug (a permission: the same resource slug, action and condition). Before, the id of another instance failed the import with "Resource not found". A row neither finds is refused, naming its position; an import never creates catalog rows from a document. `SyncProjectResult.catalogRowsBoundBySlug` counts the slug bindings; the import job's result card shows it.
  - **Permission references keep their condition.** A `resourceSlug:action` reference in a role or user now carries the permission's condition as `?condition={JSON object}`, so two permissions that differ only by condition stay apart. Documents without it parse as before. References resolve only to catalog permissions and the importing project's own, never another project's custom permission.
  - **A permission is exported with its resource.** A permission linked to the project whose resource is not linked is exported, with that resource, instead of being left out while roles still referenced it.
  - **Partial exports are self-contained.** Every combination of sections the export dialog offers also carries the entries the selected sections reference, so a roles-only or users-only file imports into an empty project.
  - **Grant id traces are not stored.** An import no longer writes `grantRoleId`, `grantGroupId`, `grantTagId`, `grantResourceId`, `grantPermissionId` or `grantUserId` from a document into the rows' metadata, so a first merge of a project's own export rewrites no row. Rows written by earlier imports are rewritten once.

## 1.33.0

### Minor Changes

- 6e6387d: Roles, groups and users show what they are assigned to, as count chips that preview on hover.

  - **Schema:** `Role.userCount`, `Group.roleCount` and `User.groupCount`, plus the lists behind the first two: `Role.users` and `Group.roles`, each with `page` and `limit`. Counts are direct relations only. A role's users are those it is assigned to directly (`user_roles`), not users who get it some other way. There is no project table for role assignments, so in a project (and in an organization) they are the global assignments of that scope's users. A group's roles are the scope's roles that include the group. A user's groups are their direct groups in the scope, not those a role brings.
  - **Authorization:** `Role.users` checks `User:Query`, the users list's own permission, and `Group.roles` checks `Role:Query`, the roles list's. Without it the field is an authorization error; the counts still resolve.
  - **API:** the role, group and user lists count a page at once, one grouped query per count. REST takes the counts in `?fields=` (`userCount` on roles, `roleCount` on groups, `groupCount` on users).
  - **Database:** partial indexes (`WHERE deleted_at IS NULL`) on `user_roles (role_id)` and `role_groups (group_id)`. A user's groups already use the unique `user_groups (user_id, group_id)` index.
  - **Web:** the role list has a Users chip, the group list a Roles chip, and the user list Groups and Permissions chips. They open like the other relationship chips. A user's chips list their direct groups and permissions of the scope. A viewer who may not list users or roles sees the count and "Not available".
  - **Operations:** `GetRoleRelationsPreview` takes `$withUsers`, `$page` and `$limit`; `GetGroupRelationsPreview` takes `$withRoles`; `GetUserRelationsPreview` takes `$withGroups` and `$withPermissions`. Each has a default, so existing callers are unchanged. `getUsersList` also selects `permissionCount`, and `Me` selects `groupCount` for the account owner.

- 4584eb5: Users in relationship lists show their email, and metadata cards are the same on every detail page.

  - **User label:** wherever a relationship lists users (the Users chip's preview on the group and permission lists, and the Users and Members cards on permission and group pages), each user shows as their name with the email muted beside it. Names are not unique, so the email tells two people of the same name apart. A user with no Email sign-in method shows the name alone. One shared `UserLabel` renders it. The preview documents select `authenticationMethods { provider providerId }` for users. Who may see the users is unchanged: the fields still require `User:Query`.
  - **Metadata cards:** user, role, group and permission detail pages share one metadata card. It starts collapsed. Its JSON editor grows with its content up to `JSON_EDITOR_MAX_HEIGHT` (the cap the sync-job editors already use) and then scrolls inside itself. The permission condition editor takes the same cap.
  - **Permission metadata:** the permission page gets a metadata card, saved through the existing `updatePermission`. `GetPermissions` and `UpdatePermission` now select `metadata`.

## 1.32.1

No changes in this release.

## 1.32.0

### Minor Changes

- 6e4a0a1: A CDM export can be imported again when its users have API keys. An export writes `clientSecret: null` on every key, which the import used to reject for the whole document. A key without a secret now creates nothing: the importing project's key that matches by `key` or `clientId` is left as it is (counted in `projectUserApiKeysUnchanged`, and not deleted on replace), and a key with no match is skipped. `SyncProjectResult.projectUserApiKeysSkippedNoSecret` counts the skipped keys, and the import job's result card shows it. Everything else in the document imports. Keys that carry a secret behave as before.
- f37775d: Permission and group detail pages list who and what they are assigned to, read-only.

  - **Permission page:** a _Groups_ card and a _Users_ card.
  - **Group page:** a _Members_ card.

  Each card pages ten at a time, and each row links to its own page. Nothing is edited there: assignments stay where they are made today, on the user's and group's pages. A viewer who may not list the related users or groups sees "Not available". The cards read the same documents as the list's count chips. `GetGroupRelationsPreview` and `GetPermissionRelationsPreview` now take `$page` and `$limit`, with defaults of 1 and 10, and select the count alongside the related items.

- 366553f: Permissions and groups show who and what they are assigned to, as count chips that preview on hover.

  - **Schema:** `Permission.groupCount`, `Permission.userCount` and `Group.userCount`, plus the lists behind them: `Permission.groups`, `Permission.users` and `Group.users`, each with `page` and `limit`. User counts are direct assignments only. A user who gets a permission through a group or role is not counted, and neither is a group member through a role. In a project the counts read the project's own assignments (`project_user_groups`, `project_user_permissions`, joined to the live global row, as authorization does). In an organization they read the organization's users.
  - **Authorization:** `Group.users` and `Permission.users` check `User:Query`, the users list's own permission, and `Permission.groups` checks `Group:Query`. Without it the field is an authorization error; the counts still resolve.
  - **API:** the group and permission lists count a page at once, one grouped query per count. REST takes the counts in `?fields=` (`userCount` on groups; `groupCount` and `userCount` on permissions).
  - **Database:** partial indexes (`WHERE deleted_at IS NULL`) on `group_permissions (permission_id)`, `user_groups (group_id)`, `user_permissions (permission_id)`, `project_user_groups (project_id, group_id)` and `project_user_permissions (project_id, permission_id)`.
  - **Web:** the permission list has Groups and Users chips, and the group list has a Users chip. They open like the other relationship chips. A viewer who may not list users sees the count and "Not available".
  - **Operations:** `GetGroupRelationsPreview` takes `$withUsers`, and `GetPermissionRelationsPreview` takes `$withGroups`, `$withUsers` and `$withTags`. Each has a default, so existing callers are unchanged.

## 1.31.1

No changes in this release.

## 1.31.0

### Minor Changes

- d50fd6c: Organization ownership can be transferred. The current owner hands the Organization Owner role to another member with `transferOrganizationOwnership` (GraphQL) or `POST /api/organizations/{id}/ownership-transfer` (REST), and either keeps a role below Owner or leaves the organization. An organization always has exactly one owner: the new owner gets Owner first, concurrent transfers serialize, and the caller must be a signed-in user who holds Owner (not an API key). The new owner must be a current, active member with a verified email. Refusals carry a stable `reason` (`OWNERSHIP_TRANSFER_*`) and a translation key. The transfer is gated by the new permission `Organization:TransferOwnership`, held by the Owner group only, which reaches existing databases through `db:seed` (no migration), and by the email and MFA guards of `deleteOrganization`. It publishes one `organization.ownership_transferred` event (webhook-subscribable; notifies both the previous and the new owner, in-app and by email, en/de) and one audit entry, with user ids and role ids only. `BadRequestError`, `NotFoundError` and `ConflictError` gain an optional `reason`, returned in the error `extensions`. The CLI lists the new operation. The organization Settings page gets an **Ownership** section (owner only): pick the new owner, choose the role you keep or leave, confirm by typing the organization name; refusals show the API's reason in English or German.

## 1.30.5

### Patch Changes

- db36e20: Published `@grantjs/schema` type entry points now use explicit `.js` relative specifiers (directory barrels as `./name/index.js`), including graphql-codegen output, so `moduleResolution: "nodenext"` / `"node16"` consumers resolve schema re-exports instead of `any`.

## 1.30.4

No changes in this release.

## 1.30.3

### Patch Changes

- 7365de2: A CDM import no longer renames users. The import writes a user's global `name` only when it creates the user, seeded from the document's trimmed `name`; after that the name belongs to the person. Before, a later import renamed a user that an earlier import of the same project had created whenever the document's name differed, even after the person was invited, signed up, claimed the identity or changed their own name, so they could find the document's name on their account. The document's name still reaches the project as the membership's `display_name` (`projectDisplayNamesUpdated`), which is what the project shows. `SyncProjectResult.usersRenamed` is deprecated and always 0 (GraphQL `@deprecated`, OpenAPI `deprecated`).

## 1.30.2

No changes in this release.

## 1.30.1

### Patch Changes

- ed47089: Relationship count chips preview what they count. Hovering (after a short delay), focusing or tapping "3 roles" on a user, "2 groups" on a role, "6 permissions" on a group, or a tag count on users, roles, groups and permissions fetches that one entity's relationship and lists up to ten items, each linking to its detail page (tags as chips), with "View all" to the entity's page when there are more. Nothing is fetched before that. `@grantjs/schema` adds the four operation documents behind it (`GetUserRelationsPreview`, `GetRoleRelationsPreview`, `GetGroupRelationsPreview`, `GetPermissionRelationsPreview`); the GraphQL schema itself is unchanged.

## 1.30.0

### Minor Changes

- 8e93d56: Add the `linkProjectUserIdentity` mutation and its `LinkProjectUserIdentityInput` (organization project scope only): link a project member that cannot sign in to the existing identity of the organization that holds an email address. That identity takes over the member's membership of the project, and the member is retired. Publishes `project.user_identity_linked`, never a removal or deletion event.
- 8e93d56: Add the webhook-only `project.user_identity_linked` event: a project member was replaced by the existing identity that holds an email address. `data.after` carries `projectId`, `fromUserId` and `toUserId` only, never the address or an import key; it is not a removal.

## 1.29.3

No changes in this release.

## 1.29.2

No changes in this release.

## 1.29.1

No changes in this release.

## 1.29.0

No changes in this release.

## 1.28.0

No changes in this release.

## 1.27.1

No changes in this release.

## 1.27.0

No changes in this release.

## 1.26.0

No changes in this release.

## 1.25.1

No changes in this release.

## 1.25.0

### Minor Changes

- 1f73b45: A CDM import now sets each provisioned user's name **per project**. A project keeps its own name for a person: the import writes the document's trimmed `name` to the project membership's `display_name` (the field that already overlays `users.name` in project scope, `displayName ?? name`) when it differs, for every provisioned user, created, reused or matched, and the global `users.name` is not changed. Before, two projects importing the same person could not keep different names, and a matched or shared user showed another project's name. The write is the ordinary `ProjectUserService.updateProjectUserProfile` (audit row; events, including `project.user_profile_updated`, are suppressed during an import). A later replace import overwrites an operator's or self-service edit of the project display name, and a name longer than 255 characters fails the import (it is not truncated). `SyncProjectResult.projectDisplayNamesUpdated` counts the writes, in the import result and the sync job's result.

  Docs correction: the 6e6af55 changelog entry and the docs said a rename publishes one `user.updated` event; events are suppressed during an import, so renames and display-name updates write audit rows only.

## 1.24.0

### Minor Changes

- 6e6af55: A CDM import now keeps the names of the users it created in line with the document: when a later import of the project lists a user it created earlier under a different `name`, the user is renamed (`findBy: key` and `findBy: email`). Before, a name was written only on create, so a user renamed at the source kept the old name forever. An account that existed before the import and was matched by e-mail or by `grantUserId` keeps its own name. The rename is the ordinary user update (audit row and a `user.updated` event naming the changed field, no value), and only when the name differs. `SyncProjectResult.usersRenamed` counts the renames, in the import result and the sync job's result.

## 1.23.1

No changes in this release.

## 1.23.0

### Minor Changes

- f5d212e: Project API keys can carry explicit permissions instead of a role (`CreateApiKeyInput.permissionIds`, `ApiKey.permissions`), bounded by what the creator holds: a permission key is authorized by exactly those permissions in its own project. `apiKeyAttachableGrants` (and `GET /api/api-keys/attachable-grants`) lists what the caller may attach, including machine-only permissions such as `ProjectUser:ExportCredentials` for holders of `ProjectUser:SetPassword`. `setApiKeyPermissions` and `PUT /api/api-keys/{id}/permissions` replace a key's permissions under `ApiKey:Update` (additions bounded by the editor's own permissions, removals always allowed, a role key converted one way), with an audit row per change, an `api_key.updated` event, and effect on the key's next request. Two new routes.

## 1.22.1

No changes in this release.

## 1.22.0

### Minor Changes

- 3ffba94: In a project that opted in to exportable API-key secrets, Grant keeps an encrypted copy of a project-user API key's secret at create and rotate (AES-256-GCM under the dedicated `API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY`) and issues such secrets as 88-character standard base64 of 64 random bytes (bcrypt verifies the first 72 bytes only); the copy is removed on revoke, delete, CDM replace delete or rotate, and opt-out. Every project-user key created, rotated or imported from this release on also stores a fingerprint, the SHA-256 of the secret string as issued (`null` for a key created earlier and not rotated since), which holders of `ProjectUser:ExportCredentials` read through the new `User.apiKeyCredentials` (`ProjectUserApiKeyCredential`: `fingerprint`, and whether a copy exists). New table `api_key_exportable_secrets` and column `api_keys.client_secret_fingerprint` (migration 0095); no route changes. Nothing decrypts a copy yet. API-key reads (`GET /api/api-keys`, and the key returned by revoke and delete) no longer return `clientSecretHash` or `clientSecretFingerprint`: the REST list in a project-user scope returned the whole key row, so anyone holding `ApiKey:Read` there read the secret's bcrypt hash and, from this release, its fingerprint without `ProjectUser:ExportCredentials`. The fingerprint is readable only through `User.apiKeyCredentials`.
- 3ffba94: `exportProjectUserCredentials` / `POST /api/users/credentials/export` accept `kinds: [API_KEY_SECRET]` (a new `CredentialKind`) and return, per member, `apiKeySecrets`: their live project-user API keys of the project with the key id, `clientId`, the fingerprint (SHA-256 of the secret as issued, `null` for a key created before it existed) and the plaintext `secret` (88-character standard base64) for keys the project keeps an exportable copy of, `null` otherwise. `apiKeySecrets` is `null` when the kind was not requested. The permission is unchanged (`ProjectUser:ExportCredentials`), the call is still one transaction, and every exported secret is audited with one row on the API-key audit log (the key id, never the secret) in addition to the export's summary row. The decision is recorded in ADR 0013. Additive; no route changes.
- 3ffba94: Projects can opt in to exportable API-key secrets (`Project.exportableApiKeySecrets`, off by default) through `setProjectExportableApiKeySecrets` / `PUT /api/projects/{id}/exportable-api-key-secrets`, gated by the new `Project:SetExportableApiKeySecrets` held by Owner and Admin; audited; migration 0094; one new route. Enabling needs `API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY`. The flag changes nothing yet: it is read by later releases of the feature.

## 1.21.0

### Minor Changes

- d19df19: When a person deletes an identity a CDM import created or marked, Grant records a tombstone (project, kind, a fingerprint of the import key; no personal data), and later imports of that project do not recreate the identity, its membership, credential or API keys. `SyncProjectResult.usersSkippedTombstoned` counts the users skipped. A tombstone blocks only the creation of an identity: a document user that resolves to a live identity (a matched `grantUserId`, a live e-mail identity or key) is imported as usual, and it is written only for a self-deletion, never when an operator deletes someone else or removes a member. The e-mail identity lookup of an import no longer treats the e-mail method of a deleted account as a live identity. Requires `CDM_API_KEY_FINGERPRINT_HMAC_SECRET`. Adds the table `cdm_import_tombstones` (migration 0093); no route changes.
- d19df19: A CDM `users[]` entry keyed by `findBy: key` may name an existing Grant user with `key.grantUserId`; the import marks that user with the key for the importing project instead of creating a new one, and later imports resolve the key to the same user. The key lookup now also reads the project membership row's marker. The named user must exist and be live, and must not already be imported into the project under another key; a refusal fails the import and names the position in `users[]`, never the key or the id. Membership still comes from the document's assignment (`roles`, `groups` or `permissions`), as for `findBy: id`. Additive: the field is optional, existing documents behave as before, no route changes.

## 1.20.2

### Patch Changes

- 0f2a493: `user.deleted` and `project.user_removed` webhook payloads carry the removed user's import keys under `data.before.externalKeys`, filtered per subscription, so receivers can name the user after Grant has forgotten them. Each entry is `{ projectId, externalKey }`: the source-system key your CDM import attached to the user in that project (the user's `cdmImport.externalKey` marker, or the importer-declared `metadata.legacy.id` when the marker is an e-mail address). It is a pseudonymous source-system identifier, never an e-mail address, name or hash, and a delivery carries only the entry of the receiving subscription's own project. The list is always present on these two events and is `[]` for a user no import marked; the field is absent on Grant older than this version. `user.deleted` carries it on a hard delete too. Additive: existing receivers are unaffected, no route changes.

## 1.20.1

No changes in this release.

## 1.20.0

### Minor Changes

- e2a8527: Add the `setProjectUserPassword` mutation, the `exportProjectUserCredentials` query with the `CredentialKind` enum and its input and result types, the export-gated `User.passwordCredential` field (resolved in the request's project scope), and the webhook-only `project.user_password_set` event (ids and credential source only, never a hash or a password).

## 1.19.0

### Minor Changes

- 334609d: Add optional `email` on `CreateUserInput`, the `setProjectUserEmail` mutation, and webhook-only `project.user_email_changed` (ids only, never the address).

## 1.18.11

No changes in this release.

## 1.18.10

No changes in this release.

## 1.18.9

### Patch Changes

- ecc6a27: Skip unchanged CDM API keys on replace: HMAC-SHA256 fingerprint, classify before bcrypt, and additive created/unchanged/rotated/deleted counters.

## 1.18.8

No changes in this release.

## 1.18.7

No changes in this release.

## 1.18.6

No changes in this release.

## 1.18.5

No changes in this release.

## 1.18.4

No changes in this release.

## 1.18.3

No changes in this release.

## 1.18.2

No changes in this release.

## 1.18.1

### Patch Changes

- fcefe73: Webhook envelopes now carry an identity-only `before` (ids, keys, names) for delete and revoke events, so subscribers can tell what was removed. `after` and `delta` are unchanged; no personal data is added.

## 1.18.0

### Minor Changes

- b4a71fd: Webhooks now report every way access or an entity can change, so a consumer that keeps a copy of who holds what can stay correct. **Deleting a group now removes its memberships and emits one `user.group_revoked` per member**: a soft delete left the `user_groups` rows active (pointing at a deleted group) and a hard delete removed them without an event. **Removing a project member now revokes the user's project roles, groups and direct permissions first** (`user.role_revoked`, `user.group_revoked`, `user.permission_revoked`), where before only the membership row was removed. Deleting a role or a permission already emitted its revokes and is unchanged; there is no cap on the number of revokes, so a large delete is slower, not lossy. Ten event types were added, all webhook-only (no notification or email is created for them): `user.created`, `user.updated` and `user.deleted` (ids and the names of changed fields only; `user.updated` and `user.deleted` reach the user's project subscriptions, and `user.deleted` is emitted by self-deletion and account deletion), `project.user_updated` (project-member metadata), `api_key.deleted` (with the owning user as subject only when the key has exactly one), `tag.created`, `tag.updated`, `tag.deleted`, and `tag.linked` / `tag.unlinked` for tags on users, groups, roles, permissions and resources (`data.after` is `{ tagId, targetKind, targetId }`). Redaction is unchanged and there is no migration; subscriptions listing event types by name are unaffected, and the new types appear in the subscription picker.
- 366391c: **Webhook subscriptions now receive every event relevant to their project, whatever scope the request ran in** (ADR 0012). Until now an event reached a project's subscriptions only when the request that caused it was project-scoped, so editing a project's role from an organization dashboard, a project-app end user's own requests (`projectUser` scope) and system-scope flows such as the sign-up role assignment were never delivered. The publisher now records, on the outbox row, the projects that the role, group, permission, resource or API key an event is about (or a user's assignment to one) is linked to, and the dispatcher fans out to those projects together with the project named by the request scope; an entity linked to several projects reaches each of them, and one linked to no project delivers nothing. A `projectUser` scope is now read as its project. The event scope, the webhook envelope and notifications are unchanged, no event type was added, and there is no migration. A subscription that listed `role.updated` or `user.role_assigned` will see more events than before. `IEventPublisher` gains `resolveLinkedProjectIds`, which the role, group, permission and resource delete paths use to read project links before the delete removes them. The resource delete handler, which unlinks the project pivots before the services publish, now passes the projects it read first, so an organization-scope resource delete reaches the subscriptions of the projects it was linked to.
- 2d0528c: Webhook deliveries now say **which user an event is about**. The CloudEvents envelope has a new extension attribute, `grantsubjectuser: { "userId": "…" }` (or `null` when the event has no subject user), next to `grantactor`. Revoke and remove events such as `user.role_revoked`, `user.group_revoked`, `user.permission_revoked` and `project.user_removed` used to arrive with an empty `data` (the internal `before` snapshot is not delivered) and a `subject` that is the id of the assignment record, so a consumer could not tell whose access changed; it can now read the user id from `grantsubjectuser`. `data` and redaction are unchanged, and the new attribute is additive.

## 1.17.0

### Minor Changes

- 87ca954: **BREAKING (data and behaviour; the request and response contracts are unchanged).** A password is now a credential with a scope, not a field of the Email authentication method (ADR 0011). This release moves the platform (console) password out of the Email method.

  - **Hashes move.** Platform password hashes leave `providerData.hashedPassword` of the Email method and live in a new `user_credentials` table. Anything that reads `providerData.hashedPassword` or `providerData.passwordSource` breaks; `providerData` no longer carries a hash. The login request (`provider: email`, `providerData.password`), register, change-password and reset-password requests are unchanged, and `hasPassword` is preserved (it now means "a platform credential exists").
  - **The upgrade migrates passwords, it does not wipe them.** Migration `0087` copies every Grant-set hash verbatim (bcrypt keeps its cost), so nobody resets: `source: migrated`. A hash a CDM import wrote is carried only when the address is verified (`source: migrated-import`); **unverified `cdm-import` hashes are dropped** (the person signs in by another method or resets). The migration also removes the plain-text password-reset tokens it finds: **an outstanding reset email stops working and the person requests a new one**, because reset tokens are now stored as a SHA-256 digest and looked up by it (no more scanning every Email method for a plain-text token).
  - **An imported password no longer opens the platform, and it belongs to one project.** A CDM import with `users[].password` no longer writes anything into the Email method: it writes a credential of the **importing project only** (`project_user_credentials`, `source: cdm-import`) in a step after the user assignment, in the import transaction. The request contract is unchanged; `passwordsImported`, `passwordsUpdated`, `passwordsUnchanged` and `passwordsSkippedExisting` now count project credentials (`passwordsSkippedExisting`: the person owns it, by reset or change), and the REST `ProjectSyncJob.result` schema now lists them. Verified and GitHub or Google linked identities are no longer excluded. **A password for a user who is not a project member after an import is rejected:** the person must be assigned in the same document (`roles`, `groups` or `permissions`) or already be a member, otherwise the whole import fails and rolls back, naming the position in `users[]`. Passwords from earlier imports that the upgrade dropped are not recreated: send them again.
  - **Database-enforced separation.** The restricted RLS role of scoped requests has no privileges on the platform credential tables (migration `0088`). Platform credential operations run on the base connection inside the credential service, in their own short transaction when the request is scoped (one extra pooled connection while they run).
  - A Grant-set password must meet the password policy in every flow, and a rejected password is never echoed in an error.

- bb65914: Project apps can sign people in with an **email and password** that belongs to the project (ADR 0011 § 5). The provider is **opt-in**: a `ProjectApp` offers it only when `enabledProviders` names `password`; an empty list still means Email and the configured social providers, never Password.

  - **Project credential only.** `POST /api/auth/project/password` (email, password, `client_id`, `redirect_uri`, `state`) checks the project's own credential for the app's project. The platform password is never accepted, there is no fallback, and a password never creates an identity, a membership or a platform session. The person must already be a project member. On success the response is the same consent redirect the magic link gets; an unknown address, a non-member, no project credential, a wrong password and a locked credential all return one generic `401` after the same bcrypt work, as does an over-long password. Membership and the project credential are checked again when the sign-in completes (after an MFA step too), so removing a member while a challenge is outstanding cannot be undone by finishing it.
  - **Lockout.** Per `(project, user)`, from `AUTH_MAX_FAILED_LOGIN_ATTEMPTS` and `AUTH_LOCKOUT_DURATION_MINUTES`. Each attempt is recorded before the password is compared, on a connection outside the request transaction, so a burst of parallel guesses cannot outrun the count. Platform login and other projects are unaffected, and magic link and OAuth keep working for a locked person.
  - **MFA at the ceremony.** With `AUTH_MIN_AAL_AT_LOGIN=aal2` and an active MFA enrolment, the response is `mfa_required` and `POST /api/auth/project/password/mfa` verifies a TOTP or recovery code (each attempt spends from the same lockout) before the consent redirect.
  - **Hosted view and schema.** `/auth/project/password` (en, de) and the **Password** button on the project sign-in entry when the app enables it. `ProjectApp.enabledProviders` accepts `password`; `@grantjs/schema` exports `ProjectPasswordSignInResult`.
  - **Dashboard.** The app's OAuth card refuses to save an empty provider selection over a non-empty one: an empty list means every provider except password, not none.
  - Request bodies of `/auth/project/password*` are redacted in request logs.

## 1.16.1

### Patch Changes

- d7d869d: On a closed install (`AUTH_PUBLIC_SIGNUP_ENABLED=false`), login no longer creates a Personal account for an identity that has none. Registration was already gated, but the first platform login of an identity that exists without an account (a CDM-imported user, a user who only signed in to a Project App) created one, which gave console access: "Forgot password?" works for any email identity, so a password reset followed by a login was enough. Login now follows the register policy for every method (email and password, GitHub, Google) and, when it refuses, still issues the session, account-less. A valid organization invitation proof, the first human on an empty install, or an organization membership (an administrator added the user to an organization) still creates the account, exactly as before; an install with public sign-up on is unchanged.

  An account-less session reaches only user-scoped operations (profile, security, preferences, notifications, privacy including data export and deletion, project memberships); every account-scoped query, mutation and route is refused by the permission check. `createMySecondaryAccount` (GraphQL and `POST /api/me/accounts`) now follows the register policy for a user who owns no account, and users who already have an account can still add the complementary one. Linking a GitHub or Google sign-in to an existing identity that has no account no longer fails with "User does not have an account": it follows the same rule.

  `MeResponse` gains `hasOrganizationMembership` (GraphQL `me`, REST `GET /api/me`), which the console uses to tell a user with no workspace from an organization member who has no account.

  Console: after login an account-less user lands on Settings -> Project memberships, which explains that there is no workspace on this installation. The settings hub, the account settings page and every account-scoped dashboard page redirect there, the Account entry is hidden from the settings sidebar and the account menu, and the privacy page words the deletion as deleting the identity. English and German.

## 1.16.0

### Minor Changes

- bf408fb: A CDM import can carry the password hash a legacy system already holds, so migrated users keep their existing password (ADR 0010). A user with `key.findBy: email` takes `password: { algorithm: 'bcrypt', hash }` on both transports (GraphQL `UserCdmInput.password`, REST `users[].password`): a bcrypt hash with a `$2a$`, `$2b$` or `$2y$` prefix, as Go's `bcrypt.GenerateFromPassword` writes, with a cost from 4 to 15. Anything else, and a `password` on a user not identified by email, is a validation error that never repeats the hash.

  The hash is stored where platform email and password login reads it (`providerData.hashedPassword` of the email authentication method), marked `providerData.passwordSource: 'cdm-import'`. An imported credential belongs to the importing system while the email is unverified: a later import of the same project replaces it when the hash differs and leaves an identical one alone. Verifying the address, or setting, changing or resetting the password in Grant (which now removes the marker), hands the credential to Grant, and imports never touch it again. An absent `password` never removes a stored credential, and `replace` keeps the credentials of the users it re-creates. A credential is written only for an identity the import creates, or one an earlier import of this project created whose email is still unverified; any other existing identity, including one found through GitHub or Google, is left untouched. `SyncProjectResult` gains `passwordsImported`, `passwordsUpdated`, `passwordsUnchanged` and `passwordsSkippedExisting`.

  The hash is kept out of metadata, search tokens, audit values and events. It stays in an inline job's stored payload while the job is pending or running, because the worker reads it from there, and is replaced by `[redacted]` when the job completes, fails or is cancelled; `GET /api/projects/{id}/sync/jobs/{jobId}/payload` always shows `[redacted]`. Signing in to project apps with the imported password is a follow-up (ADR 0010, part b).

## 1.15.0

### Minor Changes

- 65d1ec4: CDM imports can travel by reference, so their size is no longer bounded by the API's request body (ADR 0009). `POST /api/projects/{id}/sync/upload-url` (GraphQL `requestProjectSyncUploadUrl`) mints a presigned PUT and an `uploadId`; `PUT` the JSON file there, then start the import with `source: { uploadId }` on `POST /api/projects/{id}/sync/jobs` (GraphQL `startProjectSync`), keeping `mode` and omitting the entity arrays. The inline path is unchanged and stays the default.

  By reference, the document is read and validated by the worker, with the same schema and rules as an inline body, so a schema error, a `mode` or `version` that differs from the request's, or more entities than `CDM_IMPORT_MAX_ENTITIES` (default 5,000; `0` is unlimited) is an asynchronous `FAILED` job whose `errorMessage` starts with a code such as `CDM_IMPORT_TOO_MANY_ENTITIES`, not a synchronous 4xx. The uploaded object is deleted when the job ends, `GET .../sync/jobs/{jobId}/payload` answers `{ byReference: true, sizeBytes }` for such a job, and the local `/storage` mount never serves `imports/`. New settings: `CDM_UPLOAD_MAX_BYTES` (default 64 MiB) and `CDM_IMPORT_MAX_ENTITIES`. Migration 0085 makes `project_sync_jobs.payload` nullable and adds `payload_path`, `payload_size_bytes` and `entity_count_hint`.

  `SyncProjectInput` (GraphQL) gains `source`, and its `version`, `roles` and `users` become optional, to be required again unless `source` is set. The REST import body now keeps `searchable` on groups, roles and users, which it used to drop silently while the GraphQL input kept it.

## 1.14.3

No changes in this release.

## 1.14.2

No changes in this release.

## 1.14.1

No changes in this release.

## 1.14.0

No changes in this release.

## 1.13.1

No changes in this release.

## 1.13.0

No changes in this release.

## 1.12.0

### Minor Changes

- 6425580: Closed install — origin-verify on Docker/K8s via Next inject, AUTH_PUBLIC_SIGNUP_ENABLED with first-human bootstrap, invitations and Project App allowSignUp unchanged, last human cannot delete account.

## 1.11.0

No changes in this release.

## 1.10.0

### Minor Changes

- 3bcfc95: Add GraphQL types and operations for per-project GitHub/Google OAuth connections. Client secrets are write-only and never returned on reads.

## 1.9.2

## 1.9.1

## 1.9.0

### Minor Changes

- 099972d: Add project and project-app branding for hosted OAuth: uploadable logos, primary color, help-panel visibility, and an app-level light/dark/system lock on sign-in and authorize pages.

## 1.8.0

## 1.7.0

### Minor Changes

- 31399fc: Add organization logos that owners can upload and that replace initials in lists, the edit dialog, and the organization switcher.

  The logo is stored as `pictureUrl`, written only through `uploadOrganizationPicture` / `POST /api/organizations/:id/picture` (MIME and size checks, public storage). `Organization:UploadPicture` is granted to Organization Owner. Existing deployments need `db:seed` so the new permission is inserted.

## 1.6.2

## 1.6.1

## 1.6.0

## 1.5.5

## 1.5.4

## 1.5.3

### Patch Changes

- 178dd71: Code quality pass 5: stop re-emitting schema types, and remove dead surface.

  `codegen.ts` ran the `typescript` plugin alongside `typescript-resolvers`, so `src/generated/resolvers.ts` declared a second copy of all 464 schema type names already owned by `schema-types.ts`. It now imports them instead, taking the file from 7,347 to 3,548 lines. `src/index.ts`'s hand-curated 23-name resolver export list existed only to dodge the resulting identifier collision and is now a normal re-export, so all 115 `*Resolvers` types are available rather than 23.

  Removed from the public surface, none of which had a consumer in this repo:

  - `NOTIFICATION_STATUSES`, `NOTIFICATION_PREFERENCE_SOURCES`, `WEBHOOK_DELIVERY_STATUSES` — duplicates of `@grantjs/database` constants that are also backed by SQL `CHECK` constraints
  - `AUDIENCE_PRIMITIVES` and `EVENT_DELIVERY_CLASSES` — now union types (`AudiencePrimitive`, `EventDeliveryClass` are unchanged); the runtime arrays were unused
  - `AudienceRule`, `EventCatalogEntry` — internal to the event catalog

  Six unreferenced GraphQL declarations and three superseded operation documents were also removed; types reachable from `Query`/`Mutation` are unchanged at 207.

## 1.5.2

## 1.5.1

## 1.5.0

### Minor Changes

- c515e3e: Add a domain-event backbone with project webhooks and in-app notifications.

  Services publish catalogued events into a transactional outbox that drives signed webhook delivery and preference-aware notifications. The release covers IAM CRUD and assignment events, API key rotate (`api_key.rotated`), CDM import event suppression with `project_sync.completed` / `project_sync.failed` summaries, and dashboard UI for subscriptions, deliveries, and the notification center.

## 1.4.2

## 1.4.1

### Patch Changes

- 4fcca1d: Separate shareable organization invitation links from email-delivered verification proof so copied invitation links cannot auto-verify an email address.

## 1.4.0

### Minor Changes

- fd61e91: Add CDM email identity imports for project sync jobs.

  CDM users with `findBy: email` now resolve through the global email authentication catalog, creating an unverified passwordless email authentication method when needed. Project OAuth email magic-link proof verifies imported email methods, and the docs/schema now describe the global identity semantics.

## 1.3.3

## 1.3.2

## 1.3.1

## 1.3.0

## 1.2.0

## 1.1.7

## 1.1.6

## 1.1.5

## 1.1.4

### Patch Changes

- 6abd436: Skip `su-exec` in the API Docker entrypoint when the container already runs as a non-root user, fixing startup on Kubernetes with `securityContext.runAsUser`.

## 1.1.3

### Patch Changes

- 8c9af41: Skip storage directory chown in the API Docker entrypoint when the container is not running as root, so Kubernetes deployments with `readOnlyRootFilesystem` and `securityContext.runAsUser` can start successfully.

## 1.1.2

### Patch Changes

- 01e0ed1: Fix GraphQL codegen duplicate schema types by splitting `schema-types` and operation outputs. Compile the API for production Docker images (replace `tsx` runtime), align REST routes and web hooks with generated types, and fix demo storage volume permissions via entrypoint.

## 1.1.1

## 1.1.0

## 1.0.0

Initial public release of GraphQL schema and generated TypeScript types.
