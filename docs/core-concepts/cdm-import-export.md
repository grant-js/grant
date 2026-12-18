---
title: CDM Import & Export
description: Import and export a project’s permission model as CDM JSON, async jobs, rollback snapshots, and APIs
---

# CDM Import & Export

**CDM** (Canonical Data Model) is a versioned JSON document that captures a project’s permission graph—roles, groups, permissions, resources, tags, and optional users. Use it to **clone**, **back up**, or **port** a model between Grant instances or from an external system.

Operators typically work from **Project → Import/Export** in the dashboard. Each import or export runs as an **async job**; large payloads are never applied inline.

## How it works

You start work from **Import/Export**. Grant runs the job in the background while the **jobs list** keeps updating; when it finishes, open the job to review tabs or download a file.

### Import

```bmermaid diagram-cdm-flow
sequenceDiagram
  actor You as You
  participant Screen as Import / Export
  participant Jobs as Jobs list
  participant Grant as Grant

  rect Upload
  Note over You, Screen: 1 · Upload
  You->>Screen: CDM file (.json)
  Screen->>Grant: Start import
  end

  rect Background
  Note over Grant, Jobs: 2 · Background
  Grant-->>Jobs: Pending → running
  Jobs-->>You: List updates
  Grant->>+Grant: Snapshot, then apply
  Note right of Grant: merge or replace
  Grant->>-Grant: Done
  end

  rect Review
  Note over Jobs, You: 3 · Review
  alt Success
    Grant-->>Jobs: Completed
    You->>Jobs: Details · Result · Payload
    You->>Grant: Rollback snapshot (optional)
  else Failed or cancelled
    Grant-->>Jobs: Failed / cancelled
    You->>Jobs: Details — error, warnings
  end
  end
```

