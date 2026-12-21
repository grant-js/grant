# grant-web

## 1.36.0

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
- Updated dependencies [0120ef0]
  - @grantjs/schema@1.36.0
  - @grantjs/client@1.36.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.5

### Patch Changes

- @grantjs/client@1.35.5
  - @grantjs/schema@1.35.5
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.4

### Patch Changes

- c8c558e: Docs nav uses the two-piece shield-G mark and wordmark. The home hero uses the Glass 3D wide banner on desktop and the close-up on tighter viewports. OG/Twitter cards crop the wide banner to 1200×630. The README uses the 01 disc. Docs brand tokens use `#2B65FC`.
- e8c53b0: The Grant chrome uses the shield-G mark: a two-piece header (blue mark + wordmark), a blue-G email header with Grant in the footer, and a 16/32/48 bleed favicon that still reads at 16px. Email buttons and links use `#2B65FC` (light `--primary`) instead of `#2563eb`.
- f9678e8: The sign-in help accordion lists every configured social OAuth provider (GitHub and Google) and omits a provider when its client ID and secret are not set.
- @grantjs/client@1.35.4
  - @grantjs/schema@1.35.4
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.3

### Patch Changes

- 7b4f096: The create-user page offers the identity link when the address is already held by another user. An operator with `ProjectUser:LinkIdentity` in an organization project is asked to link: the page cannot know beforehand who holds the address, so the confirm step says the link is refused unless that user is an organization member not yet in the project. On confirm the user is created without the address and then linked, so a refused or failed link leaves the user in the project without an address and tells the operator to use Set email; on cancel nothing is created. Without the permission, or in an account project, the page explains the conflict instead of showing the raw API text. The confirm step is shared with the set-email dialog.
- 4b3c1ab: A failed GraphQL operation is sent once. The Apollo error link re-sent every operation it did not handle itself, so a refused mutation (a `CONFLICT` on create user, a validation error) reached the API twice and counted twice against rate limits. The link now re-sends an operation only after a successful session refresh or a verified MFA step-up; every other error reaches the caller once.
- @grantjs/client@1.35.3
  - @grantjs/schema@1.35.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.2

### Patch Changes

- @grantjs/client@1.35.2
  - @grantjs/schema@1.35.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.1

### Patch Changes

- 776b0a7: An API key's Permissions preview names Grant scopes by their resource again (`User · Query`, German `Benutzer · Query`) instead of the raw i18n key (`resources.names.user · Query`), in the card and table views. `PermissionLabel` showed a permission's resource name as it arrived, and a seeded catalogue resource arrives as an i18n key. The labels, their titles and the previews' order now use the translated name, and so do the Name and Resource columns and the go-to link labels of the role, group and user Permissions cards. A Grant scope is not an entity of the project, so in the preview, and in the Grant scopes card of the key's page (role and permission keys), it links to its resource in the new Grant scopes section of the API keys docs, in a new tab; a project scope still links to its permission page. The docs section lists each catalogue resource's actions with the standard organization and account roles that hold them, and a test keeps it in step with the catalogue. `resources.names.projectApp` is added in English and German.
- @grantjs/client@1.35.1
  - @grantjs/schema@1.35.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.35.0

### Minor Changes

