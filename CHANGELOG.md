# Changelog

All notable platform releases (apps, Docker images, and publishable npm packages) are documented here.
Package-specific histories also live under `packages/@grantjs/*/CHANGELOG.md`.

## 1.36.0

### Platform

**Docker images:** tagged `:1.36.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.36.0** (fixed group with apps).

### Minor Changes

- 0120ef0: Creating a project user (GraphQL `createUser`, REST `POST /api/users`) accepts an optional `password`. It is project-scope only, must meet the password policy and requires `ProjectUser:SetPassword` in addition to `User:Create`. The credential is written in the same transaction as the create, through the same call the set-password operation uses (source `admin-set`), so a failed write creates no user. The value is never returned, logged or placed in an event, an audit row or an error. The permission check that guards the `email` field is now one helper shared by both fields.

  An operator-set address (create with an `email`, set email) that is already used by a member of the same project is now refused up front with a 409 `ConflictError` whose `reason` is `EMAIL_HELD_BY_PROJECT_MEMBER` (GraphQL `extensions.reason`, REST body `extensions.reason`), before anything is written. Before, a create ended in the link step, whose second call was refused for the same cause and left a user without the address behind. An address held by someone outside the project keeps the generic conflict.

### Patch Changes

- 0120ef0: Add optional password and confirm fields to the project user create form, shown when the operator may set passwords. An email conflict resolved by linking drops the typed password and says so.

  When a member of the project already uses the typed email address, the form no longer offers the link step (it could only fail and leave a user behind): it says so on the email field and in a toast, and creates nothing.

- 0120ef0: List views and relation tables open an entity's page from anywhere on its table row or card, instead of from a go-to button. The row or card is a real link (Cmd/Ctrl-click and middle-click open a new tab, Enter opens it from the keyboard), while its menu, copy buttons, count chips and other controls keep working on their own.

- 0120ef0: The project user detail page has a Sign-in card with the user's sign-in methods (moved out of the General card) and the Set email and Set password actions, shown when the operator holds `ProjectUser:SetEmail` or `ProjectUser:SetPassword`. After a set the page refreshes; when Set email ends in a link to an existing user, it opens that user's detail page.

  Set email no longer offers the identity link when a member of the project already uses the address; it says so instead.

- 0120ef0: List cards and tables show their audit trail as ordinary fields: Created and Updated rows on every card (in the field picker, visible by default, last) and two columns, Created and Updated, in every table, each with the full timestamp on hover. The card footer is gone. An entity's ID is no longer on the card or in the table: "Copy ID" is the first item of the actions menu (button and right-click) on every list, including signing keys. Client IDs of API keys and apps show as a copy button only on cards. API keys list Role (or "None") and Permissions (a count with the list on hover) separately. Hovering a card no longer shows a stray tooltip with the entity name.

- 0120ef0: Card views show each field's label and value on one row (long values such as client IDs and URLs stay stacked), API key status uses the same icon as Resources status through one shared label, and users' authentication methods and apps' enabled providers show as a count with the list on hover.

- 0120ef0: Show the centered card skeleton, instead of a "Loading..." line or a spinner, while these views load: project branding, project OAuth connections, project app test, sync job detail (and its payload and snapshot cards), organization settings, account settings, a project membership's settings, and the MFA devices and recovery codes cards.

- 0120ef0: On a phone, the header menu lists Notifications as a link-style row like the other items (with the unread count as a badge) and the app version sits next to the menu button instead of inside the menu. The columns/fields toolbar button follows the other toolbar buttons: full width with its label on a phone, icon-only on tablets and small desktops.

- 0120ef0: The actions column of list and relation tables stays pinned to the right edge while the table scrolls sideways, so a row's menu is always reachable. Right-clicking a table row or a card opens its actions menu at the pointer; right-clicking a link, a text field or selected text, Shift+right-click and touch long-press keep the browser's own menu.

## 1.35.5

### Platform

**Docker images:** tagged `:1.35.5` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.5** (fixed group with apps).

### Patch Changes

- afdd5c7: The project user list search now finds a user by an address set after the row was built, and no longer by a replaced one. The search text is rebuilt after set email, create with an email, an identity link (the moved row) and the self-service add and remove of an address; an unchanged row is no longer rewritten.

- afdd5c7: A user's project list search now follows an address change in every project the user belongs to, not only the one the change was made in. The address writes (set email, create with an email, an identity link, the self-service add and remove of an address) enqueue a new `project-user-search-document-repair` job after they commit. The same job, run once by hand (a dry run first), repairs rows written before this; Docker and Kubernetes run it with `node dist/run-project-user-search-document-repair.js`, AWS by invoking the jobs function. See Deployment overview.

- afdd5c7: The `project-user-search-document-repair` job writes a row's search text only if the text is still what the job read, so two repairs for the same user, or a repair and an import, can no longer leave older text written last. A row changed in between is re-read and retried once, then left to the other writer and counted as `conflicts` in the job result. The job's per-user membership scan now uses a partial index on `project_users (user_id, id)` (migration `0099`).

## 1.35.4

### Platform

**Docker images:** tagged `:1.35.4` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.4** (fixed group with apps).

### Patch Changes

- e8c53b0: The Grant chrome uses the shield-G mark: a two-piece header (blue mark + wordmark), a blue-G email header with Grant in the footer, and a 16/32/48 bleed favicon that still reads at 16px. Email buttons and links use `#2B65FC` (light `--primary`) instead of `#2563eb`.

- c8c558e: Docs nav uses the two-piece shield-G mark and wordmark. The home hero uses the Glass 3D wide banner on desktop and the close-up on tighter viewports. OG/Twitter cards crop the wide banner to 1200×630. The README uses the 01 disc. Docs brand tokens use `#2B65FC`.

- f9678e8: The sign-in help accordion lists every configured social OAuth provider (GitHub and Google) and omits a provider when its client ID and secret are not set.

- f9678e8: Sign-in provider docs note that the login help accordion only mentions OAuth providers that are configured.

## 1.35.3

### Platform

**Docker images:** tagged `:1.35.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.3** (fixed group with apps).

### Patch Changes

- 7b4f096: The create-user page offers the identity link when the address is already held by another user. An operator with `ProjectUser:LinkIdentity` in an organization project is asked to link: the page cannot know beforehand who holds the address, so the confirm step says the link is refused unless that user is an organization member not yet in the project. On confirm the user is created without the address and then linked, so a refused or failed link leaves the user in the project without an address and tells the operator to use Set email; on cancel nothing is created. Without the permission, or in an account project, the page explains the conflict instead of showing the raw API text. The confirm step is shared with the set-email dialog.

- 4b3c1ab: A failed GraphQL operation is sent once. The Apollo error link re-sent every operation it did not handle itself, so a refused mutation (a `CONFLICT` on create user, a validation error) reached the API twice and counted twice against rate limits. The link now re-sends an operation only after a successful session refresh or a verified MFA step-up; every other error reaches the caller once.

- 7b4f096: The identity link section of the CDM import and export guide notes that the create-user page offers the same link.

## 1.35.2

### Platform

**Docker images:** tagged `:1.35.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.2** (fixed group with apps).

### Patch Changes

- 2ebdef2: A CDM import no longer touches a user's tag pivots on other projects. `user_tags` rows are global and a person can belong to several projects, but the import handed every pivot of the user to `syncTagPivots`, so naming a primary tag cleared the primary flag on another project's tag, and two projects importing at once (one tearing down its tags while the other updated the same pivot) failed with `Cannot read properties of undefined (reading 'id')`. The import now limits a user's existing pivots to the importing project's tags. `PivotRepository.update` also throws `NotFoundError('Relationship')`, as `softDelete` does, when no live row matches, instead of returning `undefined`.

## 1.35.1

### Platform

**Docker images:** tagged `:1.35.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.1** (fixed group with apps).

### Patch Changes

- 776b0a7: An API key's Permissions preview names Grant scopes by their resource again (`User · Query`, German `Benutzer · Query`) instead of the raw i18n key (`resources.names.user · Query`), in the card and table views. `PermissionLabel` showed a permission's resource name as it arrived, and a seeded catalogue resource arrives as an i18n key. The labels, their titles and the previews' order now use the translated name, and so do the Name and Resource columns and the go-to link labels of the role, group and user Permissions cards. A Grant scope is not an entity of the project, so in the preview, and in the Grant scopes card of the key's page (role and permission keys), it links to its resource in the new Grant scopes section of the API keys docs, in a new tab; a project scope still links to its permission page. The docs section lists each catalogue resource's actions with the standard organization and account roles that hold them, and a test keeps it in step with the catalogue. `resources.names.projectApp` is added in English and German.

## 1.35.0

### Platform

**Docker images:** tagged `:1.35.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.35.0** (fixed group with apps).

### Minor Changes

- 823153a: The relationship lists a detail page pages through take the matching list's search and sort: `Group.users`, `Group.roles`, `Role.users`, `Permission.users` and `Permission.groups` accept optional `search: String` and `sort` (`UserSortInput`, `RoleSortInput`, `GroupSortInput`), passed to the users, roles and groups lists, so they search and sort exactly as those lists do (a user search matches the project's display name and email). Without `sort` they stay sorted by name. `Group.userCount`, `Group.roleCount`, `Role.userCount`, `Permission.userCount` and `Permission.groupCount` accept an optional `search`, so a searched list knows its total. A searched count tells who matches, so it is checked like its list (`User:Query`, `Role:Query`, `Group:Query`); without `search` a count resolves as before. Both arguments are additive; existing queries are unchanged.

- 3a4e4ba: Relationship lists name a permission by what it allows: the resource and the action (`Policy · policyget`) instead of the permission's name, which for an imported permission is often its owner's name, so a group's list no longer repeats the group's name on every row. A permission without a resource shows its name with the action; a permission with a condition gets a small filter mark. One `PermissionLabel` is used by the Permissions chips of the group and user lists, an API key's permissions chip and the Permissions cards of group, user and role pages; the cards' Action column, hidden by default, is folded into the label. Chip previews are ordered by resource, then action, then name. `GetGroupRelationsPreview` and `GetUserRelationsPreview` select each permission's `action`, `resource { id name }` and `condition`, and `GetApiKeys` its `condition`. German strings for the group Permissions card are added.