- **`mode`** in the file sets **merge** (default) or **replace**; replace requires **`confirmDestructive`**.
- Only **CDM-managed** rows are updated, plus the rows made outside CDM that the file names by their generated key ([adopted](#adoption)); other project data is untouched.
- **Domain events:** entity-level events (`role.created`, `user.role_assigned`, …) are **suppressed** for the duration of `importProjectCdm` (including replace teardown) so imports do not flood webhooks or in-app notifications. When the async job finishes, Grant emits a single summary event — `project_sync.completed` or `project_sync.failed` — with job/project ids, operation (`import` \| `export`), and import counters or a short error message. See [Events, Webhooks & Notifications](/core-concepts/events-webhooks-notifications#cdm-import-suppression).

### Export

```bmermaid diagram-cdm-flow
sequenceDiagram
  actor You as You
  participant Dialog as Export dialog
  participant Jobs as Jobs list
  participant Grant as Grant

  rect Configure
  Note over You, Dialog: 1 · Configure
  You->>Dialog: Contents — sections to include
  You->>Dialog: Options — strategy, version, …
  Note right of Dialog: Hints for a later import
  Dialog->>Grant: Start export
  end

  rect Background
  Note over Grant, Jobs: 2 · Background
  Grant-->>Jobs: Pending → running
  Jobs-->>You: Strategy on list
  Grant->>+Grant: Build CDM from project
  Grant->>-Grant: Done
  end

  rect Download
  Note over Jobs, You: 3 · Download
  Grant-->>Jobs: Completed
  You->>Jobs: Details — status, mode, version
  You->>Grant: Exported CDM
  end
```

- **Contents** chooses what goes in the file (e.g. permissions requires resources).
- **Options** are embedded in the download as `mode`; they do not change live data now. Job **Details** shows the same strategy and version—there is no separate options tab.

## Payload shape

Imports and exports use **`SyncProjectInput`** (GraphQL / codegen). Top-level fields:

| Field         | Purpose                                                       |
| ------------- | ------------------------------------------------------------- |
| `version`     | Schema version (currently `1`)                                |
| `id`          | Optional correlation id for audit / idempotency               |
| `mode`        | Import policy: `strategy`, `onConflict`, `confirmDestructive` |
| `resources`   | Project-scoped custom resources + membership                  |
| `permissions` | Project-scoped custom permissions + membership                |
| `groups`      | Group definitions and permission grouping                     |
| `roles`       | Roles with `groups`, `permissions`, tags                      |
| `users`       | User definitions / assignments + optional `userKey`           |
| `tags`        | Tag definitions + `project_tags` membership                   |

**Section rules**

- Every section is optional; omit a section to leave it unchanged (export) or skip it (import).
- If `permissions` is present, **`resources` must be present** in the same document.
- Grant does **not** auto-generate synthetic roles. Use the explicit CDM fields below for each grant path.
- **`user_tags` are global**—re-importing them affects every project the user belongs to. See [Tags & Relationships → CDM lifecycle](/core-concepts/tags-relationships#cdm-lifecycle-for-tags).

### Permission assignment paths (v1)

Each path in the document maps to native Grant edges on import:

| CDM fields                                                    | Runtime path                     |
| ------------------------------------------------------------- | -------------------------------- |
| `groups[].permissions` + `roles[].groups` + `users[].roles`   | User → Role → Group → Permission |
| `groups[].permissions` + `users[].groups`                     | User → Group → Permission        |
| `roles[].permissions` (no `roles[].groups`) + `users[].roles` | User → Role → Permission         |
| `users[].permissions`                                         | User → Permission                |

A role may also carry **no permissions at all**: `roles[]` without `permissions` and without `groups` is valid. Import creates the role itself (name, description, tags, metadata) with no `role_permissions`, no group and no permission links; it is a pure label whose permissions can be attached later, for example by a later import or through the API. Export emits it again as a role with an empty `permissions` list, so it survives a round trip. Validation also accepts empty permissions on the group path: when `roles[].groups` is set and those groups carry no permissions, the role has no permissions either, and import creates the role and its groups with no permission links.

#### Role groups {#role-groups}

`roles[].groups` lists the groups a role is linked to (`role_groups`). Each key must have an entry in `groups[]`; a key with none is **refused**, naming the role and group position (`roles[1].groups[0]: unknown group key '…'`), as `users[].groups` is. Earlier versions ignored such a key silently.

- **One group per key.** Import creates each group from its `groups[]` entry, under the **document's group key** (it used to create one group per role, keyed by the role's key). A group that several roles, or users, name is created once and linked to each.
- **A group keeps its own data:** name, description, `permissions`, `tags` and `primaryTag`, `searchable` and `metadata`. The role's `metadata` is not copied onto the group.
- **A role keeps only what its groups do not give it.** A permission of `roles[].permissions` that none of the role's groups carries is linked to the role directly (`role_permissions`). One a group carries stays on the group only, so a group-only user gets what the group says and no more.
- **Export writes every link.** A role linked to several groups exports all of them in `roles[].groups`, sorted by the groups' keys, and each group once in `groups[]`. Only live links to live groups of the project are exported. An exported group's `metadata` holds its importer `cdmSource` next to `grantGroupId`.

Export emits the same fields. Users may have **roles only**, **direct permissions only**, **direct groups only**, or any combination.

Duplicate `users[].roles` keys are kept in the expanded document. Import writes each unique `(user, role)` pair once and still counts `userRolesAssigned` once per listing. HTTP role assignment stays one request per pair.

**Legacy documents:** if `users[].roles` contains `synthetic:role:user:…:direct`, import strips those keys and adds a job warning. Use `users.permissions` instead.

Replace-import removes existing **CDM-managed** rows for the project, then applies the payload. See [RBAC](/architecture/rbac) for how roles, groups, and permissions connect.

## Global catalog vs CDM-owned

|                    | Global catalog                                                                                                                                                            | CDM-owned rows                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **What**           | Seeded `resources` / `permissions` shared by all projects                                                                                                                 | Rows with `metadata.cdmImport` for this project |
| **In export JSON** | Referenced as `resourceSlug:action` strings in roles and users; also **listed** in `resources` / `permissions` (flagged as a catalog snapshot) when linked to the project | Listed in CDM sections                          |
| **On edit**        | Changes affect **every** project using that catalog row                                                                                                                   | Scoped to the project’s CDM import envelope     |
| **Isolation**      | Not isolated per project today                                                                                                                                            | —                                               |

Imports resolve standard grants via **`permissionRefs`** (`resourceSlug` + `action` [+ `condition`]). An export's `resources` / `permissions` arrays list **every row linked to the project** (`project_resources` / `project_permissions`): the project's own definitions and the catalog rows it uses, not the whole system catalog. A catalog row is flagged `cdmExportCatalogSnapshot` and is **bound**, never created, on import. See [Catalog snapshot rows on another instance](#catalog-snapshot-binding).

### Catalog snapshot rows on another instance {#catalog-snapshot-binding}

Catalog ids are per instance, so a snapshot row binds like this, in order:

1. **By Grant id.** `metadata.grantResourceId` / `grantPermissionId` binds when that id is a **catalog row** of this instance (a row with no `cdmImport` marker) with the same resource slug (and, for a permission, the same action).
2. **By slug.** Otherwise the catalog row with the same slug binds: for a resource its slug, for a permission its resource slug + action + `condition`. The import result counts each of these in `catalogRowsBoundBySlug` (a document from another Grant instance has no matching ids, so every snapshot row counts).
3. **Neither.** The import is refused before anything is written, with `resources[<index>]: no catalog resource on this instance matches this row` (or `permissions[<index>]: …`), naming the position only. A slug shared by several catalog resources, or a slug + action + condition matched by several permissions, is refused the same way. An import **never creates** catalog rows from a document.

A custom resource or permission another project's import made carries that project's marker, so it is not a catalog row and never binds, by id or by slug. A row made in the UI has no marker and counts as a catalog row.

::: info
**Strict per-project catalog isolation** (forking global permissions so edits never leak across projects) is not shipped. Treat catalog rows as **instance-wide** until a portable-catalog mode exists. See [Future: portable catalog](#future-portable-catalog) below.
:::

### Permission strings in roles and users

Each `roles[].permissions` or `users[].permissions` entry is either:

| Form                       | Example                                                                | When                                                                    |
| -------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Document key               | Matches `permissions[].key` in the same file                           | Custom permission defined in CDM                                        |
| Catalog ref                | `project:update`                                                       | Slug + action; slug must not contain `:`                                |
| Catalog ref with condition | `docs:read?condition={"StringEquals":{"metadata.department":"sales"}}` | The permission has a `condition`; the JSON object follows `?condition=` |

Slugs are normalized (lowercase, hyphenated). A reference without `?condition=` names the permission with **no** condition (the only form documents written before this format existed use, so they parse as before); one with it names the permission whose condition equals the JSON object, whatever the key order. Export writes the condition in a canonical form (keys sorted).

A reference resolves **only to catalog permissions and to the importing project's own** custom permissions: another project's custom permission is never a candidate, whatever its slug and action. If more than one candidate has the same slug, action and condition, the import is refused.

An export lists a permission as a `permissions[]` entry, referenced by its key, whenever the project links it: a permission whose resource the project does not link has that resource listed in `resources[]` too. A permission the project does not link is referenced by slug + action + condition.

## External keys {#identity-contract-opaque-external-keys}

Every CDM-portable entity has an opaque **`externalKey`**:

| Source           | Rule                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Importer**     | You supply the key; must be unique within its section                                                                                                                                                        |
| **Exporter**     | A tag, resource, permission, role, group, user or user API key an import created keeps that import's key. Any other row gets a generated key like `cdm-tag-3f2a9b1c…`, built from its kind and Grant id only |
| **Traceability** | Original Grant ids live in `metadata.cdmSource` (`grantRoleId`, `grantTagId`, …)—never as cross-references                                                                                                   |

An export uses one key per entity everywhere it names it, so every reference resolves when the document is imported again:

- a role: `roles[].key` and `users[].roles`;
- a group: `groups[].key`, `roles[].groups` and `users[].groups`;
- a tag: `tags[].key` and every `tags` / `primaryTag` list, in roles, groups, users, resources and permissions;
- a resource: `resources[].key` and `permissions[].resource`;
- a permission: `permissions[].key` and the permission lists of roles, groups and users.

**The keys stay the same across exports.** For a tag, resource, permission, role or group, the key is the one the document gave it when an import created the row (`metadata.cdmImport.externalKey`, read only when it is for this project and this kind). A row not made by an import gets a generated key from its kind and Grant id alone. A name, colour, slug or action is never part of it, so renaming a tag, or recolouring it, does not change its key. Keys generated by earlier versions also hashed those fields, so a generated key may differ from the one an older export wrote; an imported row's key never changes.

**Users:** reference an existing account with `userAssignments[].userId`, or define `users[]` and link via `userAssignments[].userKey` → `users[].externalKey`.

**Resolving permission refs** (in `roleTemplates` / `userAssignments`), in order:

1. `permissionKey` → permission in the same document
2. `permissionId` → existing Grant UUID (legacy; new exports omit this)
3. `(resourceSlug, action [, condition])` → global catalog

## Merge, replace and rows made outside CDM {#merge-semantics}

A document names its roles, groups, tags, custom resources, custom permissions and project-user API keys by key (see [external keys](#identity-contract-opaque-external-keys)). An import first looks each key up **in the importing project**, in one batched query per kind, and a key that names a row of the project is that row, not a new one. Re-importing an export into the project it came from therefore creates nothing.

### What counts as a match {#key-match}

1. The project's live row of that kind that carries **this project's** import marker for the key (`metadata.cdmImport`: this project, this kind, this `externalKey`), and is still linked to the project. A marker for another project never matches.
2. For **roles, groups and tags** only: otherwise a live row of the project with **no `cdmImport` marker at all** whose generated key (`cdm-role-…`, built from the kind and the Grant id, see [external keys](#identity-contract-opaque-external-keys)) is the key. See [adoption](#adoption).

Resources and permissions made outside CDM are exported as catalog snapshot rows and bind by id, as before; they are never adopted.

### What a merge does with a match {#merge-update}

A merge (the default) **updates the row in place**: name, description, colour, actions, condition, slug, `metadata` / `cdmSource` and `searchable`, the tag pivots (the primary flag moves to the tag the document marks primary), and it adds the links the document lists and the row lacks (a role's groups and direct permissions, a group's permissions, a role's, group's, resource's and permission's tags). The writes go through the same services the UI uses. A row whose name, description and metadata already say what the document says is not written and not counted, so a second merge of the same document changes nothing.

**A merge is additive: it never removes a link.** A role the document no longer links to a group, a tag it no longer lists, a permission it no longer gives a group: all stay. To make a project match the document, use **replace**.

A key that names nothing is created, as before. The document's `metadata` replaces the row's `cdmSource` on update, so a key the document dropped goes away from `cdmSource`; keys set on the row outside CDM are kept.

### `mode.onConflict` {#on-conflict}

`mode.onConflict` decides what a **merge** does with a key that names a row of the project:

| Value              | Merge                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `update` (default) | Rewrite the matched row as above. Omitted or `null` means `update`.                                                                                    |
| `skip`             | Leave the matched row, and the tag pivots that would have been written to it, as they are. Its key still resolves in the file.                         |
| `fail`             | Refuse the import at the first key that names a row of the project. Nothing is written (one transaction). The message names the position, not the row. |

A **replace** ignores it: it rebuilds every row the document names. It applies to roles, groups, tags, custom resources, custom permissions and API keys matched by `externalKey`. Users are matched by [their own rules](#grant-user-id).

### Adoption: replace and rows made outside CDM {#adoption}

A role, group or tag made in the UI or through the API has no import marker. An export still names it, by a generated key. Replace removes only marked rows, so before adoption a replace of that export **copied** each such row once.

Now the row is **adopted**: a row of the importing project with no `cdmImport` marker whose generated key is a key of the document is matched, updated and **marked** with the key (in merge and replace alike), instead of being created again. A replace of a project's own export therefore ends with exactly one row per key.

- Adoption looks only at rows linked to the importing project. A row of another project is never matched, never marked, never changed: importing project A's export into project B creates new rows in B and leaves A's alone.
- A row with any `cdmImport` marker, for any project or kind, is never adopted.
- Teardown is unchanged: a replace removes only marked rows. An unmarked row the document does not name is **left as it is**.
- An adopted row is additive in replace too: it keeps links the document does not list, since it was not torn down. Rows the import created are rebuilt, so replace still makes them match the document.

### Rows that share a key {#duplicate-keys}

A project merged before this change can hold several rows with one key. A merge matches the **oldest live row** (`created_at`, then id), leaves the others as they are and deletes nothing, and adds one warning per kind such as `roles: 3 duplicate row(s) for 2 key(s) in this project; each key matched its oldest row and nothing was deleted`. The warning carries the kind and the counts, never a key, a name or an id.

### Project-user API keys on a merge {#merge-api-keys}

A key with a `clientSecret` whose `externalKey` names a CDM key of the project is that key: it is **kept** when it holds that secret and **rotated** when it does not (the [replace rule](#replace-api-key-identity)), never created again and never deleted. The importer's `cdmSource` metadata on the project link is rewritten when it differs (`projectUserApiKeysUpdated`). The key's name, description and expiry are not rewritten: no import path updates them. A key with no match is created. A key without a secret is handled as [before](#api-keys-without-secret).

### Counters {#merge-counters}

The import result adds `rolesUpdated`, `groupsUpdated`, `tagsUpdated`, `resourcesUpdated`, `permissionsUpdated` and `projectUserApiKeysUpdated`: the rows matched by key (or adopted) and actually rewritten. The existing `…Created` counters count only the rows that were created, and the `…Linked` counters only links that were added. `catalogRowsBoundBySlug` counts the catalog snapshot rows that [bound by slug](#catalog-snapshot-binding) because their Grant id named nothing on this instance.

## Provisioned users

The optional **`users`** section creates or resolves global Grant users for inbound porting, then the assignment fields (`roles`, `groups`, or `permissions`) add project membership. CDM user imports never create Grant accounts, sessions, OTPs, or outgoing verification emails, and never choose a password: the only credential an import can carry is a hash you already hold ([below](#password-credentials)).

User keys support two important modes:

| Resolver            | Behavior                                                                                                                                                                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `findBy: id`        | `key.value` is a Grant user id. A live user with that id is used directly, without global user provisioning. An id no user has on this instance is [imported as a keyed user](#unknown-user-id) under the same value; an id of a deleted user is refused.                                                                                        |
| `findBy: key`/empty | `key.value` is a CDM-local external key. Grant creates or reuses a user with `metadata.cdmImport` for this project; with [`grantUserId`](#grant-user-id) it reuses a named existing Grant user instead of creating one.                                                                                                                          |
| `findBy: email`     | `key.value` is normalized to lowercase and resolved against the global authentication catalog. If no identity exists, Grant creates a global user plus an email authentication method with `isVerified: false`. The identity has no platform password; a [`password`](#password-credentials) becomes a credential of the importing project only. |

### Matching an existing Grant user: `key.grantUserId` {#grant-user-id}

A `findBy: key` user may also carry `key.grantUserId`, the id of an existing Grant user that this key _is_. Use it when a person was created in Grant first and your own system later learns of them: the import reuses that user instead of creating a second one, and your document keeps the same key on every import.

```json
{
  "key": {
    "value": "legacy-user-17",
    "findBy": "key",
    "grantUserId": "0b6f3b0e-8f55-4d37-9d1f-3a1e5c2a7d10"
  },
  "name": "Ada Lovelace",
  "roles": ["editor"]
}
```

- **The rule, in order.** (1) If a live user of this project already carries the key, that user is used; a `grantUserId` naming a different user is refused. (2) Otherwise the named user must exist and be live (not deleted), and must not already be imported into this project under another key (neither the membership row's marker nor the global user's marker may name this project with a different key), and no other entry of the same document may already resolve to that user, since a membership row holds one key; that user is then the one. (3) With no `grantUserId` and nothing under the key, a user is created, as before.
- **Refusals** fail and roll back the whole import, like the other document rules. The message names the position in `users[]` and never the key or an id: `grantUserId does not name an existing user`, `grantUserId is already imported under another key`, `grantUserId names another user than the one already imported under this key`. A `grantUserId` is also refused (naming the position) when it is not a UUID or when the user is not identified by `findBy: key`: with `findBy: id` the value already is the id, and with `findBy: email` the person is resolved by address.
- **Membership comes from the assignment.** Users are global in Grant, and there is no tenant a user belongs to, so the match does not require the person to be a member already; as for `findBy: id`, the document's assignment (`roles`, `groups` or `permissions`) is what adds them to the importing project. A user the document names but does not assign gets no membership and no marker yet; the next import with the hint matches again.
- **The key sticks.** For a user the document assigns, the import writes this project's `metadata.cdmImport` marker on the **project membership row** (the global user is not changed), so the next import resolves the same key to the same user without the hint. The key lookup reads the membership row's marker as well as the global one (see [Row metadata](#row-metadata)).
- **No events, no removals.** A match publishes no domain event and never changes the matched user's name. A `replace` import removes no membership and no user, so a matched user keeps their membership and marker.
- **Not exported as keyed.** The export lists users by the global marker, so a user matched this way is exported as a `findBy: id` reference, not as a keyed `users[]` entry.

For `findBy: email`, import treats the address as an identity claim, not proof of mailbox ownership. The email method reserves/links the global identity but remains unverified until Grant sees a later inbox-proof flow, such as project OAuth email magic link.

### Users named by an id this instance does not have {#unknown-user-id}

An export lists a user that carries no import marker for the project as `users[].key = { value: <Grant user id>, findBy: 'id' }`. That id belongs to the instance that exported the document. Imported into another instance, the id names nobody, so the import does not fail: it falls back to a keyed user.

- **A live user is used as before.** When a live user with that id exists, the entry is unchanged: the same instance imports a document exactly as it always has.
- **An unknown id becomes a keyed user.** When no user row has that id, the entry is imported as `findBy: key` under the same value. Grant creates the user on the first import and reuses it, through its import marker, on every later import of the same document, so a second import creates nobody. The user has no address and shows as `User`; the document's `name` goes to the project display name, as for any keyed user. Its roles, groups, permissions and tags are linked as the document says.
- **A deleted id is refused.** When the id belongs to a deleted user, the whole import fails before anything is written. The message names the position only (`users[4]: findBy id names a deleted user`), never the id.
- **One value, two entries is refused.** When the same document also holds a `findBy: key` entry with that value, the import is refused naming the position of the id entry, because the two would be one user.
- **The counter.** The import result reports `usersKeyedFromUnknownId`, a number only, and adds one warning with the count when it is above 0. Neither carries an id or a key.
- **One lookup.** The ids of a document are checked with a single query that reads only `id` and `deleted_at`.

### Exports from Grant 1.32 and earlier {#legacy-user-entries}

Exports written by Grant 1.32.0 and earlier list, for every user an import created, a second bare entry next to the real one. Importing those entries created an orphan user for each, with no membership, and one warning each. The import now skips them.

- **What is skipped.** A `users[]` entry is skipped only when all of this holds: its key is a generated `cdm-user-` key (`cdm-user-` and 16 hex characters) with `findBy: key` or no `findBy`; `metadata.grantUserId` is a string; it has no roles, groups, permissions, tags or primary tag; it has no API keys and no password. An entry that differs in any one of these is imported as usual.
- **What it leaves out.** A skipped entry writes no user, import marker, membership or tag. The real entry for the same person is unaffected.
- **The counter.** The result reports `usersSkippedLegacyExportEntry`, a number only, and one warning with the count when it is above 0. Neither carries a key.
- **New exports.** A current export could match only for a user that has no import key and no assignments. That user would get no membership anyway.

### An import never names the person {#user-names}

A user's global `name` belongs to the person: it is what they see in their own account and what Grant shows wherever no project is in view. The document's `name` never goes there. A user the import **creates** gets the name a first-time sign-up would get, as if Grant had never known them: the part of the address before `@` for `findBy: email`, and `User` for `findBy: key` (the key is never used, since it can be an address or a source id). The import never changes the global name afterwards, for `findBy: key` and `findBy: email` alike, whether the user is an account that existed before the import, one matched by [`grantUserId`](#grant-user-id), or one an earlier import created.

- **The document's name goes to the project.** It becomes this project's display name for the person (next section), which is what the project shows, and what an export gives back.
- **Claiming the identity names the person.** When the person proves the mailbox and claims the identity (Google or GitHub sign-in, or registering from an organization invitation), they take the name that sign-up path gives a new user: the provider's profile name, or the address before `@`. See [Claiming an unverified identity](/core-concepts/sign-in-providers#claiming-an-unverified-identity).
- **The counter.** `usersRenamed` is deprecated and always 0.
- **Users imported by earlier releases** keep the document's name as their global name until they claim the identity.

### Each project keeps its own name {#project-display-names}

The global `name` above is not the name a project shows. Every provisioned user of the document, whether the import created, reused or matched them, also gets **this project's name for the person**: the import sets the membership's `display_name` to the document's trimmed `name` when it differs, and in project scope `name` reads `displayName ?? name`. Two projects that import the same person therefore keep different names, and a matched or shared user's global name is never touched.

- **One write path.** The ordinary project-user profile update: an audit row, and no `project.user_profile_updated` event (events are suppressed during an import). An unchanged name writes nothing and is not counted.
- **The counter.** `projectDisplayNamesUpdated`, a number only.
- **A replace import overwrites edits.** An operator's or a person's own edit of the project display name is replaced by the document's name on the next import that lists them with a different name.
- **Length.** The column holds 255 characters. A longer `name` fails the whole import (naming the position in `users[]`); it is never truncated.
- **Export.** `users[].name` of an exported user is this project's display name, or the global name when the project has none, so an import followed by an export gives the document's names back. Users assigned roles, groups or permissions are named the same way, so on another instance a user [imported from an unknown id](#unknown-user-id) gets the person's name as this project's display name instead of the id.

### Users in an export {#users-in-export}

- **One entry per user, under one key.** A user an export names has the key an import gave it. The key is read from this project's **membership row** marker first, then from the global user's marker, so a user matched by e-mail or `grantUserId` (which only carries the membership marker) comes out keyed instead of as `findBy: id`. A generated `cdm-user-…` key is used only for a user with no import key at all. Assigned users, API keys and users the import created without assigning anything all resolve the key the same way.
- **No duplicate of an assigned user.** A user an import created and the document assigns roles, groups or permissions is exported once, with its assignments. It used to come out a second time as a bare entry under a generated key, which the next import created as a new user; every export-import cycle added one more. The export now drops a bare entry whose Grant user is already exported with assignments, matched by user id and not by key. A created user with no assignment is still listed once, bare, under its own key.
- **Live users only.** An export never names a soft-deleted user, however it is still linked to the project, since an import refuses a deleted id.

### Linking an imported user to an existing identity {#identity-link}

An import with `findBy: key` creates a user with no address for a person whose source address it could not send (invalid, or shared by two people of one environment), and earlier imports keyed every user. When the same person already exists in Grant with an address, an operator's set-email on the keyed user is refused: the address belongs to another account. `linkProjectUserIdentity` (`ProjectUser:LinkIdentity`, organization projects) resolves it without a second identity:

- **The membership row moves, not the person's identity.** The keyed user's membership row of this project is re-pointed to the identity that holds the address, with its `metadata.cdmImport` marker and `cdmSource`, its display name, its roles, groups, permissions and tags of this project, its API keys and its project password. Nothing changes in other projects.
- **The keyed user is retired.** Its global marker for this project is removed, because the key lookup reads the global marker first and would otherwise resolve the key to it and add it back. It is soft-deleted when no other project membership is left. Operator deletions write no [deletion tombstone](#deletion-tombstones).
- **The next import.** With `findBy: key`, the key resolves to the identity through the moved membership marker (`reuse-keyed`): nobody is created and the keyed user does not come back. With `findBy: email` for the same person, the address resolves to the identity, as for any reused identity, and the membership marker is rewritten to the address.
- **A `grantUserId` hint cannot do this:** once the key resolves to the keyed user, naming another user is refused. The hint prevents new duplicates; the link repairs existing ones.
- **No removal event.** See [`project.user_identity_linked`](./events-webhooks-notifications.md) for what a mirror reads.
- **The create page offers the same link.** When another user already holds the address, an operator with `ProjectUser:LinkIdentity` is asked whether to link. On confirm Grant creates the user without the address, then links it to the holder; these are two separate steps, so if the link is refused (the holder is already in the project, or is not a member of the organization) the user stays without an address, to delete or to fix with Set email. On cancel nothing is created.

### Deletion tombstones {#deletion-tombstones}

A person who deletes an identity that an import created or marked stays deleted: the next import of the project does not create it again. (This is not the soft-delete a `replace` import applies to CDM-managed rows; see the contributor README for the two meanings of the word.)

- **When one is written.** When a person deletes **themselves** (the user deletion where the actor is the deleted user, `DELETE /api/me/accounts` or the `deleteMyAccounts` mutation), and the identity carries an import key for a project: the key on the project membership row, else the key on the global user when it names that project. One tombstone per such project, written in the deletion's own transaction, for a soft or a hard delete. A Grant-native user (no import key anywhere) leaves none. An operator deleting someone else, or removing a member from a project, writes none: the next import brings that identity back.
- **What it stores.** The project, the kind (`user`) and an HMAC-SHA256 fingerprint of the key. **No address, no name, no user id, no copy of the record**: for a `findBy: email` identity the key is the address, so it is only ever stored as a digest, and the table cannot be read back to a key. The import fingerprints the keys of its own document and checks those.
- **The rule, in one sentence.** A tombstone blocks the **creation** of an identity for its key in its project; it never blocks a document user that resolves to a live identity. So a person who comes back, an identity matched with [`grantUserId`](#grant-user-id), a live e-mail identity and a user a live marker resolves to are all imported as usual.
- **What a skipped user gets.** Nothing: no user, no membership, no role, group, permission or tag, no project credential from `password`, no API key. The entry is dropped silently, so a document that still lists the person does not fail. A deleted account's e-mail method is not treated as a live identity: an address held only by a deleted account, with no tombstone, is refused naming the position in `users[]` (and never the address).
- **The counter.** The import result reports `usersSkippedTombstoned`, a number only: the document users not created because of a tombstone. Keys are never listed, in the result, the warnings, the logs or error messages.
- **Requires the fingerprint secret.** Tombstones use `CDM_API_KEY_FINGERPRINT_HMAC_SECRET`, the secret that already fingerprints API-key secrets. Without it no tombstone is written on a deletion (Grant logs a warning, without the key) and none can be checked on an import. Changing the secret orphans the existing tombstones: they no longer match any key.
- **Lifetime.** Grant never removes a tombstone and none expires. A person who recreates an identity in Grant is not blocked, because the rule blocks only creation by an import. An operator who must lift one deletes the row from `cdm_import_tombstones` by a database operation until a later release adds a mutation. There is no API to list or read tombstones; the `user.deleted` event already names the deleted user's import keys and the actor.

### Password credentials {#password-credentials}

A user with `key.findBy: email` can carry the password hash your legacy system already holds, so existing credentials survive a migration:

```json
{
  "key": { "value": "ada@example.com", "findBy": "email" },
  "name": "Ada Lovelace",
  "password": { "algorithm": "bcrypt", "hash": "$2a$10$…" }
}
```

- **Format.** `algorithm` must be `bcrypt`. `hash` is a 60-character bcrypt hash with a `$2a$`, `$2b$` or `$2y$` prefix, such as the output of Go's `bcrypt.GenerateFromPassword`, with a cost between 4 and 15. Anything else, and a `password` on a user not identified by `email`, is a validation error; the message names the position and never repeats the hash.
- **Where it goes.** The hash becomes the **importing project's credential** for that person ([ADR 0011](https://github.com/grant-js/grant/blob/main/decisions/0011-password-as-a-scoped-credential.md)), not a field of the global email authentication method. It is checked only by that project's apps and never opens the Grant console or another project. It is not copied into `metadata`, search tokens, audit values or events. Remove any `passwordHash` your ETL previously put into `metadata`: Grant does not scrub what you sent before.
- **Who must be a member.** The credential is written in a step after the user assignment, in the same transaction, and only for a person who is then a member of the importing project: either this document assigns them (`roles`, `groups` or `permissions` on the row) or they already are. **A password-only row for an existing member is fine**, so a passwords-only delta works. A password for anyone who is not a member after the import is a validation error: the whole import is rejected and rolled back, and the message names the position in `users[]` and never the address or the hash.
- **Who owns it.** An imported credential is marked as imported. Your legacy system owns it until the person resets or changes it in Grant: a later import of this project with a different hash replaces it (`passwordsUpdated`), and an identical one changes nothing (`passwordsUnchanged`). Once the password is set, changed or reset in Grant, Grant owns the credential and imports never touch it again; the import skips it and counts `passwordsSkippedExisting`. An absent `password` never removes a stored credential, and `replace` mode keeps the credentials of users it re-creates.
- **Which identities.** Every identity can receive a project credential, including one that is verified or found through GitHub or Google: the credential opens this project's apps only, and the project already decides who is a member and what roles they hold. The person's platform account, their other projects and their GitHub or Google login are untouched. Two environments (projects) can hold different hashes for the same person without conflict, because each project has its own credential.
- **Earlier imports.** Hashes written by earlier versions into the email authentication method are moved by the upgrade into the platform credential store when the address was verified, and dropped when it was not. They are not copied into any project credential: send the passwords again with an import of the project.
- **Counters.** The import result reports `passwordsImported`, `passwordsUpdated`, `passwordsUnchanged` and `passwordsSkippedExisting` (the person owns the project credential).
- **Verification.** The email method stays unverified, as for any imported email identity. Platform login accepts an unverified method only for the configured verification window after it was created.
- **The job payload.** The hash is in the stored payload while the job is pending or running, because the worker reads it from there, and is replaced by `[redacted]` when the job completes, fails or is cancelled. The payload download always shows `[redacted]`, so a downloaded payload must be given its hashes again before it is re-imported. A by-reference upload is deleted when the job ends ([ADR 0009](https://github.com/grant-js/grant/blob/main/decisions/0009-cdm-import-by-reference.md)).

Signing in to a project app with this password is not part of this change (the project `password` provider is a later step of ADR 0011); see [ADR 0010](https://github.com/grant-js/grant/blob/main/decisions/0010-cdm-import-of-bcrypt-password-hashes.md) and [ADR 0011](https://github.com/grant-js/grant/blob/main/decisions/0011-password-as-a-scoped-credential.md).

Export is conservative by default: CDM-managed users are emitted under their importer key (an opaque external key for users created without an address), and no hash is ever exported. Two [opt-in export options](#export-identities) change that.

### Exporting identities and password hashes (opt-in) {#export-identities}

An export of the **Users** section can carry the identities an import on **another instance** needs to rebuild the accounts. Both options are **off by default**, and with both off the export is exactly what it was before.

| Option                  | Adds                                                                                                                                                | Extra permission                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `includeUserEmails`     | Each user who has an **Email** sign-in method is written as `key: { value: <address>, findBy: "email" }` instead of their importer key or Grant id. | None beyond starting the export     |
| `includePasswordHashes` | Needs `includeUserEmails`. Each such user's **project password hash** as `password: { algorithm: "bcrypt", hash }`, the shape an import accepts.    | **`ProjectUser:ExportCredentials`** |

- **Which users.** A user with an Email method whose address is live (the oldest, if there are several). Every other user, such as one imported with `findBy: key` and no address, or one who only signs in through GitHub or Google, is exported exactly as before. A user with an address but no project password gets no `password` field.
- **Emails need no permission of their own.** The address is already shown to anyone who can list users, and the export itself needs `Project:Update` and the MFA step. The file is still personal data.
- **Hashes need the credential-export permission.** `ProjectUser:ExportCredentials` is a machine-only permission, the same one `exportProjectUserCredentials` needs (see [API keys](./api-keys.md)). It is checked **when the export is requested**: a caller without it gets a `403` that names the permission, and no job is created. The option is never dropped silently. A hash export needs the same email and MFA step-up as the credential export.
- **Audit.** The hashes are read through the credential export (one read, no second query). It writes **one summary audit row** (`project_user_credential_audit_logs`, `action = export`) with counts only: `projectId`, `userCount`, `credentialCount`, `kinds`, `source: cdm-export` and the `syncJobId`. A failed audit write fails the export. No address and no hash is written to an audit row, a log line, a job `warnings` entry, `error_message` or `result`.
- **Import side.** `findBy: email` already resolves the existing identity or creates one, writes the project membership marker under the address, and stores `password` as the importing project's credential ([above](#password-credentials)). Exporting the result again with the same options gives the same document: the address is the key either way, so nothing changes from one cycle to the next.
- **Where the file is kept.** An export is **not** written to file storage. The worker stores the document in the job's `snapshot` column (`project_sync_jobs`), and `GET …/sync/jobs/{jobId}/snapshot` serves it from there. The job payload holds only the two option flags, never an address or a hash. No retention job removes a job row (none was found in the API, 2026-11-28): the document stays until the row is deleted with its project (the row cascades from `projects`) or by hand. Because `ProjectSyncJob:Query` alone can read a snapshot, the download of an export that was asked to carry hashes **also requires `ProjectUser:ExportCredentials`**, and is sent with `Cache-Control: no-store`. An export with addresses only follows the ordinary job permission.
- **Rollback snapshots never carry identities.** The snapshot taken before an import is stored on the same row and is read by anyone who may query jobs, so it is always produced with both options off, whatever options an export used.
- **Treat the file like a credential export.** With `includeUserEmails` the file contains personal data. With `includePasswordHashes` it also contains secrets-equivalent hashes: anyone who holds it can attempt to crack them offline. Keep it off shared drives and tickets, delete it once the import is done, and prefer an API key that holds the permission only for the time of the migration.
- **What the file does not carry.** Only the address and the project password: not the platform account's other sign-in methods, MFA factors or sessions.

Schema reference: [`SyncProjectInput`](https://github.com/logusgraphics/grant-platform/blob/main/packages/@grantjs/schema/src/schema/projects/inputs/sync-project-cdm.graphql).

## Dashboard permissions

| Action       | Permission       | Notes                          |
| ------------ | ---------------- | ------------------------------ |
| Start import | `Project:Update` | Enqueues async job             |
| Start export | `Project:Update` | Enqueues async job             |
| View jobs    | `Project:Query`  | List and detail                |
| Cancel job   | `Project:Update` | Best-effort if already running |

Scope must match the project (organization or personal), same as other project screens.

## Web UI

1. Open **Project → Import/Export** (`…/projects/{projectId}/import-export`).
2. **Import** — pick a `.json` file; validated, then enqueued. Original payload stored on the job.
3. **Export** — dialog with **Contents** and **Options** tabs ([below](#export-dialog-web)). Download CDM from the job row when complete.
4. The list **polls** while any job is `PENDING` or `RUNNING`.
5. **Job details** — status on **Details**; import adds **Result**, **Payload**, **Rollback snapshot**; export adds **Exported CDM**.

## Export dialog {#export-dialog-web}

The export dialog **enqueues a job**. It does not change live data—the worker snapshots the database when the job runs.

| Tab          | Purpose                                                     |
| ------------ | ----------------------------------------------------------- |
| **Contents** | Which CDM sections to include                               |
| **Options**  | Re-import defaults embedded in exported `mode` (hints only) |

### Contents {#export-dialog-contents}

| Checkbox                                    | Notes                                                                                                                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users                                       | Optional; nested **User API keys** (identities only, no secrets), **Email addresses** and **Password hashes** ([both opt-in, off by default](#export-identities)) |
| Roles, Groups, Resources, Permissions, Tags | Omit to exclude from JSON                                                                                                                                         |
| Permissions                                 | Requires **Resources** checked                                                                                                                                    |

- Selecting every section = full export (same as omitting `sections` filter).
- Exporting **users** without **roles** is valid when users have direct `permissions` or `groups` assignments.

#### Partial exports are self-contained {#partial-exports}

Every combination the dialog offers (and any `sections` list over REST or GraphQL) exports a document that imports into an **empty project** with no reference left dangling. The sections you pick are the entries the file is _about_; the file also carries the entries those reference, so nothing is refused:

| Entry      | Pulls in                                           |
| ---------- | -------------------------------------------------- |
| Role       | its groups, its permissions (keys), its tags       |
| Group      | its permissions, its tags                          |
| User       | its roles, direct groups, direct permissions, tags |
| Permission | its resource, its tags                             |
| Resource   | its tags                                           |

So a **roles**-only file also lists the permissions, resources, groups and tags its roles use, and a **users**-only file the roles, groups, permissions, resources and tags its users use. A permission's `groups` list is cut down to the groups that are in the file. A permission reference that is a slug (catalog ref) names no entry and is left as it is. The **groups** section still exports the roles as well, as before, since a group is exported through the roles that link it. Users are only read when **Users** is selected.

### Re-import options {#export-reimport-defaults}

Values are stored in the job payload and copied into the artifact’s **`mode`** block. They describe how a **future import** of this file should behave—they do **not** run merge/replace during export.

The jobs table **Strategy** column shows the chosen mode for quick scanning.

#### Job name {#export-job-name}

Optional label for the jobs table and **idempotency** (`StartProjectExportInput.jobName`). Empty → defaults to project display name.

| Rule                     | Behavior                             |
| ------------------------ | ------------------------------------ |
| Same name, job in flight | Returns existing pending/running job |
| After completion         | May enqueue again with the same name |
| Failed / cancelled       | Retry with the same name allowed     |

#### Version {#export-cdm-version}

Schema version written into the export (`version`, currently **`1`**). Must match importer support.

#### Strategy {#export-reimport-mode}

| Value     | On import                                                                                                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `merge`   | Apply alongside existing rows: a key that names a row of the project [updates it in place](#merge-semantics), a new key creates one; never removes a link (default)                                       |
| `replace` | Remove CDM-managed rows, then apply; requires [confirm destructive](#export-confirm-destructive). Project-user API keys [keep or rotate by fingerprint](#replace-api-key-identity) instead of delete-all. |

#### On conflict {#export-on-conflict}

Maps to `mode.onConflict` when set: `fail`, `skip`, or `update`. It decides what a **merge** does with a key that names a row of the project: [update it, leave it, or refuse the import](#on-conflict). **Importer default** omits the field, which means `update`. A replace ignores it.

#### Confirm destructive {#export-confirm-destructive}

Required when strategy is **`replace`** (`mode.confirmDestructive: true` in JSON). Acknowledges that a future replace import may delete CDM-managed data. **Does not delete anything during export.**

#### Replace API-key identity {#replace-api-key-identity}

On **replace**, CDM-managed project-user API keys are matched by importer `externalKey` plus a **server-side HMAC-SHA256 fingerprint** of the BYOK secret, stored under `metadata.cdmImport.secretFingerprint` (never under `cdmSource`).

| Existing vs document                       | Outcome                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| Fingerprint equal                          | **Keep** — no bcrypt, no delete, no insert                               |
| Fingerprint different or missing           | **Rotate** — bcrypt-10 the new secret, keep `api_keys.id` and `clientId` |
| Document key with no existing row          | **Create**                                                               |
| Existing CDM key missing from the document | **Delete**                                                               |
| Key without `externalKey`                  | Tear down and recreate (no keep/rotate)                                  |
| Document key without `clientSecret`        | See [keys without a secret](#api-keys-without-secret)                    |

The HMAC key is `CDM_API_KEY_FINGERPRINT_HMAC_SECRET`, resolved like other credentials (not a Lambda environment literal). Rotating or leaving it empty makes every fingerprint miss, so the next replace re-hashes. Importers cannot supply a fingerprint or a pre-computed hash. Export, snapshots, job payloads, warnings, audit values, and logs omit the fingerprint. On merge, a key with a secret whose `externalKey` names a CDM key of the project is [kept or rotated](#merge-api-keys) by the same rule, not created again. Replace fails closed if the same `externalKey` already exists on more than one CDM key (for example after repeated merges) instead of rebinding a secret to the first row. `SyncProjectResult` reports `projectUserApiKeysCreated` / `Unchanged` / `Rotated` / `Deleted` / `SkippedNoSecret`.

#### Keys without a secret {#api-keys-without-secret}

An export never carries secrets: each `users[].apiKeys[]` entry has `clientSecret: null`. Such a document imports as it is, on merge and on replace. A key without a secret creates nothing:

| The importing project                                  | Outcome                                                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Holds a key with the same `key` (or, else, `clientId`) | **Left as it is**, counted in `projectUserApiKeysUnchanged`; replace does not delete it       |
| Holds no such key                                      | **Skipped**, counted in `projectUserApiKeysSkippedNoSecret`; the rest of the document imports |

Re-importing an export into the project it came from therefore keeps every key. Importing it into another project skips the keys; supply a `clientSecret` for each key that should be created there.

## Sync jobs

Each operation is a row in **`project_sync_jobs`** (`operation` = `import` | `export`), run by the [job adapter](/advanced-topics/job-scheduling).

| State       | Meaning                      |
| ----------- | ---------------------------- |
| `pending`   | Queued                       |
| `running`   | Worker active                |
| `completed` | Success                      |
| `failed`    | Error on job row             |
| `cancelled` | Operator or system cancelled |

**Idempotency** — optional `jobName` (export) or CDM `id` (import):

|                     | Import                                                | Export                               |
| ------------------- | ----------------------------------------------------- | ------------------------------------ |
| Key                 | `SyncProjectInput.id` (often omitted)                 | `jobName` (defaults to project name) |
| In-flight duplicate | Returns same job per `(project, operation, job_name)` | Same                                 |
| After complete      | New upload = new row if no `id`                       | Same name allowed again              |

- **Poll** — GraphQL `projectSyncJobs` / `projectSyncJob`, or REST equivalents.
- **Payload** — `GET …/sync/jobs/{jobId}/payload` (submitted import JSON or export options).

## Rollback snapshot

Before an **import**, the worker exports the full project CDM **inside the same transaction**, then applies the import. If the import fails, the snapshot rolls back with the transaction.

| Surface            | Content                                               |
| ------------------ | ----------------------------------------------------- |
| GraphQL job fields | `hasSnapshot`, `snapshotTakenAt`, `snapshotSizeBytes` |
| `GET …/snapshot`   | Full JSON bytes (not inlined in GraphQL)              |

A rollback snapshot never holds [exported identities](#export-identities): it is taken with `includeUserEmails` and `includePasswordHashes` off, whatever an export asked for.

::: tip
There is no one-click “rollback” in the UI yet. Download the snapshot and start a new import to replay. A replay as **merge** now updates the rows in place (no second copy of each); a replay as **replace** [adopts](#adoption) the rows made outside CDM instead of copying them. Future secret-bearing CDM fields (e.g. BYOK) would need secrets re-supplied on replay.
:::

## REST API

Routes under **`/api/projects/{id}/…`** with `scopeId` and `tenant` (see [REST API](/api-reference/rest-api)).

| Method   | Path                           | Role                                                            |
| -------- | ------------------------------ | --------------------------------------------------------------- |
| `GET`    | `…/sync/jobs`                  | List jobs                                                       |
| `POST`   | `…/sync/jobs`                  | Enqueue import (body = CDM JSON)                                |
| `POST`   | `…/sync/jobs/export`           | Enqueue export                                                  |
| `GET`    | `…/sync/jobs/{jobId}`          | Job status                                                      |
| `GET`    | `…/sync/jobs/{jobId}/payload`  | Request JSON (import CDM or export options)                     |
| `GET`    | `…/sync/jobs/{jobId}/snapshot` | Import: pre-sync snapshot; export: generated CDM when completed |
| `DELETE` | `…/sync/jobs/{jobId}`          | Cancel                                                          |

## GraphQL

| Operation            | Purpose                                           |
| -------------------- | ------------------------------------------------- |
| `startProjectSync`   | Enqueue import                                    |
| `startProjectExport` | Enqueue export (`sections`, `mode`, `jobName`, …) |
| `cancelProjectSync`  | Cancel job                                        |
| `projectSyncJobs`    | Paginated list                                    |
| `projectSyncJob`     | Single job                                        |

Operation documents live in `packages/@grantjs/schema` for codegen.

## Searchable metadata

List-view text search uses denormalized **`search_document`** columns (not raw JSONB scans). Importers can supply explicit search tokens via the top-level CDM field **`searchable`** on `users[]`, `roles[]`, and `groups[]`.

| Entity        | Storage                         | List search                          |
| ------------- | ------------------------------- | ------------------------------------ |
| Project users | `project_users.search_document` | Project-scoped user lists            |
| Roles         | `roles.search_document`         | Role lists (`searchDocument` field)  |
| Groups        | `groups.search_document`        | Group lists (`searchDocument` field) |

On import, `searchable` is merged into **`metadata.cdmSource.searchable`** for export round-trip. Grant also extracts allowlisted metadata paths (e.g. `cdmSource.legacy.email`) when `searchable` is absent.

**Never indexed:** `passwordHash`, `clientSecret`, `secretFingerprint`, `accessKeySecretReferenceId`, raw `permissionJson`, and similar secret fields.

**Backfill:** Re-run a CDM replace import after deploying Grant + ETL with `searchable` support; pivot and entity rows are recomputed on apply.

## Row metadata

CDM-managed rows carry:

| Field                | Role                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| `metadata.cdmImport` | `projectId`, `kind`, `externalKey`, and for API keys `secretFingerprint` (HMAC only; never exported) |
| `metadata.cdmSource` | Importer-owned JSON (the `metadata` the document gave the row). Never the Grant id traces below      |

### Grant id traces {#metadata-traces}

An export writes the row's Grant id into its `metadata` (`grantRoleId`, `grantGroupId`, `grantTagId`, `grantResourceId`, `grantPermissionId`) and, for older exports, `grantUserId`. They say where a row came from on the instance that exported it and mean nothing on another one. An import **never stores them**: they are dropped from the `metadata` of every role, group, tag, user, API key and custom resource or permission it writes. The one place that still reads `grantResourceId` / `grantPermissionId` is the [catalog snapshot binding](#catalog-snapshot-binding), from the document, without storing it.

Because the traces are not stored, a merge of a project's own export finds every row it made already saying what the document says: it rewrites none of them. (Rows an older import stored traces on are rewritten once, by the first merge that names them.) A row the document names with nothing but its trace has no importer metadata, exactly as the row it was exported from.
A permission's `groups`, `tags` and `primaryTag` are **not** copied into its metadata on import: the pivots (`group_permissions`, `permission_tags`) are their only source, and an export reads them from there. An export also drops those three fields from a permission's `metadata`, so rows written by earlier imports, whose copies had gone stale, come out clean and no longer name tags or groups the document does not define.

For a `findBy: email` or `findBy: key` user the import also writes this project's `metadata.cdmImport` (`kind: 'user'`, the user's external key) on the **project membership row**, whether it created the identity or reused an existing one. The project-scoped `users` read merges the global user's metadata with the membership row's (the row wins), so a project that imported a user always sees its own marker, even when the identity pre-existed and its global metadata carries none or another project's. The global metadata of a reused identity is never changed. The `findBy: key` and `findBy: email` lookups of an earlier import's user (`findUserIdByCdmImport`) read both places: the global user's marker first, then the live membership row's of this project, for a live user only. A marker on another project's row never matches.

**`user.deleted` and `project.user_removed` webhook events** name the user's import key for the receiving project in `data.before.externalKeys`. The key is the membership row's marker `externalKey`, or, when that is an e-mail address (an identity keyed by `findBy: email` always is), the importer-declared `metadata.legacy.id` of the user (stored under `cdmSource.legacy.id`): an importer that wants a deleted or removed user to be nameable from the event declares its own id there. Nothing else under `cdmSource` is read, and a value that looks like an e-mail address is never emitted. See [External keys of a removed user](./events-webhooks-notifications.md#external-keys-of-a-removed-user).

Contributor details: [CDM README](https://github.com/logusgraphics/grant-platform/blob/main/apps/api/src/lib/cdm/README.md) in the API tree.

## Portability between instances {#portability}

A document from one Grant instance imports into another when:

- its **catalog snapshot rows** find a catalog row there ([by slug](#catalog-snapshot-binding)): the other instance needs the same catalog resources and permissions. It never creates them, so seed or create them first;
- its **permission references** by slug name catalog permissions that exist there;
- its **users** are keyed (`findBy: key`) or named by ids that [do not exist there](#unknown-user-id), which import as keyed users, or, when the export was made with [`includeUserEmails`](#export-identities), named by address (`findBy: email`), which creates the identity there (and, with `includePasswordHashes`, its project password);
- the file is [self-contained](#partial-exports), which every export is.

What does not travel by default: the Grant ids in `metadata` (traces, ignored), email addresses of users that were not keyed by one, project passwords ([opt-in](#export-identities)) and API-key secrets (see their sections), and any custom resource or permission another project's import made on the source (it is listed with its own key and created, not bound).

## Future: portable catalog {#future-portable-catalog}

Copying global catalog permissions per project (so edits never cross projects) would need coordinated changes to resolution, export, and slug rules. **Not shipped**—plan against global catalog semantics until such a mode exists.

## Extending CDM (contributors)

New entity types register via **`ICdmEntityHandler`** (shared by sync and export). Handler order, `cdmVersion` bumps, and tests are documented in:

- [`apps/api/src/lib/cdm/README.md`](https://github.com/logusgraphics/grant-platform/blob/main/apps/api/src/lib/cdm/README.md)

---

**Related**

- [Events, Webhooks & Notifications](/core-concepts/events-webhooks-notifications) — CDM import event suppression and `project_sync.*` summaries
- [RBAC System](/architecture/rbac) — roles, groups, permissions
- [Job scheduling](/advanced-topics/job-scheduling) — background workers
- [REST API](/api-reference/rest-api) — OpenAPI and conventions
- [Transport layers](/api-reference/transport-layers) — GraphQL vs REST