- 3a4e4ba: Relationship lists name a permission by what it allows: the resource and the action (`Policy · policyget`) instead of the permission's name, which for an imported permission is often its owner's name, so a group's list no longer repeats the group's name on every row. A permission without a resource shows its name with the action; a permission with a condition gets a small filter mark. One `PermissionLabel` is used by the Permissions chips of the group and user lists, an API key's permissions chip and the Permissions cards of group, user and role pages; the cards' Action column, hidden by default, is folded into the label. Chip previews are ordered by resource, then action, then name. `GetGroupRelationsPreview` and `GetUserRelationsPreview` select each permission's `action`, `resource { id name }` and `condition`, and `GetApiKeys` its `condition`. German strings for the group Permissions card are added.
- d004d1e: The permission pickers in the New group, New role and New user forms show **Resource**, **Action** and **Condition** columns by default, so permissions that share a name (often an imported permission's owner) can be told apart before they are added. The columns use the table's existing column settings and can still be hidden. The condition chip reads _Yes_ or _No_ instead of _Has condition_ or _No condition_: _Yes_ is filled and opens the condition, _No_ is an outline chip; the tooltip and the accessible name keep the full wording. German strings for the group Permissions card are added.
- 0709536: A count chip's **View all** opens the entity's page at the card for that relation instead of at the top. Every relationship card on the user, role, group and permission pages has an anchor named after its relation (`#users`, `#roles`, `#groups`, `#permissions`, `#tags`, and `#api-keys` on a user's page); the page scrolls the card to just below the sticky header once it has rendered and opens it if it was collapsed, also on back, forward and a pasted URL. `FeatureModuleCard` takes the anchor as a prop, and one hook does the scrolling.
- 71a6106: Every relationship card on the user, role, group and permission pages has the list pages' toolbar: refresh, search, sort and the column menu. The read-only cards (a group's Members and Roles, a role's Users, a permission's Groups and Users) gain all four, searching and sorting in the API through the relationship lists' new `search` and `sort`, with the page count following the search; the cards that assign gain the sort control their stores already held. Each card uses the matching list page's own sorter (`UserSorter`, `GroupSorter`, `RoleSorter`, `PermissionSorter`, `TagSorter`, which now also take a card's own sort), and the API keys card shows its sorter again. Users cards show Name and Email as two columns, with "—" for a user without an Email sign-in; Groups and Roles cards add a Description column, hidden by default. The Permissions cards of group, user and role pages show the same columns as the permission pickers (Name, Resource, Action, Condition), so the name cell shows the permission's name rather than the resource-and-action label, which stays in the chips. `GetGroupRelationsPreview`, `GetRoleRelationsPreview` and `GetPermissionRelationsPreview` take `$search` and a sort per relationship and select `description` for groups and roles.

### Patch Changes

- Updated dependencies [3a4e4ba]
- Updated dependencies [71a6106]
- Updated dependencies [823153a]
  - @grantjs/schema@1.35.0
  - @grantjs/client@1.35.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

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

### Patch Changes

- Updated dependencies [fec703a]
- Updated dependencies [4b2004f]
- Updated dependencies [7fcc4f5]
- Updated dependencies [7ddafd0]
- Updated dependencies [74398d3]
  - @grantjs/schema@1.34.0
  - @grantjs/client@1.34.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.33.0

### Minor Changes

- 30b0af6: Role and group detail pages list who and what they are related to, read-only.

  - **Role page:** a _Users_ card with the users the role is assigned to directly, each shown with their email beside the name.
  - **Group page:** a _Roles_ card with the roles of the scope that include the group.

  The cards page ten at a time and link each row to its own page. They edit nothing: roles are still assigned on the user's page, and groups are still added to a role on the role's page. A viewer who may not list users or roles sees "Not available". The cards read `Role.users` and `Group.roles` through the documents the list chips already use.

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

### Patch Changes

- Updated dependencies [6e6387d]
- Updated dependencies [4584eb5]
  - @grantjs/schema@1.33.0
  - @grantjs/client@1.33.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.32.1

### Patch Changes

- @grantjs/client@1.32.1
  - @grantjs/schema@1.32.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.32.0

### Minor Changes

- 6e4a0a1: A CDM export can be imported again when its users have API keys. An export writes `clientSecret: null` on every key, which the import used to reject for the whole document. A key without a secret now creates nothing: the importing project's key that matches by `key` or `clientId` is left as it is (counted in `projectUserApiKeysUnchanged`, and not deleted on replace), and a key with no match is skipped. `SyncProjectResult.projectUserApiKeysSkippedNoSecret` counts the skipped keys, and the import job's result card shows it. Everything else in the document imports. Keys that carry a secret behave as before.
- 2c0bda0: The permission list shows whether each permission has a condition, in a new Condition column (table) and field (cards). The chip reads "Has condition" or "No condition". A permission with a condition opens like the relationship count chips, on hover after a short delay, focus or tap, and shows the condition as read-only JSON to scroll and copy. Without a condition the chip opens nothing. The list already loads `condition`, so nothing more is fetched. The chip-and-popover behaviour the count chips used is now one shared `ChipPopover`, which both build on.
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

### Patch Changes

- Updated dependencies [6e4a0a1]
- Updated dependencies [f37775d]
- Updated dependencies [366553f]
  - @grantjs/schema@1.32.0
  - @grantjs/client@1.32.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.31.1

### Patch Changes

- @grantjs/client@1.31.1
  - @grantjs/schema@1.31.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.31.0

### Minor Changes

- d50fd6c: Organization ownership can be transferred. The current owner hands the Organization Owner role to another member with `transferOrganizationOwnership` (GraphQL) or `POST /api/organizations/{id}/ownership-transfer` (REST), and either keeps a role below Owner or leaves the organization. An organization always has exactly one owner: the new owner gets Owner first, concurrent transfers serialize, and the caller must be a signed-in user who holds Owner (not an API key). The new owner must be a current, active member with a verified email. Refusals carry a stable `reason` (`OWNERSHIP_TRANSFER_*`) and a translation key. The transfer is gated by the new permission `Organization:TransferOwnership`, held by the Owner group only, which reaches existing databases through `db:seed` (no migration), and by the email and MFA guards of `deleteOrganization`. It publishes one `organization.ownership_transferred` event (webhook-subscribable; notifies both the previous and the new owner, in-app and by email, en/de) and one audit entry, with user ids and role ids only. `BadRequestError`, `NotFoundError` and `ConflictError` gain an optional `reason`, returned in the error `extensions`. The CLI lists the new operation. The organization Settings page gets an **Ownership** section (owner only): pick the new owner, choose the role you keep or leave, confirm by typing the organization name; refusals show the API's reason in English or German.
- a2955da: Organizations have a dedicated **Settings** page (`/dashboard/organizations/{organizationId}/settings`) with a **General** section (name and logo, the same mutation and picture upload as the Edit dialog), a **Security** section (the "Require MFA for sensitive actions" switch, moved out of the Edit dialog, same mutation and MFA step-up) and a **Danger zone** section with **Delete organization**. Deleting now asks you to type the organization **name** instead of its id, and is available only to callers who hold `Organization:delete`.

  The Edit dialog keeps only name and logo and no longer sends `requireMfaForSensitiveActions`, so saving it cannot change the MFA requirement. The organization row menu replaces **Delete** with **Settings**.

### Patch Changes

- 08a070f: The account menu (bottom left) links the Notifications settings page, like the settings sidebar does.
- d36f770: `pnpm dev` works again on a fresh clone. The web app and the Config app now run `next dev --webpack`, like their builds, because the schema's ESM `.js` specifiers resolve only through the webpack alias (Next 16 defaults to Turbopack). The root `dev` task now builds workspace dependencies first, so packages consumed from `dist` (`@grantjs/client`, `@grantjs/server`) exist before the apps start.
- Updated dependencies [d50fd6c]
  - @grantjs/schema@1.31.0
  - @grantjs/client@1.31.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.5

### Patch Changes

- Updated dependencies [db36e20]
- Updated dependencies [db36e20]
  - @grantjs/client@1.30.5
  - @grantjs/schema@1.30.5
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.4

### Patch Changes

- @grantjs/client@1.30.4
  - @grantjs/schema@1.30.4
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.3

### Patch Changes

- Updated dependencies [7365de2]
  - @grantjs/schema@1.30.3
  - @grantjs/client@1.30.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.2

### Patch Changes

- @grantjs/client@1.30.2
  - @grantjs/schema@1.30.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.1

### Patch Changes

- ed47089: Entity context menus no longer disappear or spin: the menu button is always there and enabled, the open menu shows a loading row while the user's permissions are checked, then the allowed actions, or "No actions available" when there are none. Applies to every entity list (API keys, groups, members, organizations, permissions, project apps, project sync jobs, projects, resources, roles, tags, users, webhooks).
- ed47089: Breadcrumbs show the full path on every dashboard page: the API key detail page now ends with the key's name (it stopped at "API Keys"), projects under a personal account have a crumb for the account, and Notifications, Branding, OAuth connections and the settings sub-pages (Profile, Security, Preferences, Privacy) have their crumb. A crumb names the loaded entity only when it is the one in the path, so a previously opened entity's name no longer shows on another one's page.
- ed47089: Every card view with body fields now lets you show, hide and reorder them from the toolbar's "Fields" picker: API keys, groups, members, permissions, project apps, project sync jobs, projects, resources, roles, signing keys and webhooks (organizations and tags cards have no body fields). The Project Apps and Signing Keys toolbars gain the picker. On the API keys page, switching between table and cards no longer leaves the picker empty.
- ed47089: Card views can show, hide and reorder their cards' body fields, like table columns: in card view the toolbar's picker lists the fields (labelled "Fields"), and the choice is saved per list and browser, with a reset. The card header and footer stay fixed. Users cards first; the other lists follow.
- ed47089: The set-email dialog offers to link a project user to the existing identity only when the user has no sign-in method of its own, the only case the link accepts. For a user with its own sign-in, the conflict now says that another user has the address and this user cannot be linked to them. The API's refusal for that case is reworded ("has its own sign-in, so it cannot be replaced by another identity").
- ed47089: Every relationship count in the dashboard lists previews what it counts. The tag counts on organizations, projects, resources and project apps open on hover, focus or tap and list those tags, and an API key granted permissions shows "Permissions (n)" as a chip listing them, each linking to its page (cards, table and the key's detail page). A resource's "6 actions" lists its actions the same way. These lists already load the items, so nothing is fetched. Role and permission names in every preview are translated even when the API sends their key in a different casing (`permissions.names.Group.Read`). A test fails when a list shows a relationship count without a preview.
- ed47089: Relationship count chips preview what they count. Hovering (after a short delay), focusing or tapping "3 roles" on a user, "2 groups" on a role, "6 permissions" on a group, or a tag count on users, roles, groups and permissions fetches that one entity's relationship and lists up to ten items, each linking to its detail page (tags as chips), with "View all" to the entity's page when there are more. Nothing is fetched before that. `@grantjs/schema` adds the four operation documents behind it (`GetUserRelationsPreview`, `GetRoleRelationsPreview`, `GetGroupRelationsPreview`, `GetPermissionRelationsPreview`); the GraphQL schema itself is unchanged.
- ed47089: The users list shows a user's email at a glance: the address of their Email sign-in method is the second line of the user card header, and the users table has an Email column (after Name, and like any column it can be hidden or moved; someone with a saved column order finds it at the end). Users who sign in only with GitHub or Google show nothing there; the sign-in method badges are unchanged.
- Updated dependencies [ed47089]
  - @grantjs/schema@1.30.1
  - @grantjs/client@1.30.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.30.0

### Patch Changes

- 8e93d56: The project user set-email dialog offers to link the user to the existing identity when another member of the organization already holds the address (`ProjectUser:LinkIdentity`, organization projects): a confirm step explains what moves and that the project user is removed. Without the permission, the conflict now says that another user has the address. Labels for the `LinkIdentity` permission and the `project.user_identity_linked` webhook event, in English and German.
- Updated dependencies [8e93d56]
- Updated dependencies [8e93d56]
  - @grantjs/schema@1.30.0
  - @grantjs/client@1.30.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.29.3

### Patch Changes

- @grantjs/client@1.29.3
  - @grantjs/schema@1.29.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.29.2

### Patch Changes

- 1148303: Extend the detail-page go-to links to the remaining relationships that have a detail page. A permission's resource now has an open button next to it inside a project (resources have no organization-level page, so none shows there). On a scope-based API key, rows in the Project scopes card link to that project permission; the Grant scopes card and the permissions of a role-based key stay without links. On an app, a scope row links to its project permission when exactly one permission has that resource and action; when several share it, the row shows no link rather than guess.
- 1148303: Add a go-to link to the relationship tables of the dashboard detail pages. The roles, groups and permissions tables on a user, the groups and permissions tables on a role, and the permissions table on a group now end in the same open button the list pages use, which leads to that role, group or permission's own detail page. It is a regular link, so Cmd/Ctrl-click or middle-click opens it in a new tab, and each one is labelled with the entity type and name for screen readers. The column always stays last and is not offered in the column picker.
- @grantjs/client@1.29.2
  - @grantjs/schema@1.29.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.29.1

### Patch Changes

- @grantjs/client@1.29.1
  - @grantjs/schema@1.29.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.29.0

### Patch Changes

- @grantjs/client@1.29.0
  - @grantjs/schema@1.29.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.28.0

### Patch Changes

- @grantjs/client@1.28.0
  - @grantjs/schema@1.28.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.27.1

### Patch Changes

- @grantjs/client@1.27.1
  - @grantjs/schema@1.27.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.27.0

### Minor Changes

- d5706c0: The web header no longer links to surfaces a deployment has turned off: the API reference link shows only while `SWAGGER_ENABLED` is on, and the GraphQL link only while the Apollo Sandbox (`APOLLO_PLAYGROUND`) is on. With `APOLLO_PLAYGROUND` off, `/graphql` now serves no landing page; before, Apollo Server fell back to its own Sandbox page whenever `NODE_ENV` was not `production`. `GET /api/config` now reports both as `apiReferenceEnabled` and `graphqlPlaygroundEnabled`, plus `docsUrl`. When `DOCS_URL` is set, every docs link in the web app (header and in-page help) points at that site, so an install can link to the public docs at `https://demo.grantjs.org/docs/` instead of hosting `/docs` itself; a trailing slash is fine. `DOCS_URL` no longer defaults to `http://localhost:5173`: left unset, the web app keeps linking to its own `/docs`.

### Patch Changes

- @grantjs/client@1.27.0
  - @grantjs/schema@1.27.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.26.0

### Minor Changes

- 72a9b65: Reorder data table columns in the column picker: it is now a list with a checkbox, a drag grip and move up / move down buttons per column (the buttons are the keyboard path and announce the new position). Checkbox, icon and avatar columns stay first and the actions column stays last. The order is remembered per user and table, and "Reset columns" restores the default order.
- 72a9b65: Resize data table columns: drag the handle on a header's right edge, or focus it and use the arrow keys (Shift for bigger steps, Home/End for the limits, Enter or double-click to reset). Widths are remembered per user and table, and "Reset columns" restores the default widths. Columns start as wide as their longest content (up to their declared width), data cells have consistent horizontal padding, and spare room in a narrow table goes to an empty trailing column instead of stretching the real ones.
- 72a9b65: Remember each user's column choices per table: the columns picked in a data table's column picker now survive a reload, and the picker gains a "Reset columns" action that restores the defaults.
- 72a9b65: Every table now resizes and starts at a width that fits its content. The Field / Value tables on the detail pages (and the user General card, which no longer has its own copy), the notification preference tables and the feature comparison in the email verification dialog use the shared data table: resizable data columns with saved widths per user and table, fixed-width switch and check columns, and an empty last column that takes the spare space. Tables without a column picker (project apps, signing keys, webhook deliveries) now get resize handles too.

### Patch Changes

- @grantjs/client@1.26.0
  - @grantjs/schema@1.26.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.25.1

### Patch Changes

- 1b97ee2: Shared DataTable scrolls horizontally again when its columns are wider than the container, keeping the column max widths and text truncation; every list view (projects, users, roles, groups, permissions, resources, tags, members, organizations, webhooks, project sync jobs, API keys) now offers the column picker in its toolbar.
- @grantjs/client@1.25.1
  - @grantjs/schema@1.25.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.25.0

### Patch Changes

- Updated dependencies [1f73b45]
  - @grantjs/schema@1.25.0
  - @grantjs/client@1.25.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.24.0

### Patch Changes

- Updated dependencies [6e6af55]
  - @grantjs/schema@1.24.0
  - @grantjs/client@1.24.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.23.1

### Patch Changes

- a1c4f39: Shared DataTable cells truncate wide text and keep the full value on the native title, and pagination footers keep the page counter on the left and navigation on the right.
- a1c4f39: Split the project API-key scope picker into Grant scopes and Project scopes cards, with an inset accordion under each resource.
- @grantjs/client@1.23.1
  - @grantjs/schema@1.23.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.23.0

### Minor Changes

- f5d212e: Project API keys get a dedicated create view: the authorization model is chosen first (a role or a set of permissions), then a role selector or a permission picker grouped by resource with an all-actions toggle and a search box, limited to what the signed-in user may attach. A key detail view shows a scopes card that edits permissions in place, and a role key can be converted to scopes through an explicit, confirmed action. Which actions the key list offers is now derived from what the user may attach.

### Patch Changes

- Updated dependencies [f5d212e]
  - @grantjs/schema@1.23.0
  - @grantjs/client@1.23.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.22.1

### Patch Changes

- @grantjs/client@1.22.1
  - @grantjs/schema@1.22.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.22.0

### Patch Changes

- Updated dependencies [3ffba94]
- Updated dependencies [3ffba94]
- Updated dependencies [3ffba94]
  - @grantjs/schema@1.22.0
  - @grantjs/client@1.22.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.21.0

### Patch Changes

- Updated dependencies [d19df19]
- Updated dependencies [d19df19]
  - @grantjs/schema@1.21.0
  - @grantjs/client@1.21.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.20.2

### Patch Changes

- Updated dependencies [0f2a493]
  - @grantjs/schema@1.20.2
  - @grantjs/client@1.20.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.20.1

### Patch Changes

- @grantjs/client@1.20.1
  - @grantjs/schema@1.20.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.20.0

### Patch Changes

- e2a8527: Operators with the `ProjectUser:SetPassword` permission get a "Set password" action on project users, with a confirmed-password dialog that applies the same password policy as the settings form and never keeps or repeats the value. The permission picker now shows the names and descriptions of `ProjectUser:SetPassword` and `ProjectUser:ExportCredentials`, and the webhook event list labels `project.user_password_set` (English and German). Also adds the missing translation for `project.user_email_changed` from #637.
- Updated dependencies [e2a8527]
  - @grantjs/schema@1.20.0
  - @grantjs/client@1.20.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.19.0

### Patch Changes

- Updated dependencies [334609d]
  - @grantjs/schema@1.19.0
  - @grantjs/client@1.19.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.11

### Patch Changes

- @grantjs/client@1.18.11
  - @grantjs/schema@1.18.11
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.10

### Patch Changes

- @grantjs/client@1.18.10
  - @grantjs/schema@1.18.10
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.9

### Patch Changes

- Updated dependencies [ecc6a27]
  - @grantjs/schema@1.18.9
  - @grantjs/client@1.18.9
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.8

### Patch Changes

- @grantjs/client@1.18.8
  - @grantjs/schema@1.18.8
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.7

### Patch Changes

- @grantjs/client@1.18.7
  - @grantjs/schema@1.18.7
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.6

### Patch Changes

- @grantjs/client@1.18.6
  - @grantjs/schema@1.18.6
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.5

### Patch Changes

- @grantjs/client@1.18.5
  - @grantjs/schema@1.18.5
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.4

### Patch Changes

- @grantjs/client@1.18.4
  - @grantjs/schema@1.18.4
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.3

### Patch Changes

- @grantjs/client@1.18.3
  - @grantjs/schema@1.18.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.2

### Patch Changes

- @grantjs/client@1.18.2
  - @grantjs/schema@1.18.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.1

### Patch Changes

- Updated dependencies [fcefe73]
  - @grantjs/schema@1.18.1
  - @grantjs/client@1.18.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.18.0

### Minor Changes

- b4a71fd: Webhooks now report every way access or an entity can change, so a consumer that keeps a copy of who holds what can stay correct. **Deleting a group now removes its memberships and emits one `user.group_revoked` per member**: a soft delete left the `user_groups` rows active (pointing at a deleted group) and a hard delete removed them without an event. **Removing a project member now revokes the user's project roles, groups and direct permissions first** (`user.role_revoked`, `user.group_revoked`, `user.permission_revoked`), where before only the membership row was removed. Deleting a role or a permission already emitted its revokes and is unchanged; there is no cap on the number of revokes, so a large delete is slower, not lossy. Ten event types were added, all webhook-only (no notification or email is created for them): `user.created`, `user.updated` and `user.deleted` (ids and the names of changed fields only; `user.updated` and `user.deleted` reach the user's project subscriptions, and `user.deleted` is emitted by self-deletion and account deletion), `project.user_updated` (project-member metadata), `api_key.deleted` (with the owning user as subject only when the key has exactly one), `tag.created`, `tag.updated`, `tag.deleted`, and `tag.linked` / `tag.unlinked` for tags on users, groups, roles, permissions and resources (`data.after` is `{ tagId, targetKind, targetId }`). Redaction is unchanged and there is no migration; subscriptions listing event types by name are unaffected, and the new types appear in the subscription picker.
- 2d0528c: Webhook deliveries now say **which user an event is about**. The CloudEvents envelope has a new extension attribute, `grantsubjectuser: { "userId": "…" }` (or `null` when the event has no subject user), next to `grantactor`. Revoke and remove events such as `user.role_revoked`, `user.group_revoked`, `user.permission_revoked` and `project.user_removed` used to arrive with an empty `data` (the internal `before` snapshot is not delivered) and a `subject` that is the id of the assignment record, so a consumer could not tell whose access changed; it can now read the user id from `grantsubjectuser`. `data` and redaction are unchanged, and the new attribute is additive.

### Patch Changes

- Updated dependencies [b4a71fd]
- Updated dependencies [366391c]
- Updated dependencies [2d0528c]
  - @grantjs/schema@1.18.0
  - @grantjs/client@1.18.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.17.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [87ca954]
- Updated dependencies [bb65914]
  - @grantjs/schema@1.17.0
  - @grantjs/client@1.17.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.16.1

### Patch Changes

- d7d869d: On a closed install (`AUTH_PUBLIC_SIGNUP_ENABLED=false`), login no longer creates a Personal account for an identity that has none. Registration was already gated, but the first platform login of an identity that exists without an account (a CDM-imported user, a user who only signed in to a Project App) created one, which gave console access: "Forgot password?" works for any email identity, so a password reset followed by a login was enough. Login now follows the register policy for every method (email and password, GitHub, Google) and, when it refuses, still issues the session, account-less. A valid organization invitation proof, the first human on an empty install, or an organization membership (an administrator added the user to an organization) still creates the account, exactly as before; an install with public sign-up on is unchanged.

  An account-less session reaches only user-scoped operations (profile, security, preferences, notifications, privacy including data export and deletion, project memberships); every account-scoped query, mutation and route is refused by the permission check. `createMySecondaryAccount` (GraphQL and `POST /api/me/accounts`) now follows the register policy for a user who owns no account, and users who already have an account can still add the complementary one. Linking a GitHub or Google sign-in to an existing identity that has no account no longer fails with "User does not have an account": it follows the same rule.

  `MeResponse` gains `hasOrganizationMembership` (GraphQL `me`, REST `GET /api/me`), which the console uses to tell a user with no workspace from an organization member who has no account.

  Console: after login an account-less user lands on Settings -> Project memberships, which explains that there is no workspace on this installation. The settings hub, the account settings page and every account-scoped dashboard page redirect there, the Account entry is hidden from the settings sidebar and the account menu, and the privacy page words the deletion as deleting the identity. English and German.

- Updated dependencies [d7d869d]
  - @grantjs/schema@1.16.1
  - @grantjs/client@1.16.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.16.0

### Patch Changes

- e236053: `GET /storage/*` answers 404 instead of 500 when the storage provider is not `local`. The API mounts `/storage` only for the local provider, so on the AWS target (S3) the path has no CloudFront behaviour and reaches the web function, whose rewrite to an API at `localhost:4000` failed with `ECONNREFUSED` and surfaced as a 500. The web proxy now reads `STORAGE_PROVIDER` and, for any provider other than `local` (or unset, which keeps `pnpm dev` and the local Docker setup as they were), answers an empty 404 itself. The AWS construct passes the provider to the web function. Local provider behaviour, including the rule that `imports/` is never served, is unchanged.
- Updated dependencies [bf408fb]
  - @grantjs/schema@1.16.0
  - @grantjs/client@1.16.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.15.0

### Minor Changes

- 65d1ec4: The web import dialog uploads the CDM file by reference (ADR 0009): it asks for an upload URL, PUTs the file's bytes straight to storage, and starts the job from the returned `uploadId`, so a file is no longer limited by the API's request body. The dropzone limit is no longer a hard-coded 25 MiB: `GET /api/config` now reports `cdmUploadMaxBytes` (`CDM_UPLOAD_MAX_BYTES`, default 64 MiB) and the dialog uses it; a refusal for size is shown as its own message with the limit. Files up to 8 MiB are still parsed in the browser for the preview, job name and entity-count hint; larger files go up unread, and the dialog asks for the import mode (merge or replace, with the replace confirmation) because it cannot read it from the file.

  The job detail shows the async import failure codes (`CDM_IMPORT_TOO_MANY_ENTITIES`, `_DOCUMENT_INVALID`, `_DOCUMENT_NOT_JSON`, `_REQUEST_MISMATCH`, `_UPLOAD_MISSING`, `_DOCUMENT_TOO_LARGE`, `_STORAGE_FAILURE`) as translated text (English and German), and shows a by-reference payload as "stored by reference, N MiB" instead of a JSON dump. `proxyClientMaxBodySize` is raised to 64 MB so an upload to local storage through the Next dev/standalone server is not cut at the 10 MB default.

### Patch Changes

- Updated dependencies [65d1ec4]
  - @grantjs/schema@1.15.0
  - @grantjs/client@1.15.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.14.3

### Patch Changes

- @grantjs/client@1.14.3
  - @grantjs/schema@1.14.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.14.2

### Patch Changes

- @grantjs/client@1.14.2
  - @grantjs/schema@1.14.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.14.1

### Patch Changes

- @grantjs/client@1.14.1
  - @grantjs/schema@1.14.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.14.0

### Patch Changes

- Updated dependencies [7c06af4]
  - @grantjs/client@1.14.0
  - @grantjs/schema@1.14.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.13.1

### Patch Changes

- 8952623: Hold hosted project sign-in until app-info branding resolves so the help panel and colors do not flash Grant defaults.
- @grantjs/client@1.13.1
  - @grantjs/schema@1.13.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.13.0

### Patch Changes

- @grantjs/client@1.13.0
  - @grantjs/schema@1.13.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.12.0

### Patch Changes

- Updated dependencies [6425580]
  - @grantjs/schema@1.12.0
  - @grantjs/client@1.12.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.11.0

### Patch Changes

- @grantjs/client@1.11.0
  - @grantjs/schema@1.11.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.10.0

### Minor Changes

- 3bcfc95: Add per-project GitHub and Google OAuth connections (bring-your-own IdP). Projects can store their own GitHub/Google client credentials; secrets are write-only and never returned on read. Hosted authorize and callback resolve the same project client.

### Patch Changes

- 6701cc2: Keep cropped profile, organization, and project pictures as the selected pixels instead of a blank PNG, including in Firefox.
- 3bcfc95: Clarify Project App OAuth provider toggles versus project connections, and make stored connection status easier to scan (gear affordance, Configured badge, callback URL spacing).
- Updated dependencies [3bcfc95]
  - @grantjs/schema@1.10.0
  - @grantjs/client@1.10.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.9.2

### Patch Changes

- 98cb9b0: Stop the in-app MFA step-up dialog from opening on the dedicated `/auth/mfa` login challenge.
  - @grantjs/schema@1.9.2
  - @grantjs/client@1.9.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.9.1

### Patch Changes

- 2216969: Send notification emails through branded MJML templates, and keep plus-addressed emails in invitation and login links.
  - @grantjs/schema@1.9.1
  - @grantjs/client@1.9.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.9.0

### Minor Changes

- 099972d: Add project and project-app branding for hosted OAuth: uploadable logos, primary color, help-panel visibility, and an app-level light/dark/system lock on sign-in and authorize pages.

### Patch Changes

- Updated dependencies [099972d]
  - @grantjs/schema@1.9.0
  - @grantjs/client@1.9.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.8.0

### Minor Changes

- f8d52ec: Add Google as a platform and project OAuth sign-in provider, with account linking, verified contact-email bind, and IdP profile picture inheritance.

### Patch Changes

- @grantjs/schema@1.8.0
- @grantjs/client@1.8.0
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.7.0

### Minor Changes

- 31399fc: Add organization logos that owners can upload and that replace initials in lists, the edit dialog, and the organization switcher.

  The logo is stored as `pictureUrl`, written only through `uploadOrganizationPicture` / `POST /api/organizations/:id/picture` (MIME and size checks, public storage). `Organization:UploadPicture` is granted to Organization Owner. Existing deployments need `db:seed` so the new permission is inserted.

### Patch Changes

- Updated dependencies [31399fc]
  - @grantjs/schema@1.7.0
  - @grantjs/client@1.7.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.6.2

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
  - @grantjs/schema@1.6.2
  - @grantjs/client@1.6.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.6.1

### Patch Changes

- @grantjs/schema@1.6.1
- @grantjs/client@1.6.1
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.6.0

### Patch Changes

- @grantjs/schema@1.6.0
- @grantjs/client@1.6.0
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.5.5

### Patch Changes

- @grantjs/schema@1.5.5
- @grantjs/client@1.5.5
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.5.4

### Patch Changes

- 9caf929: Fix grant-web Docker startup by shipping @swc/helpers ESM in the Next standalone bundle (next 16.3.2).
  - @grantjs/schema@1.5.4
  - @grantjs/client@1.5.4
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.5.3

### Patch Changes

- Updated dependencies [178dd71]
  - @grantjs/schema@1.5.3
  - @grantjs/client@1.5.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.5.2

### Patch Changes

- @grantjs/schema@1.5.2
- @grantjs/client@1.5.2
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.5.1

### Patch Changes

- a720d40: Align webhook create with full-page create viewers and route webhook/notification UI data through Apollo.

  Replace the create dialog with a `/webhooks/new` create viewer (shared events DataTable for create and edit), polish the one-time signing-secret dialog, and migrate webhooks and notifications hooks off REST so idle 401s refresh via Apollo like the rest of the dashboard.
  - @grantjs/schema@1.5.1
  - @grantjs/client@1.5.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.5.0

### Minor Changes

- c515e3e: Add a domain-event backbone with project webhooks and in-app notifications.

  Services publish catalogued events into a transactional outbox that drives signed webhook delivery and preference-aware notifications. The release covers IAM CRUD and assignment events, API key rotate (`api_key.rotated`), CDM import event suppression with `project_sync.completed` / `project_sync.failed` summaries, and dashboard UI for subscriptions, deliveries, and the notification center.

### Patch Changes

- Updated dependencies [c515e3e]
  - @grantjs/schema@1.5.0
  - @grantjs/client@1.5.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.4.2

### Patch Changes

- @grantjs/schema@1.4.2
- @grantjs/client@1.4.2
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.4.1

### Patch Changes

- 4fcca1d: Separate shareable organization invitation links from email-delivered verification proof so copied invitation links cannot auto-verify an email address.
- Updated dependencies [4fcca1d]
  - @grantjs/schema@1.4.1
  - @grantjs/client@1.4.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.4.0

### Patch Changes

- Updated dependencies [fd61e91]
  - @grantjs/schema@1.4.0
  - @grantjs/client@1.4.0
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.3.3

### Patch Changes

- @grantjs/schema@1.3.3
- @grantjs/client@1.3.3
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.3.2

### Patch Changes

- ed06fc0: Improve detail page loading states with skeleton placeholders, hide native search clear
  controls, and fix project app update validation for existing sign-up and primary tag values.
- Updated dependencies [ed06fc0]
  - @grantjs/client@1.3.2
  - @grantjs/schema@1.3.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.3.1

### Patch Changes

- Updated dependencies [2f5b331]
  - @grantjs/client@1.3.1
  - @grantjs/schema@1.3.1
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.3.0

### Patch Changes

- @grantjs/schema@1.3.0
- @grantjs/client@1.3.0
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.2.0

### Patch Changes

- @grantjs/schema@1.2.0
- @grantjs/client@1.2.0
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.1.7

### Patch Changes

- @grantjs/schema@1.1.7
- @grantjs/client@1.1.7
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.1.6

### Patch Changes

- @grantjs/schema@1.1.6
- @grantjs/client@1.1.6
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.1.5

### Patch Changes

- @grantjs/schema@1.1.5
- @grantjs/client@1.1.5
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.1.4

### Patch Changes

- Updated dependencies [6abd436]
  - @grantjs/schema@1.1.4
  - @grantjs/client@1.1.4
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.1.3

### Patch Changes

- Updated dependencies [8c9af41]
  - @grantjs/schema@1.1.3
  - @grantjs/client@1.1.3
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.1.2

### Patch Changes

- Updated dependencies [01e0ed1]
  - @grantjs/schema@1.1.2
  - @grantjs/client@1.1.2
  - @grantjs/core@1.0.0
  - @grantjs/constants@1.0.0

## 1.1.1

### Patch Changes

- @grantjs/schema@1.1.1
- @grantjs/client@1.1.1
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0

## 1.1.0

### Patch Changes

- @grantjs/schema@1.1.0
- @grantjs/client@1.1.0
- @grantjs/core@1.0.0
- @grantjs/constants@1.0.0