- d004d1e: The permission pickers in the New group, New role and New user forms show **Resource**, **Action** and **Condition** columns by default, so permissions that share a name (often an imported permission's owner) can be told apart before they are added. The columns use the table's existing column settings and can still be hidden. The condition chip reads _Yes_ or _No_ instead of _Has condition_ or _No condition_: _Yes_ is filled and opens the condition, _No_ is an outline chip; the tooltip and the accessible name keep the full wording. German strings for the group Permissions card are added.

- 0709536: A count chip's **View all** opens the entity's page at the card for that relation instead of at the top. Every relationship card on the user, role, group and permission pages has an anchor named after its relation (`#users`, `#roles`, `#groups`, `#permissions`, `#tags`, and `#api-keys` on a user's page); the page scrolls the card to just below the sticky header once it has rendered and opens it if it was collapsed, also on back, forward and a pasted URL. `FeatureModuleCard` takes the anchor as a prop, and one hook does the scrolling.

- 71a6106: Every relationship card on the user, role, group and permission pages has the list pages' toolbar: refresh, search, sort and the column menu. The read-only cards (a group's Members and Roles, a role's Users, a permission's Groups and Users) gain all four, searching and sorting in the API through the relationship lists' new `search` and `sort`, with the page count following the search; the cards that assign gain the sort control their stores already held. Each card uses the matching list page's own sorter (`UserSorter`, `GroupSorter`, `RoleSorter`, `PermissionSorter`, `TagSorter`, which now also take a card's own sort), and the API keys card shows its sorter again. Users cards show Name and Email as two columns, with "—" for a user without an Email sign-in; Groups and Roles cards add a Description column, hidden by default. The Permissions cards of group, user and role pages show the same columns as the permission pickers (Name, Resource, Action, Condition), so the name cell shows the permission's name rather than the resource-and-action label, which stays in the chips. `GetGroupRelationsPreview`, `GetRoleRelationsPreview` and `GetPermissionRelationsPreview` take `$search` and a sort per relationship and select `description` for groups and roles.

## 1.34.0

### Platform

**Docker images:** tagged `:1.34.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.34.0** (fixed group with apps).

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

- ce499b1: A CDM export now lists each user once, and an export-import cycle no longer adds users.

  A user that an import created and that has roles, groups or permissions used to be exported twice: with its assignments, and again as a bare entry under a generated key. Importing that export created the bare entry as a new user with no membership, and the next export named it under yet another key, so every cycle added users. The export now writes each user once, under the key the import gave it, and drops a bare entry whose user is already exported with assignments (matched by user id). A created user with no assignment still appears once, bare.

  A user matched by email address or by `grantUserId` is now exported under its import key (read from the project membership first, then the global user) instead of by Grant user id. An export never names a deleted user.

  A permission's `groups`, `tags` and `primaryTag` are no longer copied into its metadata on import, and an export drops them from permission metadata: they come from the tag and group links only. Exports of rows written by earlier imports no longer name tags that the document does not define.

  The export reference now says that `resources` and `permissions` also list the catalog rows linked to the project.

- f68572c: A CDM export keeps the keys of tags, resources and permissions, and exports every group of a role. An import keeps a role's group under the key the document gave it.

  Tags, resources and permissions an import created are now exported under the key the document gave them, as roles and groups already were, so the keys stay the same across exports. Any other row gets a generated key built from its kind and Grant id alone: renaming a tag, recolouring it or changing a permission's action no longer changes it. Every reference (role, group and user permissions, tags in every section, a permission's resource) uses the same key. A generated key for a role or group no longer depends on its name either, so a key an earlier export generated for a role, a group or a permission may differ in the next one.

  A role linked to several groups used to export only the first one, in no fixed order. It now exports every live group of the project, sorted by group key, and each exported group carries its own metadata beside `grantGroupId`.

  An import now creates a group named by `roles[].groups` from its `groups[]` entry under the document's group key (it used to take the role's key), keeps the group's own metadata, and creates a group several roles name once and links it to each. A role keeps only the permissions no group of its own supplies as direct permissions; a group keeps the permissions its entry lists.

  A document whose `roles[].groups` names a key with no `groups[]` entry is now refused, naming the role and group position, as `users[].groups` is. It used to be ignored silently.

## 1.33.0

### Platform

**Docker images:** tagged `:1.33.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.33.0** (fixed group with apps).

### Minor Changes

- 6e6387d: Roles, groups and users show what they are assigned to, as count chips that preview on hover.

  - **Schema:** `Role.userCount`, `Group.roleCount` and `User.groupCount`, plus the lists behind the first two: `Role.users` and `Group.roles`, each with `page` and `limit`. Counts are direct relations only. A role's users are those it is assigned to directly (`user_roles`), not users who get it some other way. There is no project table for role assignments, so in a project (and in an organization) they are the global assignments of that scope's users. A group's roles are the scope's roles that include the group. A user's groups are their direct groups in the scope, not those a role brings.
  - **Authorization:** `Role.users` checks `User:Query`, the users list's own permission, and `Group.roles` checks `Role:Query`, the roles list's. Without it the field is an authorization error; the counts still resolve.
  - **API:** the role, group and user lists count a page at once, one grouped query per count. REST takes the counts in `?fields=` (`userCount` on roles, `roleCount` on groups, `groupCount` on users).
  - **Database:** partial indexes (`WHERE deleted_at IS NULL`) on `user_roles (role_id)` and `role_groups (group_id)`. A user's groups already use the unique `user_groups (user_id, group_id)` index.
  - **Web:** the role list has a Users chip, the group list a Roles chip, and the user list Groups and Permissions chips. They open like the other relationship chips. A user's chips list their direct groups and permissions of the scope. A viewer who may not list users or roles sees the count and "Not available".
  - **Operations:** `GetRoleRelationsPreview` takes `$withUsers`, `$page` and `$limit`; `GetGroupRelationsPreview` takes `$withRoles`; `GetUserRelationsPreview` takes `$withGroups` and `$withPermissions`. Each has a default, so existing callers are unchanged. `getUsersList` also selects `permissionCount`, and `Me` selects `groupCount` for the account owner.

- 30b0af6: Role and group detail pages list who and what they are related to, read-only.

  - **Role page:** a _Users_ card with the users the role is assigned to directly, each shown with their email beside the name.
  - **Group page:** a _Roles_ card with the roles of the scope that include the group.

  The cards page ten at a time and link each row to its own page. They edit nothing: roles are still assigned on the user's page, and groups are still added to a role on the role's page. A viewer who may not list users or roles sees "Not available". The cards read `Role.users` and `Group.roles` through the documents the list chips already use.

- 4584eb5: Users in relationship lists show their email, and metadata cards are the same on every detail page.

  - **User label:** wherever a relationship lists users (the Users chip's preview on the group and permission lists, and the Users and Members cards on permission and group pages), each user shows as their name with the email muted beside it. Names are not unique, so the email tells two people of the same name apart. A user with no Email sign-in method shows the name alone. One shared `UserLabel` renders it. The preview documents select `authenticationMethods { provider providerId }` for users. Who may see the users is unchanged: the fields still require `User:Query`.
  - **Metadata cards:** user, role, group and permission detail pages share one metadata card. It starts collapsed. Its JSON editor grows with its content up to `JSON_EDITOR_MAX_HEIGHT` (the cap the sync-job editors already use) and then scrolls inside itself. The permission condition editor takes the same cap.
  - **Permission metadata:** the permission page gets a metadata card, saved through the existing `updatePermission`. `GetPermissions` and `UpdatePermission` now select `metadata`.

## 1.32.1

### Platform

**Docker images:** tagged `:1.32.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.32.1** (fixed group with apps).

### Patch Changes

- aaedbb7: `REDIS_KEY_PREFIX` now namespaces every Redis key the API writes; it was read but never applied. Cache keys become `<prefix><entity>:…` (unchanged at the default `grant:`), and the BullMQ queue moves from `bull:grant-jobs` to `<prefix>bull:grant-jobs`. The queue also honours `REDIS_DB` now, as the cache already did. Two deployments sharing one Redis server previously shared one job queue and one cache namespace: a `project-sync` import taken by the other deployment's worker failed its tenant check against the wrong database and stayed `PENDING`. Give each deployment its own `REDIS_KEY_PREFIX` to keep them apart.

  Upgrading moves the queue to a new key, so jobs still queued under `bull:grant-jobs` at deploy time are not picked up; recurring jobs are re-registered under the new prefix at startup.

## 1.32.0

### Platform

**Docker images:** tagged `:1.32.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.32.0** (fixed group with apps).

### Minor Changes

- 6e4a0a1: A CDM export can be imported again when its users have API keys. An export writes `clientSecret: null` on every key, which the import used to reject for the whole document. A key without a secret now creates nothing: the importing project's key that matches by `key` or `clientId` is left as it is (counted in `projectUserApiKeysUnchanged`, and not deleted on replace), and a key with no match is skipped. `SyncProjectResult.projectUserApiKeysSkippedNoSecret` counts the skipped keys, and the import job's result card shows it. Everything else in the document imports. Keys that carry a secret behave as before.

- 366553f: Permissions and groups show who and what they are assigned to, as count chips that preview on hover.

  - **Schema:** `Permission.groupCount`, `Permission.userCount` and `Group.userCount`, plus the lists behind them: `Permission.groups`, `Permission.users` and `Group.users`, each with `page` and `limit`. User counts are direct assignments only. A user who gets a permission through a group or role is not counted, and neither is a group member through a role. In a project the counts read the project's own assignments (`project_user_groups`, `project_user_permissions`, joined to the live global row, as authorization does). In an organization they read the organization's users.
  - **Authorization:** `Group.users` and `Permission.users` check `User:Query`, the users list's own permission, and `Permission.groups` checks `Group:Query`. Without it the field is an authorization error; the counts still resolve.
  - **API:** the group and permission lists count a page at once, one grouped query per count. REST takes the counts in `?fields=` (`userCount` on groups; `groupCount` and `userCount` on permissions).
  - **Database:** partial indexes (`WHERE deleted_at IS NULL`) on `group_permissions (permission_id)`, `user_groups (group_id)`, `user_permissions (permission_id)`, `project_user_groups (project_id, group_id)` and `project_user_permissions (project_id, permission_id)`.
  - **Web:** the permission list has Groups and Users chips, and the group list has a Users chip. They open like the other relationship chips. A viewer who may not list users sees the count and "Not available".
  - **Operations:** `GetGroupRelationsPreview` takes `$withUsers`, and `GetPermissionRelationsPreview` takes `$withGroups`, `$withUsers` and `$withTags`. Each has a default, so existing callers are unchanged.

### Patch Changes

- 075fba4: A CDM export of a project whose roles or groups an earlier import created can be imported again. The export named such a role by a generated key in `roles[]` but by the importer's key in `users[].roles`, so the re-import failed with `Unknown roleTemplateKey`. A group that a role links and a user is also directly assigned had the same split between `groups[]` and `users[].groups`. Roles and groups now have one export key wherever they are named: the importer's key when an import created them, otherwise the generated `cdm-role-…` / `cdm-group-…` key as before.

- b99c252: A CDM import no longer invents a description for an imported group. A group without a `description` (and, for a role template's group, without a role description or display description) now stores none, instead of `Imported group <key>` or `Imported group for <key>`, and its search document no longer carries that text. The group's import marker in `metadata.cdmImport` still records where it came from. Re-running a `replace` import recreates the groups without the generated text.

- 2c0bda0: The permission list shows whether each permission has a condition, in a new Condition column (table) and field (cards). The chip reads "Has condition" or "No condition". A permission with a condition opens like the relationship count chips, on hover after a short delay, focus or tap, and shows the condition as read-only JSON to scroll and copy. Without a condition the chip opens nothing. The list already loads `condition`, so nothing more is fetched. The chip-and-popover behaviour the count chips used is now one shared `ChipPopover`, which both build on.

- f37775d: Permission and group detail pages list who and what they are assigned to, read-only.

  - **Permission page:** a _Groups_ card and a _Users_ card.
  - **Group page:** a _Members_ card.

  Each card pages ten at a time, and each row links to its own page. Nothing is edited there: assignments stay where they are made today, on the user's and group's pages. A viewer who may not list the related users or groups sees "Not available". The cards read the same documents as the list's count chips. `GetGroupRelationsPreview` and `GetPermissionRelationsPreview` now take `$page` and `$limit`, with defaults of 1 and 10, and select the count alongside the related items.

## 1.31.1

### Platform

**Docker images:** tagged `:1.31.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.31.1** (fixed group with apps).

### Patch Changes

- 84b7dc4: A CDM import now tags a group that only users reference (`users[].groups`, listed by no role). The group's `tags` and `primaryTag` are linked as they are for a group a role lists. Before this fix, such groups were created without tags. A group tag missing from the document's `tags` section now fails the import, as it does on the role path. Re-running a `replace` import recreates the groups with their tags.

## 1.31.0

### Platform

**Docker images:** tagged `:1.31.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.31.0** (fixed group with apps).

### Minor Changes

- d50fd6c: Organization ownership can be transferred. The current owner hands the Organization Owner role to another member with `transferOrganizationOwnership` (GraphQL) or `POST /api/organizations/{id}/ownership-transfer` (REST), and either keeps a role below Owner or leaves the organization. An organization always has exactly one owner: the new owner gets Owner first, concurrent transfers serialize, and the caller must be a signed-in user who holds Owner (not an API key). The new owner must be a current, active member with a verified email. Refusals carry a stable `reason` (`OWNERSHIP_TRANSFER_*`) and a translation key. The transfer is gated by the new permission `Organization:TransferOwnership`, held by the Owner group only, which reaches existing databases through `db:seed` (no migration), and by the email and MFA guards of `deleteOrganization`. It publishes one `organization.ownership_transferred` event (webhook-subscribable; notifies both the previous and the new owner, in-app and by email, en/de) and one audit entry, with user ids and role ids only. `BadRequestError`, `NotFoundError` and `ConflictError` gain an optional `reason`, returned in the error `extensions`. The CLI lists the new operation. The organization Settings page gets an **Ownership** section (owner only): pick the new owner, choose the role you keep or leave, confirm by typing the organization name; refusals show the API's reason in English or German.

- a2955da: Organizations have a dedicated **Settings** page (`/dashboard/organizations/{organizationId}/settings`) with a **General** section (name and logo, the same mutation and picture upload as the Edit dialog), a **Security** section (the "Require MFA for sensitive actions" switch, moved out of the Edit dialog, same mutation and MFA step-up) and a **Danger zone** section with **Delete organization**. Deleting now asks you to type the organization **name** instead of its id, and is available only to callers who hold `Organization:delete`.

  The Edit dialog keeps only name and logo and no longer sends `requireMfaForSensitiveActions`, so saving it cannot change the MFA requirement. The organization row menu replaces **Delete** with **Settings**.

### Patch Changes

- 08a070f: The account menu (bottom left) links the Notifications settings page, like the settings sidebar does.

- d36f770: `pnpm dev` works again on a fresh clone. The web app and the Config app now run `next dev --webpack`, like their builds, because the schema's ESM `.js` specifiers resolve only through the webpack alias (Next 16 defaults to Turbopack). The root `dev` task now builds workspace dependencies first, so packages consumed from `dist` (`@grantjs/client`, `@grantjs/server`) exist before the apps start.

## 1.30.5

### Platform

**Docker images:** tagged `:1.30.5` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.5** (fixed group with apps).

### Patch Changes

- db36e20: Published `@grantjs/schema` type entry points now use explicit `.js` relative specifiers (directory barrels as `./name/index.js`), including graphql-codegen output, so `moduleResolution: "nodenext"` / `"node16"` consumers resolve schema re-exports instead of `any`.

- db36e20: Published `@grantjs/client` and `@grantjs/server` type declarations now use explicit `.js` relative specifiers and keep `@grantjs/schema` as a package import, so `moduleResolution: "nodenext"` / `"node16"` consumers type-check against real types instead of `any`.

## 1.30.4

### Platform

**Docker images:** tagged `:1.30.4` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.4** (fixed group with apps).

### Patch Changes

- 3bb03dd: A person who takes over an identity Grant created without them now sees the name a new sign-up would have, not the name an import gave them:

  - **CDM import:** a user the import creates gets the name a first-time sign-up would. That is the address before `@` for `findBy: email`, and `User` for `findBy: key`. The import never writes the document's `name` to the global user; it stays the project's display name.
  - **Export:** CDM export reads each user's project display name, falling back to the global name, so an import followed by an export gives the document's names back.
  - **Claim:** claiming an unverified identity gives the person the name of the sign-up path they claim through. Google and GitHub claims (console or project app) use the provider's profile name. Registering from an organization invitation uses the address before `@`. It is an ordinary user update with an audit row, and only when the name differs. Later sign-ins, connecting a provider and accepting invitations never rename.

  Users imported by earlier releases keep the document's name as their global name until they claim the identity.

## 1.30.3

### Platform

**Docker images:** tagged `:1.30.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.3** (fixed group with apps).

### Patch Changes

- 7365de2: A CDM import no longer renames users. The import writes a user's global `name` only when it creates the user, seeded from the document's trimmed `name`; after that the name belongs to the person. Before, a later import renamed a user that an earlier import of the same project had created whenever the document's name differed, even after the person was invited, signed up, claimed the identity or changed their own name, so they could find the document's name on their account. The document's name still reaches the project as the membership's `display_name` (`projectDisplayNamesUpdated`), which is what the project shows. `SyncProjectResult.usersRenamed` is deprecated and always 0 (GraphQL `@deprecated`, OpenAPI `deprecated`).

## 1.30.2

### Platform

**Docker images:** tagged `:1.30.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.2** (fixed group with apps).

### Patch Changes

- 2a4b66a: Invited people can sign up with Google or GitHub on a closed install (`AUTH_PUBLIC_SIGNUP_ENABLED=false`). A first-time sign-up is admitted when the provider is authoritative for the address and a pending, unexpired organization invitation exists for it in any organization; the verified address is the mailbox proof. The OAuth callback passes it to `register` as a trusted argument that REST and GraphQL callers cannot set. Previously the sign-up failed with `PUBLIC_SIGNUP_DISABLED`.

## 1.30.1

### Platform

**Docker images:** tagged `:1.30.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.1** (fixed group with apps).

### Patch Changes

- ed47089: The set-email dialog offers to link a project user to the existing identity only when the user has no sign-in method of its own, the only case the link accepts. For a user with its own sign-in, the conflict now says that another user has the address and this user cannot be linked to them. The API's refusal for that case is reworded ("has its own sign-in, so it cannot be replaced by another identity").

- ed47089: Entity context menus no longer disappear or spin: the menu button is always there and enabled, the open menu shows a loading row while the user's permissions are checked, then the allowed actions, or "No actions available" when there are none. Applies to every entity list (API keys, groups, members, organizations, permissions, project apps, project sync jobs, projects, resources, roles, tags, users, webhooks).

- ed47089: Breadcrumbs show the full path on every dashboard page: the API key detail page now ends with the key's name (it stopped at "API Keys"), projects under a personal account have a crumb for the account, and Notifications, Branding, OAuth connections and the settings sub-pages (Profile, Security, Preferences, Privacy) have their crumb. A crumb names the loaded entity only when it is the one in the path, so a previously opened entity's name no longer shows on another one's page.

- ed47089: Every card view with body fields now lets you show, hide and reorder them from the toolbar's "Fields" picker: API keys, groups, members, permissions, project apps, project sync jobs, projects, resources, roles, signing keys and webhooks (organizations and tags cards have no body fields). The Project Apps and Signing Keys toolbars gain the picker. On the API keys page, switching between table and cards no longer leaves the picker empty.

- ed47089: Card views can show, hide and reorder their cards' body fields, like table columns: in card view the toolbar's picker lists the fields (labelled "Fields"), and the choice is saved per list and browser, with a reset. The card header and footer stay fixed. Users cards first; the other lists follow.

- ed47089: Every relationship count in the dashboard lists previews what it counts. The tag counts on organizations, projects, resources and project apps open on hover, focus or tap and list those tags, and an API key granted permissions shows "Permissions (n)" as a chip listing them, each linking to its page (cards, table and the key's detail page). A resource's "6 actions" lists its actions the same way. These lists already load the items, so nothing is fetched. Role and permission names in every preview are translated even when the API sends their key in a different casing (`permissions.names.Group.Read`). A test fails when a list shows a relationship count without a preview.

- ed47089: Relationship count chips preview what they count. Hovering (after a short delay), focusing or tapping "3 roles" on a user, "2 groups" on a role, "6 permissions" on a group, or a tag count on users, roles, groups and permissions fetches that one entity's relationship and lists up to ten items, each linking to its detail page (tags as chips), with "View all" to the entity's page when there are more. Nothing is fetched before that. `@grantjs/schema` adds the four operation documents behind it (`GetUserRelationsPreview`, `GetRoleRelationsPreview`, `GetGroupRelationsPreview`, `GetPermissionRelationsPreview`); the GraphQL schema itself is unchanged.

- ed47089: The users list shows a user's email at a glance: the address of their Email sign-in method is the second line of the user card header, and the users table has an Email column (after Name, and like any column it can be hidden or moved; someone with a saved column order finds it at the end). Users who sign in only with GitHub or Google show nothing there; the sign-in method badges are unchanged.

## 1.30.0

### Platform

**Docker images:** tagged `:1.30.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.30.0** (fixed group with apps).

### Patch Changes

- 8e93d56: Link a project user to the existing identity that holds an email address: `linkProjectUserIdentity` (GraphQL) and `POST /api/users/:id/link-identity` (REST), under the new `ProjectUser:LinkIdentity` permission (Owner and Admin by default), in organization projects. When set-email is refused because another member of the organization holds the address, the operator can make that identity take over the project user's membership of the project: roles, groups, permissions, tags, API keys, the project password and the CDM import marker move with the membership row, and the project user, which must not be able to sign in, is retired. The next CDM import resolves the same key or address to the identity and creates nobody. Publishes `project.user_identity_linked` (ids only) and no removal or deletion event; the identity's address gets a notice. Counts against the set-email rate-limit bucket.

- 8e93d56: The project user set-email dialog offers to link the user to the existing identity when another member of the organization already holds the address (`ProjectUser:LinkIdentity`, organization projects): a confirm step explains what moves and that the project user is removed. Without the permission, the conflict now says that another user has the address. Labels for the `LinkIdentity` permission and the `project.user_identity_linked` webhook event, in English and German.

### Minor Changes

- 8e93d56: Add the `linkProjectUserIdentity` mutation and its `LinkProjectUserIdentityInput` (organization project scope only): link a project member that cannot sign in to the existing identity of the organization that holds an email address. That identity takes over the member's membership of the project, and the member is retired. Publishes `project.user_identity_linked`, never a removal or deletion event.

- 8e93d56: Add the webhook-only `project.user_identity_linked` event: a project member was replaced by the existing identity that holds an email address. `data.after` carries `projectId`, `fromUserId` and `toUserId` only, never the address or an import key; it is not a removal.

## 1.29.3

### Platform

**Docker images:** tagged `:1.29.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.29.3** (fixed group with apps).

### Patch Changes

- 368d8ec: GitHub sign-in now calls the API at `GITHUB_API_URL` (default `https://api.github.com`) for the user and email lookups. The setting was read but ignored, so a GitHub Enterprise Server or a stub IdP could not be used.

## 1.29.2

### Platform

**Docker images:** tagged `:1.29.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.29.2** (fixed group with apps).

### Patch Changes

- 1148303: Extend the detail-page go-to links to the remaining relationships that have a detail page. A permission's resource now has an open button next to it inside a project (resources have no organization-level page, so none shows there). On a scope-based API key, rows in the Project scopes card link to that project permission; the Grant scopes card and the permissions of a role-based key stay without links. On an app, a scope row links to its project permission when exactly one permission has that resource and action; when several share it, the row shows no link rather than guess.

- 1148303: Add a go-to link to the relationship tables of the dashboard detail pages. The roles, groups and permissions tables on a user, the groups and permissions tables on a role, and the permissions table on a group now end in the same open button the list pages use, which leads to that role, group or permission's own detail page. It is a regular link, so Cmd/Ctrl-click or middle-click opens it in a new tab, and each one is labelled with the entity type and name for screen readers. The column always stays last and is not offered in the column picker.

## 1.29.1

### Platform

**Docker images:** tagged `:1.29.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.29.1** (fixed group with apps).

### Patch Changes

- 9847672: Fix onboarding for people whose address already exists in Grant as an unverified identity with no platform password, such as users a CDM import or an operator created. Every console path refused them: register failed with `An account with this email already exists`, password login had no credential to check, and Google or GitHub failed with `Email is not verified`. The only way in was a password reset followed by a login from the invitation link.

  Such an identity can now be claimed on a mailbox proof:

  - **OAuth** (console and project apps), when the provider is authoritative for the address: Google for a Gmail address or an address in the Workspace domain it reports in `hd`, GitHub for an address it lists as verified.
  - **Register from an organization invitation**, whose link carries an emailed proof token: the person sets their platform password and is signed in.

  A claim is allowed only when the Email method is unverified, its address equals the proven one exactly, and the user has no other authentication method and no MFA factor. It marks the method verified, removes the platform credential and revokes every session set before the proof, so an account someone pre-registered with another person's address cannot survive that person's sign-in. The user id, memberships, roles and project credentials stay. Anything that does not qualify fails as before.

## 1.29.0

### Platform

**Docker images:** tagged `:1.29.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.29.0** (fixed group with apps).

### Minor Changes

- b2da89c: A project API key that holds `OrganizationMember:Query` can read the members of its own organization, read-only. `organizationMembers` (GraphQL and `GET /api/organization-members`) now accepts an `organizationProject` scope (`organizationId:projectId` as the scope id): the organization is derived from the scope id and the project must belong to it. The key can name only its own project scope, so it cannot read another organization's members, and a key without the permission is still refused. The transport guards are unchanged, and the member mutations and invitations still take an organization scope only. A receiver that mirrors Grant into another system can use this to resolve the display names of the members who acted in its project.

## 1.28.0

### Platform

**Docker images:** tagged `:1.28.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.28.0** (fixed group with apps).

### Minor Changes

- 23282ff: The Integration Guide now completes Project OAuth inside the docs, and readers can sign up from it. Step 9 registers the new OAuth Callback page (`/docs/integration/oauth-callback.html`) as the project app's redirect URI. A new Step 10 starts the authorization-code flow with an S256 PKCE challenge through `@grantjs/client`'s `signInWithProjectApp`. The callback page exchanges the code and shows the token's `Document` permissions with `GrantClient.can`. Before this, the guide sent no PKCE challenge, so the flow could not complete. The API Configuration panel gains a **Sign up** tab (`POST /api/auth/register`), which checks whether the instance allows public sign-up. It also shows an email-verification notice with a resend button, because the Organization flow needs a verified email.

  The standalone client example (`packages/@grantjs/client/examples/nextjs`, served at `/example`) is retired, together with its `example-nextjs` image, its release and deploy steps, its compose services, its gateway routes and the Helm chart's `example` component. The image is no longer published. Deployments that set `example.*` chart values or route `/example` can drop them. Project apps created by earlier versions of the guide still list `/example/callback`, so readers run Step 9 again.

## 1.27.1

### Platform

**Docker images:** tagged `:1.27.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.27.1** (fixed group with apps).

### Patch Changes

- bcfed93: Fix an intermittent deadlock when a user is hard-deleted (`DELETE /api/me/accounts` with `hardDelete`, admin user deletion, data-retention cleanup) while the event relay is fanning out that user's own events into notifications. The two transactions took the same locks in opposite order:

  - The relay claims `event_log` rows, then the notification insert's foreign-key check locks the recipient's `users` row.
  - The delete locks the `users` row, then `ON DELETE SET NULL` updates the same `event_log` rows.

  Postgres aborted the delete, and the request failed with a 500. The hard delete now locks the user's `event_log` rows first, in the relay's order, so it waits for an in-flight batch to commit instead of deadlocking.

## 1.27.0

### Platform

**Docker images:** tagged `:1.27.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.27.0** (fixed group with apps).

### Minor Changes

- d5706c0: The web header no longer links to surfaces a deployment has turned off: the API reference link shows only while `SWAGGER_ENABLED` is on, and the GraphQL link only while the Apollo Sandbox (`APOLLO_PLAYGROUND`) is on. With `APOLLO_PLAYGROUND` off, `/graphql` now serves no landing page; before, Apollo Server fell back to its own Sandbox page whenever `NODE_ENV` was not `production`. `GET /api/config` now reports both as `apiReferenceEnabled` and `graphqlPlaygroundEnabled`, plus `docsUrl`. When `DOCS_URL` is set, every docs link in the web app (header and in-page help) points at that site, so an install can link to the public docs at `https://demo.grantjs.org/docs/` instead of hosting `/docs` itself; a trailing slash is fine. `DOCS_URL` no longer defaults to `http://localhost:5173`: left unset, the web app keeps linking to its own `/docs`.

### Patch Changes

- de465ea: Fix the blank Swagger UI at `/api-docs`. The page now loads the OpenAPI document from `/api-docs.json` instead of having it inlined into `swagger-ui-init.js`, where a `$` pattern in a description (the CDM bcrypt hash) broke the script. A `?url=` query parameter no longer loads another document into the page.

## 1.26.0

### Platform

**Docker images:** tagged `:1.26.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.26.0** (fixed group with apps).

### Minor Changes

- 72a9b65: Reorder data table columns in the column picker: it is now a list with a checkbox, a drag grip and move up / move down buttons per column (the buttons are the keyboard path and announce the new position). Checkbox, icon and avatar columns stay first and the actions column stays last. The order is remembered per user and table, and "Reset columns" restores the default order.

- 72a9b65: Resize data table columns: drag the handle on a header's right edge, or focus it and use the arrow keys (Shift for bigger steps, Home/End for the limits, Enter or double-click to reset). Widths are remembered per user and table, and "Reset columns" restores the default widths. Columns start as wide as their longest content (up to their declared width), data cells have consistent horizontal padding, and spare room in a narrow table goes to an empty trailing column instead of stretching the real ones.

- 72a9b65: Remember each user's column choices per table: the columns picked in a data table's column picker now survive a reload, and the picker gains a "Reset columns" action that restores the defaults.

- 72a9b65: Every table now resizes and starts at a width that fits its content. The Field / Value tables on the detail pages (and the user General card, which no longer has its own copy), the notification preference tables and the feature comparison in the email verification dialog use the shared data table: resizable data columns with saved widths per user and table, fixed-width switch and check columns, and an empty last column that takes the spare space. Tables without a column picker (project apps, signing keys, webhook deliveries) now get resize handles too.

## 1.25.1

### Platform

**Docker images:** tagged `:1.25.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.25.1** (fixed group with apps).

### Patch Changes

- 1b97ee2: Shared DataTable scrolls horizontally again when its columns are wider than the container, keeping the column max widths and text truncation; every list view (projects, users, roles, groups, permissions, resources, tags, members, organizations, webhooks, project sync jobs, API keys) now offers the column picker in its toolbar.

## 1.25.0

### Platform

**Docker images:** tagged `:1.25.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.25.0** (fixed group with apps).

### Minor Changes

- 1f73b45: A CDM import now sets each provisioned user's name **per project**. A project keeps its own name for a person: the import writes the document's trimmed `name` to the project membership's `display_name` (the field that already overlays `users.name` in project scope, `displayName ?? name`) when it differs, for every provisioned user, created, reused or matched, and the global `users.name` is not changed. Before, two projects importing the same person could not keep different names, and a matched or shared user showed another project's name. The write is the ordinary `ProjectUserService.updateProjectUserProfile` (audit row; events, including `project.user_profile_updated`, are suppressed during an import). A later replace import overwrites an operator's or self-service edit of the project display name, and a name longer than 255 characters fails the import (it is not truncated). `SyncProjectResult.projectDisplayNamesUpdated` counts the writes, in the import result and the sync job's result.

  Docs correction: the 6e6af55 changelog entry and the docs said a rename publishes one `user.updated` event; events are suppressed during an import, so renames and display-name updates write audit rows only.

## 1.24.0

### Platform

**Docker images:** tagged `:1.24.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.24.0** (fixed group with apps).

### Minor Changes

- 6e6af55: A CDM import now keeps the names of the users it created in line with the document: when a later import of the project lists a user it created earlier under a different `name`, the user is renamed (`findBy: key` and `findBy: email`). Before, a name was written only on create, so a user renamed at the source kept the old name forever. An account that existed before the import and was matched by e-mail or by `grantUserId` keeps its own name. The rename is the ordinary user update (audit row and a `user.updated` event naming the changed field, no value), and only when the name differs. `SyncProjectResult.usersRenamed` counts the renames, in the import result and the sync job's result.

## 1.23.1

### Platform

**Docker images:** tagged `:1.23.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.23.1** (fixed group with apps).

### Patch Changes

- a1c4f39: Shared DataTable cells truncate wide text and keep the full value on the native title, and pagination footers keep the page counter on the left and navigation on the right.

- a1c4f39: Split the project API-key scope picker into Grant scopes and Project scopes cards, with an inset accordion under each resource.

- a1c4f39: Note that the dashboard splits Grant scopes from Project scopes on project API keys.

## 1.23.0

### Platform

**Docker images:** tagged `:1.23.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.23.0** (fixed group with apps).

### Minor Changes

- f5d212e: Project API keys are attenuated: a key's role, which must be a standard role, must be covered by what its creator can do in the key's scope, for account and organization projects alike, at create and before revoke, rotate and delete. API-key role assignment is hardened accordingly and a regression test pins it. `ApiKey:Update` is a new action held by Owner, Admin and Dev. Migration 0096; no route changes.

- f5d212e: Project API keys can carry explicit permissions instead of a role (`CreateApiKeyInput.permissionIds`, `ApiKey.permissions`), bounded by what the creator holds: a permission key is authorized by exactly those permissions in its own project. `apiKeyAttachableGrants` (and `GET /api/api-keys/attachable-grants`) lists what the caller may attach, including machine-only permissions such as `ProjectUser:ExportCredentials` for holders of `ProjectUser:SetPassword`. `setApiKeyPermissions` and `PUT /api/api-keys/{id}/permissions` replace a key's permissions under `ApiKey:Update` (additions bounded by the editor's own permissions, removals always allowed, a role key converted one way), with an audit row per change, an `api_key.updated` event, and effect on the key's next request. Two new routes.

- f5d212e: Project API keys get a dedicated create view: the authorization model is chosen first (a role or a set of permissions), then a role selector or a permission picker grouped by resource with an all-actions toggle and a search box, limited to what the signed-in user may attach. A key detail view shows a scopes card that edits permissions in place, and a role key can be converted to scopes through an explicit, confirmed action. Which actions the key list offers is now derived from what the user may attach.

### Patch Changes

- f5d212e: Documents API-key scopes: ADR 0014 (a project key carries one standard role or a set of permissions, never more than its creator holds), a worked example of the permissions a receiver that mirrors Grant into another system needs, and the invitation role-hierarchy wording.

## 1.22.1

### Platform

**Docker images:** tagged `:1.22.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.22.1** (fixed group with apps).

### Patch Changes

- 1cb4e9c: API-key role assignment is hardened: a project API key may only be created, rotated, revoked or deleted with a standard organization or account role of strictly lower level than the caller's; roles without a level are refused. Member role changes and invitations are refused for roles without a level.

## 1.22.0

### Platform

**Docker images:** tagged `:1.22.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.22.0** (fixed group with apps).

### Minor Changes

- 3ffba94: In a project that opted in to exportable API-key secrets, Grant keeps an encrypted copy of a project-user API key's secret at create and rotate (AES-256-GCM under the dedicated `API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY`) and issues such secrets as 88-character standard base64 of 64 random bytes (bcrypt verifies the first 72 bytes only); the copy is removed on revoke, delete, CDM replace delete or rotate, and opt-out. Every project-user key created, rotated or imported from this release on also stores a fingerprint, the SHA-256 of the secret string as issued (`null` for a key created earlier and not rotated since), which holders of `ProjectUser:ExportCredentials` read through the new `User.apiKeyCredentials` (`ProjectUserApiKeyCredential`: `fingerprint`, and whether a copy exists). New table `api_key_exportable_secrets` and column `api_keys.client_secret_fingerprint` (migration 0095); no route changes. Nothing decrypts a copy yet. API-key reads (`GET /api/api-keys`, and the key returned by revoke and delete) no longer return `clientSecretHash` or `clientSecretFingerprint`: the REST list in a project-user scope returned the whole key row, so anyone holding `ApiKey:Read` there read the secret's bcrypt hash and, from this release, its fingerprint without `ProjectUser:ExportCredentials`. The fingerprint is readable only through `User.apiKeyCredentials`.

- 3ffba94: `exportProjectUserCredentials` / `POST /api/users/credentials/export` accept `kinds: [API_KEY_SECRET]` (a new `CredentialKind`) and return, per member, `apiKeySecrets`: their live project-user API keys of the project with the key id, `clientId`, the fingerprint (SHA-256 of the secret as issued, `null` for a key created before it existed) and the plaintext `secret` (88-character standard base64) for keys the project keeps an exportable copy of, `null` otherwise. `apiKeySecrets` is `null` when the kind was not requested. The permission is unchanged (`ProjectUser:ExportCredentials`), the call is still one transaction, and every exported secret is audited with one row on the API-key audit log (the key id, never the secret) in addition to the export's summary row. The decision is recorded in ADR 0013. Additive; no route changes.

- 3ffba94: Projects can opt in to exportable API-key secrets (`Project.exportableApiKeySecrets`, off by default) through `setProjectExportableApiKeySecrets` / `PUT /api/projects/{id}/exportable-api-key-secrets`, gated by the new `Project:SetExportableApiKeySecrets` held by Owner and Admin; audited; migration 0094; one new route. Enabling needs `API_KEY_EXPORTABLE_SECRET_ENCRYPTION_KEY`. The flag changes nothing yet: it is read by later releases of the feature.

## 1.21.0

### Platform

**Docker images:** tagged `:1.21.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.21.0** (fixed group with apps).

### Minor Changes

- d19df19: When a person deletes an identity a CDM import created or marked, Grant records a tombstone (project, kind, a fingerprint of the import key; no personal data), and later imports of that project do not recreate the identity, its membership, credential or API keys. `SyncProjectResult.usersSkippedTombstoned` counts the users skipped. A tombstone blocks only the creation of an identity: a document user that resolves to a live identity (a matched `grantUserId`, a live e-mail identity or key) is imported as usual, and it is written only for a self-deletion, never when an operator deletes someone else or removes a member. The e-mail identity lookup of an import no longer treats the e-mail method of a deleted account as a live identity. Requires `CDM_API_KEY_FINGERPRINT_HMAC_SECRET`. Adds the table `cdm_import_tombstones` (migration 0093); no route changes.

- d19df19: A CDM `users[]` entry keyed by `findBy: key` may name an existing Grant user with `key.grantUserId`; the import marks that user with the key for the importing project instead of creating a new one, and later imports resolve the key to the same user. The key lookup now also reads the project membership row's marker. The named user must exist and be live, and must not already be imported into the project under another key; a refusal fails the import and names the position in `users[]`, never the key or the id. Membership still comes from the document's assignment (`roles`, `groups` or `permissions`), as for `findBy: id`. Additive: the field is optional, existing documents behave as before, no route changes.

### Patch Changes

- d19df19: `api_key.created`, `api_key.rotated` and `api_key.revoked` now name the key's owning project user as `grantsubjectuser`, as `api_key.deleted` already did, and reach the owning project's subscriptions; additive, no route changes.

## 1.20.2

### Platform

**Docker images:** tagged `:1.20.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.20.2** (fixed group with apps).

### Patch Changes

- 0f2a493: `user.deleted` and `project.user_removed` webhook payloads carry the removed user's import keys under `data.before.externalKeys`, filtered per subscription, so receivers can name the user after Grant has forgotten them. Each entry is `{ projectId, externalKey }`: the source-system key your CDM import attached to the user in that project (the user's `cdmImport.externalKey` marker, or the importer-declared `metadata.legacy.id` when the marker is an e-mail address). It is a pseudonymous source-system identifier, never an e-mail address, name or hash, and a delivery carries only the entry of the receiving subscription's own project. The list is always present on these two events and is `[]` for a user no import marked; the field is absent on Grant older than this version. `user.deleted` carries it on a hard delete too. Additive: existing receivers are unaffected, no route changes.

## 1.20.1

### Platform

**Docker images:** tagged `:1.20.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.20.1** (fixed group with apps).

### Patch Changes

- 2944db5: Scoped operations now require the scope in the request input to match the scope the request was authorized in; `system` is no longer accepted as a request-supplied tenant.

  A session request is authorized in the scope it carries (the `X-Scope-Tenant` and `X-Scope-Id` headers, else the scope in the query or body); an API key or project-app request is authorized in the scope of its token, so an input that names another scope than the key's is refused. When an operation names a scope in its input (`scope`, `input.scope`, or `scopeId` with `tenant` in a REST query), `tenant` and `id` must equal the authorized scope: otherwise GraphQL answers `Forbidden` and REST answers `403` with code `FORBIDDEN`, before any lookup or permission check. Operations that name no scope are unaffected. A scoped operation that is not mounted behind the authorization guard now fails the API's unit tests.

- 2944db5: When an operator changes a project user's login e-mail, the previous address receives a notice (no link, no new address).

- 2944db5: Events published by a project-level API key are attributed to the system user (the key id is recorded alongside) instead of failing on the actor foreign key, so API-key callers can set a project user's e-mail or password.

- 2944db5: Operator set-email and create-user now record the operation on their authentication-method audit row, are rate-limited per operator and scope, and the unverified state of an operator-set address is documented.

  - **Audit.** `setProjectUserEmail`, `PUT /api/users/:id/email` and `createUser` with an e-mail write their authentication-method audit row with `metadata.operation` set to `operator-set-email` (the first two) or `operator-create-user`, next to the actor in `performed_by` and the previous and new address in `old_values` and `new_values`. A refused call (non-member target, address held by another account, scope mismatch) writes no row.
  - **Rate limit.** These operations (`PUT /api/users/:id/email`, `POST /api/users` with an `email`, and the GraphQL `setProjectUserEmail` and `createUser` with an `email`) share one bucket per operator and request scope, on by default and independent of the optional per-tenant limit: 20 operations per 15 minutes, then `429`. The conflict error says whether an address is held by any account in the instance, so without a bound a scoped operator could test addresses across organizations. Set `SECURITY_RATE_LIMIT_SET_EMAIL_MAX` and `SECURITY_RATE_LIMIT_SET_EMAIL_WINDOW_MINUTES` to change it, or `SECURITY_RATE_LIMIT_SET_EMAIL_ENABLED=false` to turn it off. It follows `SECURITY_ENABLE_RATE_LIMIT` like the other buckets.
  - **Docs.** An operator-set address is stored unverified; the RBAC reference now says where that matters and how the user clears it.

## 1.20.0

### Platform

**Docker images:** tagged `:1.20.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.20.0** (fixed group with apps).

### Patch Changes

- e2a8527: Adds the audited credential export for a downstream identity mirror: the `exportProjectUserCredentials` GraphQL query and `POST /api/users/credentials/export` (body `{ scope, userIds, kinds }`; project scope only). It returns `{ algorithm: 'bcrypt', hash }` for each requested project member who has a project credential and `password: null` for one who has none, in request order, and is the only place a project password hash leaves Grant. It requires `ProjectUser:ExportCredentials`, which no standard group holds, so an organization grants it deliberately to the role a mirror's API key carries; Owner and Admin are denied. `userIds` is capped at one page, and any id that is not a member of the project fails the whole call as not found (no partial export). The REST response is sent `Cache-Control: no-store`.

  Every successful export writes exactly one `export` row on the project credential audit log in the same transaction as the read (the caller, the number of users and credentials, the kinds; never a hash), so a failed audit write fails the export. A refused call writes none.

  Adds `User.passwordCredential { source, updatedAt, fingerprint }`, where `fingerprint` is the lowercase hex SHA-256 of the stored hash: a change detector, not a secret. It resolves to `null`, never an error, for any caller without `ProjectUser:ExportCredentials`, so existing documents keep working. It resolves in the request's project scope and is `null` for any other scope.

- e2a8527: Operators can set a project user's password. Adds the `setProjectUserPassword` GraphQL mutation and `PUT /api/users/:id/password` (project scope only; the user must already be a member; the password policy is checked before anything is written and a refusal never contains the value; the scope in the body must equal the scope the request was authorized for, otherwise the call is refused as `Forbidden` before anything is read or written). The write uses the new `admin-set` credential source, resets the project lockout, revokes the user's project-app OAuth grants and leaves platform sessions and the Email method's verification alone. An operator-set password is final with respect to the CDM import.

  Adds the permission `ProjectUser:SetPassword`, granted to the Project User Owner and Admin groups by default and extensible to any other group, and the permission `ProjectUser:ExportCredentials`, seeded as a standalone permission with no group (reserved for the credential export that follows). Both reach existing deployments through the idempotent permission seed.

  Publishes the webhook-only `project.user_password_set` event on every non-import project credential write that changes the stored hash (`admin-set`, `reset`, a future `change`). Its payload is `{ projectId, userId, source }` and never carries a password or a hash. A CDM import publishes nothing, like every other import write.

- e2a8527: Operators with the `ProjectUser:SetPassword` permission get a "Set password" action on project users, with a confirmed-password dialog that applies the same password policy as the settings form and never keeps or repeats the value. The permission picker now shows the names and descriptions of `ProjectUser:SetPassword` and `ProjectUser:ExportCredentials`, and the webhook event list labels `project.user_password_set` (English and German). Also adds the missing translation for `project.user_email_changed` from #637.

### Minor Changes

- e2a8527: Add the `setProjectUserPassword` mutation, the `exportProjectUserCredentials` query with the `CredentialKind` enum and its input and result types, the export-gated `User.passwordCredential` field (resolved in the request's project scope), and the webhook-only `project.user_password_set` event (ids and credential source only, never a hash or a password).

## 1.19.0

### Platform

**Docker images:** tagged `:1.19.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.19.0** (fixed group with apps).

### Patch Changes

- 334609d: Operator set-email write path: optional email on createUser, setProjectUserEmail, REST PUT /api/users/:id/email, dual permission, unverified Email method, and ids-only project.user_email_changed.

- 334609d: Add `ProjectUser:SetEmail` as an ordinary ResourceAction, granted by default to Project User Owner and Project User Admin (Organization Owner/Admin and account owner roles). Existing deployments receive it through `seedAll` on boot when `DB_BOOTSTRAP_ON_BOOT` is true (ADR 0001).

### Minor Changes

- 334609d: Add optional `email` on `CreateUserInput`, the `setProjectUserEmail` mutation, and webhook-only `project.user_email_changed` (ids only, never the address).

## 1.18.11

### Platform

**Docker images:** tagged `:1.18.11` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.11** (fixed group with apps).

### Patch Changes

- 782dcd5: Fix organizationMembers HTTP 500 when listing members with pending invitations: alias every member ∪ invitation union column uniquely so ORDER BY is no longer ambiguous.

## 1.18.10

### Platform

**Docker images:** tagged `:1.18.10` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.10** (fixed group with apps).

### Patch Changes

- 4378ed0: GHCR `:demo`, `:latest`, and `:<semver>` now ship together only when the version PR merges. Feature merges that only open `chore: version packages` no longer build or push images.

## 1.18.9

### Platform

**Docker images:** tagged `:1.18.9` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.9** (fixed group with apps).

### Patch Changes

- ecc6a27: Skip unchanged CDM API keys on replace: HMAC-SHA256 fingerprint, classify before bcrypt, and additive created/unchanged/rotated/deleted counters.

## 1.18.8

### Platform

**Docker images:** tagged `:1.18.8` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.8** (fixed group with apps).

### Patch Changes

- 06d78e1: Batch CDM import API-key inserts and hash BYOK secrets outside the import transaction at bcrypt-10. HTTP `createApiKey` stays sequential. Persist only hashes; client-id uniqueness stays fail-closed. The import remains one all-or-nothing transaction.

- 06d78e1: Batch CDM import user-role, group-permission, and project pivot writes. Import-only existence loads use `unboundedList` so batches larger than the public page cap still resolve. HTTP assignment APIs stay sequential. The import remains one all-or-nothing transaction.

## 1.18.7

### Platform

**Docker images:** tagged `:1.18.7` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.7** (fixed group with apps).

### Patch Changes

- c58ac17: Overlap independent RBAC lookups on an authorization cache miss so `getUserPermissions` no longer walks the four permission sources as a single sequential chain.

- c58ac17: Invalidate cached authorization results for the written tenant only, so an IAM write in tenant A no longer drops tenant B's hot allow-cache.

## 1.18.6

### Platform

**Docker images:** tagged `:1.18.6` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.6** (fixed group with apps).

### Patch Changes

- 3950594: Page scoped IAM lists in SQL (search, tags, explicit ids, sort, limit) against a pivot subquery so a 50-row page does not materialize the full accessible ID set.

## 1.18.5

### Platform

**Docker images:** tagged `:1.18.5` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.5** (fixed group with apps).

### Patch Changes

- f344d18: Run IP and auth-sensitive rate limits before request context so a 429 does not authenticate or construct the handler toolbox. Optional per-tenant limits still run after authenticate.

- f344d18: Build the request handler toolbox once after authenticate. Scoped RLS requests keep SET LOCAL on the request transaction; auth uses a thin unscoped Grant bootstrap.

- f344d18: Mount one REST router for `/api` instead of allocating the route tree per request. Handlers still come from the request context.

## 1.18.4

### Platform

**Docker images:** tagged `:1.18.4` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.4** (fixed group with apps).

### Patch Changes

- 0148f5f: Return the scoped RLS request-transaction client to the pool at COMMIT. After-commit work (job and webhook enqueue) runs on the pool afterward, still before the HTTP response is flushed, so Lambda freeze cannot drop the enqueue and a failed COMMIT is not answered as success.

## 1.18.3

### Platform

**Docker images:** tagged `:1.18.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.3** (fixed group with apps).

### Patch Changes

- 9eff88e: GraphQL `login`, `register`, and `refreshSession` now share the auth-sensitive rate-limit bucket with REST login (including unnamed documents that are those operations), so GraphQL password guessing is not limited only by the global IP cap.

- 9eff88e: GraphQL min-AAL now fails closed on unnamed operations when AUTH_MIN_AAL_AT_LOGIN=aal2.

- 9eff88e: GraphQL queries now have depth and complexity limits, and list `limit` is clamped to the configured max page size. Public `-1` is no longer an unbounded scan.

- 9eff88e: IAM cascade deletes now chunk teardown and batch outbox inserts, still emitting one revoke per subject.

- 9eff88e: Deleting a role, group, or permission now clears the authorization cache so cached grants cannot outlive the cascade.

- 9eff88e: JWKS HTTP endpoints now cache getPublicKeysForJwks payloads per issuer for a short TTL.

- 9eff88e: TOTP and recovery-code verification now enforce `AUTH_MFA_VERIFY_MAX_ATTEMPTS` per user in a rolling `AUTH_MFA_VERIFY_WINDOW_MINUTES` window, so MFA codes cannot be guessed without bound on platform or project verify paths.

- 9eff88e: Project OAuth refresh now always intersects the stored grant with the current app scope allowlist. Clearing the allowlist (or leaving no overlap) fails closed instead of keeping the old grant slugs.

- 9eff88e: Organization member lists now page members and invitations in SQL and reject public `limit: -1`.

- 9eff88e: Platform (console) email/password login now enforces the same per-user lockout as the project-app password provider (`AUTH_MAX_FAILED_LOGIN_ATTEMPTS` / `AUTH_LOCKOUT_DURATION_MINUTES`), recording the attempt before verification so parallel guesses cannot share one remaining try.

- 9eff88e: Project-app tokens no longer mint when the consent intersection is empty, and `Grant.isAuthorized` denies `projectApp` when `scopes` is missing or empty, so an empty claim cannot fall through to the user's full project RBAC.

- 9eff88e: Project-app update and delete now require the app to belong to the scoped project and persist with `{ id, projectId }`, so a cross-project id cannot mutate or soft-delete another project's OAuth app.

- 9eff88e: Enable PostgreSQL row-level security on `project_apps` and `project_oauth_connections` so a missed application `WHERE` cannot read another project's OAuth app or social-connection row.

- 9eff88e: Session refresh now copies `isVerified` from the session’s authentication method (the same source as login) instead of defaulting the JWT claim to `true`. Unverified users stay behind the email-verification wall after the access token refreshes.

- 9eff88e: Reuse of a rotated refresh token now revokes the session or project-OAuth grant family.

- 9eff88e: Project-scoped user lists now load `project_users` only for the current page of user ids.

- 9eff88e: Document residual access JWT window and production trusted client IP header.

## 1.18.2

### Platform

**Docker images:** tagged `:1.18.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.2** (fixed group with apps).

### Patch Changes

- 9ee4de7: CDM import now writes this project's `cdmImport` marker (`kind: 'user'`, external key) on the project membership row of every user it assigns, including an email-identified user that already had a Grant identity. The project-scoped `users` read therefore identifies the users a project imported even when the identity was reused; the global user's metadata is not changed.

## 1.18.1

### Platform

**Docker images:** tagged `:1.18.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.1** (fixed group with apps).

### Patch Changes

- 2b811c4: CDM import accepts role templates with no permissionRefs: a role may be a pure label whose permissions are attached later. Validation of duplicate keys and tag references is unchanged.

- fcefe73: Webhook envelopes now carry an identity-only `before` (ids, keys, names) for delete and revoke events, so subscribers can tell what was removed. `after` and `delta` are unchanged; no personal data is added.

## 1.18.0

### Platform

**Docker images:** tagged `:1.18.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.18.0** (fixed group with apps).

### Minor Changes

- b4a71fd: Webhooks now report every way access or an entity can change, so a consumer that keeps a copy of who holds what can stay correct. **Deleting a group now removes its memberships and emits one `user.group_revoked` per member**: a soft delete left the `user_groups` rows active (pointing at a deleted group) and a hard delete removed them without an event. **Removing a project member now revokes the user's project roles, groups and direct permissions first** (`user.role_revoked`, `user.group_revoked`, `user.permission_revoked`), where before only the membership row was removed. Deleting a role or a permission already emitted its revokes and is unchanged; there is no cap on the number of revokes, so a large delete is slower, not lossy. Ten event types were added, all webhook-only (no notification or email is created for them): `user.created`, `user.updated` and `user.deleted` (ids and the names of changed fields only; `user.updated` and `user.deleted` reach the user's project subscriptions, and `user.deleted` is emitted by self-deletion and account deletion), `project.user_updated` (project-member metadata), `api_key.deleted` (with the owning user as subject only when the key has exactly one), `tag.created`, `tag.updated`, `tag.deleted`, and `tag.linked` / `tag.unlinked` for tags on users, groups, roles, permissions and resources (`data.after` is `{ tagId, targetKind, targetId }`). Redaction is unchanged and there is no migration; subscriptions listing event types by name are unaffected, and the new types appear in the subscription picker.

- 366391c: **Webhook subscriptions now receive every event relevant to their project, whatever scope the request ran in** (ADR 0012). Until now an event reached a project's subscriptions only when the request that caused it was project-scoped, so editing a project's role from an organization dashboard, a project-app end user's own requests (`projectUser` scope) and system-scope flows such as the sign-up role assignment were never delivered. The publisher now records, on the outbox row, the projects that the role, group, permission, resource or API key an event is about (or a user's assignment to one) is linked to, and the dispatcher fans out to those projects together with the project named by the request scope; an entity linked to several projects reaches each of them, and one linked to no project delivers nothing. A `projectUser` scope is now read as its project. The event scope, the webhook envelope and notifications are unchanged, no event type was added, and there is no migration. A subscription that listed `role.updated` or `user.role_assigned` will see more events than before. `IEventPublisher` gains `resolveLinkedProjectIds`, which the role, group, permission and resource delete paths use to read project links before the delete removes them. The resource delete handler, which unlinks the project pivots before the services publish, now passes the projects it read first, so an organization-scope resource delete reaches the subscriptions of the projects it was linked to.

- 2d0528c: Webhook deliveries now say **which user an event is about**. The CloudEvents envelope has a new extension attribute, `grantsubjectuser: { "userId": "…" }` (or `null` when the event has no subject user), next to `grantactor`. Revoke and remove events such as `user.role_revoked`, `user.group_revoked`, `user.permission_revoked` and `project.user_removed` used to arrive with an empty `data` (the internal `before` snapshot is not delivered) and a `subject` that is the id of the assignment record, so a consumer could not tell whose access changed; it can now read the user id from `grantsubjectuser`. `data` and redaction are unchanged, and the new attribute is additive.

## 1.17.0

### Platform

**Docker images:** tagged `:1.17.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.17.0** (fixed group with apps).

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

- 3132693: Project apps that enable the `password` provider get a **"Forgot password?"** flow (ADR 0011 § 6).

  - **Request.** `POST /api/auth/project/password/forgot` sends a reset link to an existing member of the app's project that has an Email method. The response is the same `200` for an unknown address, a non-member, an address over its limit and an address that was sent a link, so it cannot be used to find out who is a member. Each member may be sent `PROJECT_PASSWORD_RESET_MAX_REQUESTS` links (default 5) per `PROJECT_PASSWORD_RESET_REQUEST_WINDOW_SECONDS` (default one hour), on top of the per-IP limiter.
  - **Complete.** `POST /api/auth/project/password/reset` sets the member's project password (`source: reset`, so a later CDM import never overwrites it), clears the failed-attempt lockout, marks the Email method verified (the link proved the mailbox; the platform password is untouched) and **revokes every project-app grant the user holds in that project** (other projects and platform sessions are untouched; access tokens already issued live until they expire). The password policy applies and a rejected password does not use the token up.
  - **Token.** Random, stored only as a SHA-256 digest scoped to the project and user, looked up by digest, single-use, valid for `PROJECT_PASSWORD_RESET_TOKEN_TTL_SECONDS` (default 30 minutes), and carried in the URL fragment of the emailed link.
  - **New table.** Migration `project_password_resets` (one row per project and user, with the project RLS policy). New email: `sendProjectPasswordReset` on every email adapter, in `en` and `de`.
  - **Hosted views.** `/auth/project/forgot-password` and `/auth/project/reset-password`; the "Forgot password?" link of the hosted password view is shown now.

## 1.16.1

### Platform

**Docker images:** tagged `:1.16.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.16.1** (fixed group with apps).

### Patch Changes

- d7d869d: On a closed install (`AUTH_PUBLIC_SIGNUP_ENABLED=false`), login no longer creates a Personal account for an identity that has none. Registration was already gated, but the first platform login of an identity that exists without an account (a CDM-imported user, a user who only signed in to a Project App) created one, which gave console access: "Forgot password?" works for any email identity, so a password reset followed by a login was enough. Login now follows the register policy for every method (email and password, GitHub, Google) and, when it refuses, still issues the session, account-less. A valid organization invitation proof, the first human on an empty install, or an organization membership (an administrator added the user to an organization) still creates the account, exactly as before; an install with public sign-up on is unchanged.

  An account-less session reaches only user-scoped operations (profile, security, preferences, notifications, privacy including data export and deletion, project memberships); every account-scoped query, mutation and route is refused by the permission check. `createMySecondaryAccount` (GraphQL and `POST /api/me/accounts`) now follows the register policy for a user who owns no account, and users who already have an account can still add the complementary one. Linking a GitHub or Google sign-in to an existing identity that has no account no longer fails with "User does not have an account": it follows the same rule.

  `MeResponse` gains `hasOrganizationMembership` (GraphQL `me`, REST `GET /api/me`), which the console uses to tell a user with no workspace from an organization member who has no account.

  Console: after login an account-less user lands on Settings -> Project memberships, which explains that there is no workspace on this installation. The settings hub, the account settings page and every account-scoped dashboard page redirect there, the Account entry is hidden from the settings sidebar and the account menu, and the privacy page words the deletion as deleting the identity. English and German.

## 1.16.0

### Platform

**Docker images:** tagged `:1.16.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.16.0** (fixed group with apps).

### Minor Changes

- bf408fb: A CDM import can carry the password hash a legacy system already holds, so migrated users keep their existing password (ADR 0010). A user with `key.findBy: email` takes `password: { algorithm: 'bcrypt', hash }` on both transports (GraphQL `UserCdmInput.password`, REST `users[].password`): a bcrypt hash with a `$2a$`, `$2b$` or `$2y$` prefix, as Go's `bcrypt.GenerateFromPassword` writes, with a cost from 4 to 15. Anything else, and a `password` on a user not identified by email, is a validation error that never repeats the hash.

  The hash is stored where platform email and password login reads it (`providerData.hashedPassword` of the email authentication method), marked `providerData.passwordSource: 'cdm-import'`. An imported credential belongs to the importing system while the email is unverified: a later import of the same project replaces it when the hash differs and leaves an identical one alone. Verifying the address, or setting, changing or resetting the password in Grant (which now removes the marker), hands the credential to Grant, and imports never touch it again. An absent `password` never removes a stored credential, and `replace` keeps the credentials of the users it re-creates. A credential is written only for an identity the import creates, or one an earlier import of this project created whose email is still unverified; any other existing identity, including one found through GitHub or Google, is left untouched. `SyncProjectResult` gains `passwordsImported`, `passwordsUpdated`, `passwordsUnchanged` and `passwordsSkippedExisting`.

  The hash is kept out of metadata, search tokens, audit values and events. It stays in an inline job's stored payload while the job is pending or running, because the worker reads it from there, and is replaced by `[redacted]` when the job completes, fails or is cancelled; `GET /api/projects/{id}/sync/jobs/{jobId}/payload` always shows `[redacted]`. Signing in to project apps with the imported password is a follow-up (ADR 0010, part b).

### Patch Changes

- e236053: `GET /storage/*` answers 404 instead of 500 when the storage provider is not `local`. The API mounts `/storage` only for the local provider, so on the AWS target (S3) the path has no CloudFront behaviour and reaches the web function, whose rewrite to an API at `localhost:4000` failed with `ECONNREFUSED` and surfaced as a 500. The web proxy now reads `STORAGE_PROVIDER` and, for any provider other than `local` (or unset, which keeps `pnpm dev` and the local Docker setup as they were), answers an empty 404 itself. The AWS construct passes the provider to the web function. Local provider behaviour, including the rule that `imports/` is never served, is unchanged.

## 1.15.0

### Platform

**Docker images:** tagged `:1.15.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.15.0** (fixed group with apps).

### Minor Changes

- 65d1ec4: CDM imports can travel by reference, so their size is no longer bounded by the API's request body (ADR 0009). `POST /api/projects/{id}/sync/upload-url` (GraphQL `requestProjectSyncUploadUrl`) mints a presigned PUT and an `uploadId`; `PUT` the JSON file there, then start the import with `source: { uploadId }` on `POST /api/projects/{id}/sync/jobs` (GraphQL `startProjectSync`), keeping `mode` and omitting the entity arrays. The inline path is unchanged and stays the default.

  By reference, the document is read and validated by the worker, with the same schema and rules as an inline body, so a schema error, a `mode` or `version` that differs from the request's, or more entities than `CDM_IMPORT_MAX_ENTITIES` (default 5,000; `0` is unlimited) is an asynchronous `FAILED` job whose `errorMessage` starts with a code such as `CDM_IMPORT_TOO_MANY_ENTITIES`, not a synchronous 4xx. The uploaded object is deleted when the job ends, `GET .../sync/jobs/{jobId}/payload` answers `{ byReference: true, sizeBytes }` for such a job, and the local `/storage` mount never serves `imports/`. New settings: `CDM_UPLOAD_MAX_BYTES` (default 64 MiB) and `CDM_IMPORT_MAX_ENTITIES`. Migration 0085 makes `project_sync_jobs.payload` nullable and adds `payload_path`, `payload_size_bytes` and `entity_count_hint`.

  `SyncProjectInput` (GraphQL) gains `source`, and its `version`, `roles` and `users` become optional, to be required again unless `source` is set. The REST import body now keeps `searchable` on groups, roles and users, which it used to drop silently while the GraphQL input kept it.

- 65d1ec4: The web import dialog uploads the CDM file by reference (ADR 0009): it asks for an upload URL, PUTs the file's bytes straight to storage, and starts the job from the returned `uploadId`, so a file is no longer limited by the API's request body. The dropzone limit is no longer a hard-coded 25 MiB: `GET /api/config` now reports `cdmUploadMaxBytes` (`CDM_UPLOAD_MAX_BYTES`, default 64 MiB) and the dialog uses it; a refusal for size is shown as its own message with the limit. Files up to 8 MiB are still parsed in the browser for the preview, job name and entity-count hint; larger files go up unread, and the dialog asks for the import mode (merge or replace, with the replace confirmation) because it cannot read it from the file.

  The job detail shows the async import failure codes (`CDM_IMPORT_TOO_MANY_ENTITIES`, `_DOCUMENT_INVALID`, `_DOCUMENT_NOT_JSON`, `_REQUEST_MISMATCH`, `_UPLOAD_MISSING`, `_DOCUMENT_TOO_LARGE`, `_STORAGE_FAILURE`) as translated text (English and German), and shows a by-reference payload as "stored by reference, N MiB" instead of a JSON dump. `proxyClientMaxBodySize` is raised to 64 MB so an upload to local storage through the Next dev/standalone server is not cut at the 10 MB default.

## 1.14.3

### Platform

**Docker images:** tagged `:1.14.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.14.3** (fixed group with apps).

### Patch Changes

- 48aaee4: `IFileStorageService` gains a required `download(path, { maxBytes })` that reads a stored object into a `Buffer`, refusing anything over `maxBytes`; the API's `FileStorageService` delegates to the configured adapter. No behaviour change yet: nothing calls it until CDM imports by reference land (ADR 0009, proposed).

## 1.14.2

### Platform

**Docker images:** tagged `:1.14.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.14.2** (fixed group with apps).

### Patch Changes

- acc8db1: Fix background jobs never being queued on AWS Lambda: the SQS enqueue behind project import/export (and the event relay) ran after the HTTP response was sent, so Lambda froze the environment before `SendMessage` completed and the job stayed `pending` forever. After-commit callbacks now run once the transaction has committed and are awaited, for at most `JOBS_AFTER_COMMIT_TIMEOUT_MS` (default 5000), before the response is flushed; a failed enqueue is logged with the job id. The in-process node-cron adapter's `enqueue()` now returns once the job is accepted instead of running it to completion inside the request.

## 1.14.1

### Platform

**Docker images:** tagged `:1.14.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.14.1** (fixed group with apps).

### Patch Changes

- 946fbfc: Run the RLS role grant during bootstrap with the database URL the app resolved, so `DB_BOOTSTRAP_ON_BOOT` works when `DB_URL` comes from AWS Secrets Manager.

## 1.14.0

### Platform

**Docker images:** tagged `:1.14.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.14.0** (fixed group with apps).

### Minor Changes

- 7c06af4: **BREAKING** Project apps use authorization-code + PKCE. Consent redirects with `?code=&state=` (the `#access_token=` fragment is gone). Exchange at `POST /api/auth/project/token` (`authorization_code` and rotating `refresh_token`). Discovery: RFC 8414 well-known before the issuer path, plus `{iss}/.well-known/openid-configuration` (same JSON; Grant is not an OpenID Provider).

## 1.13.1

### Platform

**Docker images:** tagged `:1.13.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.13.1** (fixed group with apps).

### Patch Changes

- 8952623: Hold hosted project sign-in until app-info branding resolves so the help panel and colors do not flash Grant defaults.

## 1.13.0

### Platform

**Docker images:** tagged `:1.13.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.13.0** (fixed group with apps).

### Minor Changes

- 70afd4e: Agent-first CLI: profile/env credentials, `grant whoami`, `grant api`, OpenAPI-named REST commands, optional origin-verify header, and body refresh tokens for session profiles.

## 1.12.0

### Platform

**Docker images:** tagged `:1.12.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.12.0** (fixed group with apps).

### Minor Changes

- 6425580: Closed install — origin-verify on Docker/K8s via Next inject, AUTH_PUBLIC_SIGNUP_ENABLED with first-human bootstrap, invitations and Project App allowSignUp unchanged, last human cannot delete account.

## 1.11.0

### Platform

**Docker images:** tagged `:1.11.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.11.0** (fixed group with apps).

### Minor Changes

- 517fd2d: Record activation and security milestones in product analytics when Umami is enabled, without emails, client ids, or error text.

## 1.10.0

### Platform

**Docker images:** tagged `:1.10.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.10.0** (fixed group with apps).

### Minor Changes

- 3bcfc95: Add per-project GitHub and Google OAuth connections (bring-your-own IdP). Projects can store their own GitHub/Google client credentials; secrets are write-only and never returned on read. Hosted authorize and callback resolve the same project client.

### Patch Changes

- 6701cc2: Keep cropped profile, organization, and project pictures as the selected pixels instead of a blank PNG, including in Firefox.
- 3bcfc95: Clarify Project App OAuth provider toggles versus project connections, and make stored connection status easier to scan (gear affordance, Configured badge, callback URL spacing).
- c255dd3: Fix the Release workflow `create-github-releases` input so changesets/action v2 can version and publish again.

## 1.9.2

### Platform

**Docker images:** tagged `:1.9.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.9.2** (fixed group with apps).

### Patch Changes

- 98cb9b0: Stop the in-app MFA step-up dialog from opening on the dedicated `/auth/mfa` login challenge.

## 1.9.1

### Platform

**Docker images:** tagged `:1.9.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.9.1** (fixed group with apps).

### Patch Changes

- 2216969: Send notification emails through branded MJML templates, and keep plus-addressed emails in invitation and login links.

## 1.9.0

### Platform

**Docker images:** tagged `:1.9.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.9.0** (fixed group with apps).

### Minor Changes

- 099972d: Add project and project-app branding for hosted OAuth: uploadable logos, primary color, help-panel visibility, and an app-level light/dark/system lock on sign-in and authorize pages.

## 1.8.0

### Platform

**Docker images:** tagged `:1.8.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.8.0** (fixed group with apps).

### Minor Changes

- f8d52ec: Add Google as a platform and project OAuth sign-in provider, with account linking, verified contact-email bind, and IdP profile picture inheritance.

## 1.7.0

### Platform

**Docker images:** tagged `:1.7.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.7.0** (fixed group with apps).

### Minor Changes

- 31399fc: Add organization logos that owners can upload and that replace initials in lists, the edit dialog, and the organization switcher.

  The logo is stored as `pictureUrl`, written only through `uploadOrganizationPicture` / `POST /api/organizations/:id/picture` (MIME and size checks, public storage). `Organization:UploadPicture` is granted to Organization Owner. Existing deployments need `db:seed` so the new permission is inserted.

## 1.6.2

### Platform

**Docker images:** tagged `:1.6.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.6.2** (fixed group with apps).

### Patch Changes

- d5b2b05: Fix three deadlocks in the webhook UI that made the feature unusable.

  The detail page crashed with React error #185 (maximum update depth exceeded)
  because `useWebhookDeliveries` returned a new `deliveries` array and a new
  `refetch` closure on every render, and both are used as effect dependencies that
  write into a store — so each store update re-rendered the component that owned
  them. The actions menu could never be opened: permissions are fetched only once
  the menu has been opened, and both the empty-actions guard and the `isLoading`
  expression removed or disabled the trigger before that could happen, so rotating
  a signing secret was unreachable from any view.

## 1.6.1

### Platform

**Docker images:** tagged `:1.6.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.6.1** (fixed group with apps).

### Patch Changes

- 9eecf80: De-duplicate Redis SCAN results in `RedisCacheAdapter`. SCAN guarantees each key is returned at least once, not exactly once, so `keys()` could report a key twice and `clear()` could issue a redundant DEL when the keyspace is resized mid-iteration.

  The fix is in `@grantjs/cache`, which is internal and never published, so the changeset names the app that ships it. A changeset naming only ignored packages versions nothing, which keeps changesets/action on the version-PR path and stops publish from ever running.

## 1.6.0

### Platform

**Docker images:** tagged `:1.6.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.6.0** (fixed group with apps).

### Minor Changes

- 7a96814: Add an `emf` telemetry provider that writes CloudWatch Embedded Metric Format documents to stdout.

  Selected with `TELEMETRY_PROVIDER=emf`; `none` remains the default and the `cloudwatch` provider is unchanged. EMF suits a frozen-container runtime where the existing CloudWatch adapter does not: it needs no SDK, no log-stream sequence token, and nothing flushed before a freeze.

  `TELEMETRY_EMF_DIMENSIONS` defaults to `method,statusCode` and deliberately excludes `path` — request paths embed resource IDs, and every distinct dimension combination creates a billable CloudWatch metric. Unbounded fields are still emitted as document properties and stay queryable in Logs Insights.

  `/metrics`, the Prometheus middleware, and the ServiceMonitor are untouched; the two paths coexist and are config-selected.

- 7a96814: Add a `runner-lambda` Docker build target that layers the AWS Lambda Web Adapter onto the existing runner image.

  Built only with `--target runner-lambda`; the default build is unchanged and still produces the Kubernetes/Compose image. The Lambda image is the existing runner plus one binary, so the two cannot drift apart.

- 7a96814: Resolve deployment secrets through a new `ISecretResolver` port instead of reading them from configuration at module scope.

  `SECRETS_PROVIDER` defaults to `env`, which reads `process.env` exactly as before — existing deployments are unaffected. Setting it to `aws-secrets-manager` resolves secrets from a single JSON secret per use, falling back to the environment for any key the payload omits, so secrets can move over one at a time.

  Because resolution is now per-use rather than once at process start, a rotated secret is picked up within `SECRETS_CACHE_TTL_SECONDS` without a redeploy.

  `IGitHubOAuthService.isConfigured()` now returns `Promise<boolean>`, since determining whether GitHub OAuth is configured requires resolving the client secret.

### Patch Changes

- 7a96814: Add `DB_BOOTSTRAP_ON_BOOT` and a standalone migrate entrypoint.

  Migrations and the core seed still run at API start by default, so no existing
  deployment changes behavior. Setting `DB_BOOTSTRAP_ON_BOOT=false` skips them, for
  deployments that run migrations as a separate step — a Helm hook Job, an ECS one-off
  task, or any serverless target where concurrent cold starts must not each attempt to
  migrate.

  `node dist/migrate.js` is that separate step. It runs the same idempotent,
  advisory-locked bootstrap and exits 0 or 1. It exists because
  `pnpm --filter @grantjs/database db:migrate` cannot run inside the production image:
  that script invokes `drizzle-kit`, a devDependency the runner stage prunes away.

  Setting the flag to `false` without running the migrate step will start the API
  against an unmigrated database.

- 7a96814: Add `TRACING_SPAN_PROCESSOR` to select how OpenTelemetry spans are exported.

  `batch` (default) buffers spans and exports them on a timer, which is unchanged
  behavior for the long-running server. `simple` exports each span as it ends.

  Use `simple` on any runtime that can freeze or terminate the process between
  requests — AWS Lambda behind the Web Adapter, for instance — where a buffered batch
  is not delayed but lost, and the spans lost are disproportionately those of the
  slowest requests.

  Only applies when `TRACING_ENABLED=true`.

## 1.5.5

### Platform

**Docker images:** tagged `:1.5.5` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.5** (fixed group with apps).

### Patch Changes

- 9c1aaeb: Fix graceful shutdown aborting before it released any resources.

  `ApolloServerPluginDrainHttpServer` closes the HTTP server during
  `apolloServer.stop()`, so the subsequent `httpServer.close()` reported
  `ERR_SERVER_NOT_RUNNING`. That rejection escaped the shutdown sequence, which meant
  every step after it was skipped: OpenTelemetry spans were never flushed, job
  schedules were never stopped, and the cache and database connections were never
  closed. The process exited 1 on every SIGTERM, so each Kubernetes pod termination
  was a hard failure.

  Closing an already-closed server is now treated as success, since it is the outcome
  the caller wanted. Shutdown runs to completion and exits 0.

## 1.5.4

### Platform

**Docker images:** tagged `:1.5.4` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.4** (fixed group with apps).

### Patch Changes

- 9caf929: Fix grant-web Docker startup by shipping @swc/helpers ESM in the Next standalone bundle (next 16.3.2).

## 1.5.3

### Platform

**Docker images:** tagged `:1.5.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.3** (fixed group with apps).

### Patch Changes

- 178dd71: Code quality pass 5: stop re-emitting schema types, and remove dead surface.

  `codegen.ts` ran the `typescript` plugin alongside `typescript-resolvers`, so `src/generated/resolvers.ts` declared a second copy of all 464 schema type names already owned by `schema-types.ts`. It now imports them instead, taking the file from 7,347 to 3,548 lines. `src/index.ts`'s hand-curated 23-name resolver export list existed only to dodge the resulting identifier collision and is now a normal re-export, so all 115 `*Resolvers` types are available rather than 23.

  Removed from the public surface, none of which had a consumer in this repo:

  - `NOTIFICATION_STATUSES`, `NOTIFICATION_PREFERENCE_SOURCES`, `WEBHOOK_DELIVERY_STATUSES` — duplicates of `@grantjs/database` constants that are also backed by SQL `CHECK` constraints
  - `AUDIENCE_PRIMITIVES` and `EVENT_DELIVERY_CLASSES` — now union types (`AudiencePrimitive`, `EventDeliveryClass` are unchanged); the runtime arrays were unused
  - `AudienceRule`, `EventCatalogEntry` — internal to the event catalog

  Six unreferenced GraphQL declarations and three superseded operation documents were also removed; types reachable from `Query`/`Mutation` are unchanged at 207.

## 1.5.2

### Platform

**Docker images:** tagged `:1.5.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.2** (fixed group with apps).

### Patch Changes

- b072894: Fix notification text showing a raw i18n key (e.g. `roles.names.personalAccountOwner`) instead of the role's display name for system-role assign/revoke events. System roles now resolve to their translated label; the two `ACCOUNT_ROLES` (`personalAccountOwner`, `organizationAccountOwner`) that were missing an English/German translation entirely have been added.

## 1.5.1

### Platform

**Docker images:** tagged `:1.5.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.1** (fixed group with apps).

### Patch Changes

- a720d40: Align webhook create with full-page create viewers and route webhook/notification UI data through Apollo.

  Replace the create dialog with a `/webhooks/new` create viewer (shared events DataTable for create and edit), polish the one-time signing-secret dialog, and migrate webhooks and notifications hooks off REST so idle 401s refresh via Apollo like the rest of the dashboard.

## 1.5.0

### Platform

**Docker images:** tagged `:1.5.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.5.0** (fixed group with apps).

### Minor Changes

- c515e3e: Add a domain-event backbone with project webhooks and in-app notifications.

  Services publish catalogued events into a transactional outbox that drives signed webhook delivery and preference-aware notifications. The release covers IAM CRUD and assignment events, API key rotate (`api_key.rotated`), CDM import event suppression with `project_sync.completed` / `project_sync.failed` summaries, and dashboard UI for subscriptions, deliveries, and the notification center.

## 1.4.2

### Platform

**Docker images:** tagged `:1.4.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.4.2** (fixed group with apps).

### Patch Changes

- 4d1f378: Resolve user primary tags within the active project scope so shared email-imported users keep the correct project-specific primary tag.

## 1.4.1

### Platform

**Docker images:** tagged `:1.4.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.4.1** (fixed group with apps).

### Patch Changes

- 4fcca1d: Separate shareable organization invitation links from email-delivered verification proof so copied invitation links cannot auto-verify an email address.
- 4fcca1d: Separate shareable organization invitation links from email-delivered verification proof so copied invitation links cannot auto-verify an email address.

## 1.4.0

### Platform

**Docker images:** tagged `:1.4.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.4.0** (fixed group with apps).

### Minor Changes

- fd61e91: Add CDM email identity imports for project sync jobs.

  CDM users with `findBy: email` now resolve through the global email authentication catalog, creating an unverified passwordless email authentication method when needed. Project OAuth email magic-link proof verifies imported email methods, and the docs/schema now describe the global identity semantics.

## 1.3.3

### Platform

**Docker images:** tagged `:1.3.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.3.3** (fixed group with apps).

### Patch Changes

- 661935f: Fix project import failures caused by globally unique soft-delete timestamp indexes on pivot tables.

## 1.3.2

### Platform

**Docker images:** tagged `:1.3.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.3.2** (fixed group with apps).

### Patch Changes

- ed06fc0: Improve detail page loading states with skeleton placeholders, hide native search clear
  controls, and fix project app update validation for existing sign-up and primary tag values.

- ed06fc0: Improve detail page loading states with skeleton placeholders, hide native search clear
  controls, and fix project app update validation for existing sign-up and primary tag values.
- ed06fc0: Fix the release workflow Docker matrix expression so GitHub Actions can parse
  `release.yml` and run the release pipeline after merges to `main`.

## 1.3.1

### Platform

**Docker images:** tagged `:1.3.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.3.1** (fixed group with apps).

### Patch Changes

- 2f5b331: Fix the release workflow Docker matrix expression so GitHub Actions can parse
  `release.yml` and run the release pipeline after merges to `main`.

## 1.3.0

### Platform

**Docker images:** tagged `:1.3.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.3.0** (fixed group with apps).

### Minor Changes

- b911b9a: CDM searchable metadata and denormalized `search_document` for list search, plus tag picker infinite scroll fix.

  **API & CDM**

  - Add `search_document` on `project_users`, `roles`, and `groups` with pg_trgm indexes
  - CDM `searchable` on user, role, and group inputs; import, export, and runtime recomputation
  - Project-scoped user list search filters via pivot `search_document`

  **Web**

  - Fix toolbar tag filter infinite loading (nested dropdown scroll, stable tag query variables, IntersectionObserver reconnect)

## 1.2.0

### Platform

**Docker images:** tagged `:1.2.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.2.0** (fixed group with apps).

### Minor Changes

- 3355be1: RBAC detail UX, direct permission assignments, and CDM replace pivot teardown.

  **Web**
  - Settings-style feature module cards and dedicated `/new` + detail routes for roles, groups, permissions, resources, project apps, and users
  - Slim list edit dialogs (scalar fields only); relationship editing on detail pages
  - Paginated tag pickers, detail table column visibility, and sync job detail pages

  **API & database**
  - Direct assignment pivots: `user_groups`, `user_permissions`, `role_permissions`, and project-scoped mirrors
  - CDM import/export for explicit user→group and user→role permission paths (no synthetic roles)
  - Replace-mode CDM teardown sweeps orphan pivots (including `project_app_tags`) with monotonic microsecond stagger soft-delete
  - Scoped entity tag resolvers; slim GraphQL list queries (`getRolesList`, `getGroupsList`, etc.)

  **Testing & tooling**
  - E2E coverage for rich replace import teardown and direct `users[].groups` authorization
  - RBAC list-query benchmark script; gitignore ephemeral benchmark outputs under `docs/benchmarks/`

## 1.1.7

### Platform

**Docker images:** tagged `:1.1.7` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.7** (fixed group with apps).

### Patch Changes

- 3597d0a: Compact audit log payloads before insert so large CDM entities (for example resources with long action lists) no longer exceed `varchar(1000)` on audit tables and abort import transactions.

## 1.1.6

### Platform

**Docker images:** tagged `:1.1.6` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.6** (fixed group with apps).

### Patch Changes

- 50b8271: Allow project-level API keys to enqueue CDM sync and export jobs by mapping `enqueuedById` to the system user when the JWT `sub` is the API key id sentinel (`sub === jti`), fixing FK violations on `project_sync_jobs.enqueued_by_id`.

## 1.1.5

### Platform

**Docker images:** tagged `:1.1.5` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.5** (fixed group with apps).

### Patch Changes

- 1d6f27d: Make the Express JSON request body limit configurable via `API_JSON_BODY_LIMIT_BYTES` (default 10 MiB) so large CDM sync imports can be tuned without code changes.

## 1.1.4

### Platform

**Docker images:** tagged `:1.1.4` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.4** (fixed group with apps).

### Patch Changes

- 6abd436: Skip `su-exec` in the API Docker entrypoint when the container already runs as a non-root user, fixing startup on Kubernetes with `securityContext.runAsUser`.

## 1.1.3

### Platform

**Docker images:** tagged `:1.1.3` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.3** (fixed group with apps).

### Patch Changes

- 8c9af41: Skip storage directory chown in the API Docker entrypoint when the container is not running as root, so Kubernetes deployments with `readOnlyRootFilesystem` and `securityContext.runAsUser` can start successfully.

## 1.1.2

### Platform

**Docker images:** tagged `:1.1.2` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.2** (fixed group with apps).

### Patch Changes

- 01e0ed1: Fix GraphQL codegen duplicate schema types by splitting `schema-types` and operation outputs. Compile the API for production Docker images (replace `tsx` runtime), align REST routes and web hooks with generated types, and fix demo storage volume permissions via entrypoint.

## 1.1.1

### Platform

**Docker images:** tagged `:1.1.1` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.1** (fixed group with apps).

### Patch Changes

- 005ec00: Resolve platform version from `apps/api/package.json` at runtime for `/api/config` and OpenAPI. Remove deprecated `APP_VERSION` and `NEXT_PUBLIC_APP_VERSION` environment variables.

## 1.1.0

### Platform

Async CDM project sync jobs, export, and pre-sync rollback snapshots. **Breaking:** synchronous `syncProject` / `POST .../permissions/sync` removed — use enqueue-and-poll job APIs (see migration notes in package changelogs).

**Docker images:** tagged `:1.1.0` and `:latest` after this release.

**npm packages:** `@grantjs/schema`, `@grantjs/client`, `@grantjs/server`, `@grantjs/cli` at **1.1.0** (fixed group with apps).

## 1.0.0

### Platform

Initial semver release of the Grant platform.

**Docker images** (GHCR, `ghcr.io/grant-js/grant/`):

- `grant-api`
- `grant-web`
- `grant-docs`
- `example-nextjs`

Tags: `:1.0.0`, `:latest` (from current `:demo` build). Rolling demo continues to use `:demo` and `:sha-<commit>`.

**npm packages** (registry.npmjs.org):

- `@grantjs/schema@1.0.0`
- `@grantjs/client@1.0.1` (includes MFA step-up callback)
- `@grantjs/server@1.0.0`
- `@grantjs/cli@1.0.0`

### Highlights

- Multi-tenant RBAC API (GraphQL + REST), web dashboard, and documentation site
- Publishable SDKs: browser client, server adapters, CLI
- Demo deployment via Docker Compose (`:demo` images + `.env.demo`)
