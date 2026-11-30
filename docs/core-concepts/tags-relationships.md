---
title: Tags & Relationships
description: Generic labeling system for cross-cutting categorization
---

# Tags & Relationships

Tags are a generic labeling system that lets you categorize and filter entities across your projects. Each tag has a `name` and a `color`, and can be attached to any taggable entity.

## Taggable Entities

Tags can be applied to the following entities via dedicated pivot tables:

| Entity           | Pivot service             | Example use                                      |
| ---------------- | ------------------------- | ------------------------------------------------ |
| **Resource**     | `IResourceTagService`     | Group related resources (e.g. "billing", "auth") |
| **User**         | `IUserTagService`         | Label users by team or department                |
| **Role**         | `IRoleTagService`         | Categorize custom roles                          |
| **Group**        | `IGroupTagService`        | Organize permission groups                       |
| **Permission**   | `IPermissionTagService`   | Tag permissions by domain                        |
| **Organization** | `IOrganizationTagService` | Classify organizations                           |
| **Project**      | `IProjectTagService`      | Label projects by environment or purpose         |
| **Project App**  | `IProjectAppTagService`   | Label apps by purpose or environment             |
| **Account**      | `IAccountTagService`      | Tag accounts                                     |

Each pivot relationship supports an optional `isPrimary` flag to designate a primary tag per entity.

## Scope Behavior

Tags follow the same tenant scoping rules as all other entities:

- A tag created in an **Account** scope is only visible within that account
- A tag created in an **Organization** scope is only visible within that organization
- A tag created in a **Project** scope (either `AccountProject` or `OrganizationProject`) is only visible within that project

When a tag is deleted, it is automatically removed from all entity pivot tables within the scope in a single transaction.

## Intersection Filtering

All entity queries that support tags use **intersection filtering** — when you provide multiple `tagIds`, only entities that have **all** specified tags are returned.

```
GET /resources?tagIds=tag-1,tag-2,tag-3
```

This is equivalent to an AND filter: return resources tagged with `tag-1` AND `tag-2` AND `tag-3`. The intersection is computed at the pivot table level before the main entity query runs, keeping the operation efficient.

## CRUD Operations

Tags support standard CRUD via GraphQL mutations:

| Operation | Mutation     | Permission   |
| --------- | ------------ | ------------ |
| Create    | `createTag`  | `Tag:Create` |
| Update    | `updateTag`  | `Tag:Update` |
| Delete    | `deleteTag`  | `Tag:Delete` |
| List      | `tags` query | `Tag:Query`  |

Attaching and detaching tags from entities is handled through entity-specific mutations (e.g. adding a tag to a resource is part of the resource mutation flow, not the tag mutation flow).

## Relationship counts

Users, roles, groups and permissions report how many of each related entity they have in the requested scope:

| Field                   | Counts                                                               |
| ----------------------- | -------------------------------------------------------------------- |
| `Permission.groupCount` | Groups of the scope that hold the permission                         |
| `Permission.userCount`  | Users holding the permission directly, not through a group or a role |
| `Group.userCount`       | Users assigned to the group directly, not through a role             |
| `Group.roleCount`       | Roles of the scope that include the group                            |
| `Role.userCount`        | Users the role is assigned to directly                               |
| `User.groupCount`       | The user's direct groups in the scope, not those a role brings       |
| `User.permissionCount`  | The user's direct permissions in the scope                           |

**Rules**

- **Direct assignments only.** A user who gets a permission through a group or a role is not counted.
- **In a project,** the counts read the project's own assignments (`project_user_groups`, `project_user_permissions`) whose global assignment is live, as authorization does.
  Roles have no project assignment table: a role's users in a project are its `user_roles` rows of the project's users.
- **In an organization,** they read the organization's users.
- **Lists:** the user, role, group and permission lists count a whole page in one grouped query per count.
- **REST:** the counts are requested with `?fields=`: `userCount` and `roleCount` on groups, `groupCount` and `userCount` on permissions, `userCount` on roles, and `groupCount` on users.

**The related entities**

The lists behind the counts are `Permission.groups`, `Permission.users`, `Group.users`, `Group.roles`, `Role.users`, `User.groups` and `User.permissions`, each taking `page` and `limit` and sorted by name.

- **Search and sort:** `Permission.groups`, `Permission.users`, `Group.users`, `Group.roles` and `Role.users`, the lists the detail pages' cards page through, also take the matching list's `search` and `sort` (`UserSortInput`, `GroupSortInput`, `RoleSortInput`), with the same meaning as on the `users`, `groups` and `roles` queries: a user search matches the project's display name and email. Their counts take `search` too, so a searched list knows its total: `Group.users(search: "ada")` pages through `Group.userCount(search: "ada")` users.
- **Authorization:** each is checked like the list it comes from: `users` needs `User:Query`, `groups` needs `Group:Query`, `roles` needs `Role:Query` and `permissions` needs `Permission:Query`. Without that permission the field is an authorization error, while the count still resolves. A count with `search` tells who matches, so it is checked like its list; without `search` it resolves as before.
- **In the web app:** the counts are chips that list the first ten on hover, focus or tap. A viewer who may not list users sees the count and _Not available_.

![The permission list's Groups and Users chips, with a permission's users open](./relationship-counts-permissions.jpg)

![The group list's Users chip, with a group's members open](./relationship-counts-groups.jpg)

![The role list's Users chip, with a role's users open](./relationship-counts-roles.jpg)

![The user list's Groups and Permissions chips, with a user's groups open](./relationship-counts-users.jpg)

![The group list's Roles chip, with the roles that include a group open](./relationship-counts-group-roles.jpg)

### On detail pages

The permission page lists the permission's **Groups** and **Users**, the group page lists its **Members** and the **Roles** that include it, and the role page lists its **Users**. Each card shows ten per page, and each row links to its own page. The cards are read-only: groups get permissions on the group's page, groups join a role on the role's page, and users get roles, groups and permissions on the user's page.

**Toolbar.** Every relationship card on the user, role, group and permission pages has the list pages' toolbar: **refresh**, **search**, **sort** and the **column menu**. Search and sort run in the API with the matching list's own rules (a user search matches the display name and email), so they cover every page, not only the ten shown, and the page count follows the search. The column choices are remembered per card, as on any table. The cards that assign (a user's groups, roles and permissions, a group's or role's permissions and groups, the tags cards) keep their **All / Selected** switch.

**Columns.**

| Card           | Shown                                      | Hidden, in the column menu          |
| -------------- | ------------------------------------------ | ----------------------------------- |
| Users, Members | Name, Email (_—_ without an Email sign-in) |                                     |
| Groups, Roles  | Name                                       | Description                         |
| Permissions    | Name, Resource, Action, Condition          | Tags; Source on user and role pages |

![The Groups card on a permission's page](./relationship-cards-permission-groups.jpg)

![The Users card on a permission's page](./relationship-cards-permission-users.jpg)

![The Members card on a group's page, first of fifteen pages](./relationship-cards-group-members.jpg)

![The Users card on a role's page](./relationship-cards-role-users.jpg)

![The Roles card on a group's page](./relationship-cards-group-roles.jpg)

### Linking to a relationship card

A count chip's preview lists the first ten; with more, **View all** opens the entity's page at the card for that relation, not at the top. Every relationship card on the user, role, group and permission pages has an anchor named after its relation, so a link or a pasted URL can point at it:

| Anchor         | Card                                            |
| -------------- | ----------------------------------------------- |
| `#users`       | the Users card (on a group's page, **Members**) |
| `#roles`       | the Roles card                                  |
| `#groups`      | the Groups card                                 |
| `#permissions` | the Permissions card                            |
| `#tags`        | the Tags card                                   |
| `#api-keys`    | the API keys card on a user's page              |

The page scrolls the card to just below the sticky header once it has rendered, and opens it if it was collapsed. Back, forward and a change of the hash do the same.

![A group's Members card, reached from the Users chip's View all](./relationship-anchor-group-members.jpg)

### Users in relationship lists

Names are not unique, so wherever a relationship lists users, the email comes with the name. In a Users chip's preview each user shows as their name with their email muted beside it; a Users or Members card has **Name** and **Email** as two columns, so either can be read down the page. The email is the address of the user's Email sign-in method; a user without one shows the name alone in a preview and _—_ in the card's Email column. Emails come with the same field as the names, so a viewer who may not list users sees neither.

![A permission's users, two of them named alike, told apart by their email](./user-label-chip.jpg)

![The Users card on a permission's page, with each user's email](./user-label-card.jpg)

### Permissions in relationship lists

Where a relationship lists permissions without columns (the Permissions chips of the group and user lists, an API key's permissions), each permission shows what it allows rather than its name:

- **On a resource:** the resource's name and, muted beside it, the action, e.g. `Policy · policyget`. A permission's own name says nothing more here, and an imported permission is often named after the group or user that holds it, so a group's list would otherwise repeat the group's name on every row.
- **Without a resource:** the permission's name, with the action muted beside it.
- **With a condition:** a small filter mark after the label, so a permission with a condition stands apart from one on the same resource and action without. Two that differ only in their condition still read alike; the condition itself is on the permission's page.

A chip's preview orders permissions by resource, then action, then name; those without a resource come last. A group's preview has all of its permissions to order. A user's preview orders the first page, which the API returns by name.

The Permissions cards of group, user and role pages have columns instead, the same as the permission pickers of the **New group**, **New role** and **New user** forms: **Name**, **Resource**, **Action** and **Condition** (_Yes_ or _No_). With the resource and action in their own columns, a label in the name cell would only repeat them, so the cell shows the permission's name, and the card sorts by name or action like the permission list.

![A group's permissions, named after the group, listed by resource and action](./permission-label-group-chip.jpg)

![The Permissions card on a group's page](./permission-label-group-card.jpg)

### Metadata on detail pages

User, role, group and permission pages each have a **Metadata** card. It starts collapsed. Its JSON editor grows with the metadata up to a fixed cap and then scrolls inside itself, so a long document does not push the rest of the page down. Viewers who may update the entity can edit and save it there; others see it read-only.

![A group's Metadata card, open, with the editor scrolling inside its cap](./metadata-card-editor.jpg)

## Tag color palette

Tag colors are defined in `@grantjs/constants` and must be **perceptually distinct**. We use the **CIEDE2000 (ΔE00)** metric in LAB space, comparing each color at **Tailwind shade 500**. Every pair of palette colors must have ΔE00 ≥ `MIN_PALETTE_DELTA_E` (see `packages/@grantjs/constants/src/colors.ts`). This avoids ambiguous choices (e.g. multiple near-identical grays). The palette check is enforced in CI via `pnpm --filter @grantjs/constants run check:palette`. When adding or changing tag colors, ensure the script passes.

## CDM lifecycle for tags

Project permission CDM (canonical data model) sync supports tags as a first-class section. When a CDM artifact is imported into a project (`POST /api/projects/:id/sync/jobs`) or exported via an async export job (`POST /api/projects/:id/sync/jobs/export` with `sections` including `tags`), the platform round-trips:

- the `tags` section — project-visible tag definitions plus `project_tags` membership rows,
- `tagKeys` / `groupTagKeys` on each `roleTemplates[i]` — `role_tags` and `group_tags` associations for the role's auto-created CDM group,
- `tagKeys` on each `userAssignments[i]` — global `user_tags` rows for the assigned user.

### CDM identity envelope

Tag rows created by CDM sync carry a reserved `metadata.cdmImport` envelope. The exporter emits derived, opaque external keys (e.g. `cdm-tag-3f2a9b1c0d1e2f30`) and threads the original Grant id through `metadata.cdmSource` for traceability:

```json
{
  "cdmImport": {
    "projectId": "<importing project>",
    "kind": "tag",
    "externalKey": "cdm-tag-3f2a9b1c0d1e2f30"
  },
  "cdmSource": {
    "grantTagId": "<original Grant tag UUID>",
    "...": "importer-supplied JSON"
  }
}
```

`externalKey` is opaque: Grant only requires uniqueness within the document. Importer-supplied keys are accepted as-is, while Grant's exporter generates them via `buildExternalKey('tag', tagId, name, color)` so the same row maps to the same key on re-export. Only rows with the `cdmImport` envelope are torn down on re-import. User-created tags (via `createTag` or the UI) never carry `cdmImport` and are never touched by CDM sync, including its replace-import sweep. See [CDM import & export → identity contract](/core-concepts/cdm-import-export#identity-contract-opaque-external-keys) for the full contract shared by all CDM-portable entities.

### Project membership creation

The CDM `tags` section creates membership in the importing project via `project_tags`. A tag entry that you import into project `A` is not automatically visible in project `B`; the CDM artifact is the unit of project membership. Re-importing the same artifact into a second project would create a second CDM-marked tag row (parallel to how role templates work today).

### Cross-project effect of `user_tags`

`user_tags` rows are global — Grant attaches them to the user, not the project. Re-importing an artifact whose `userAssignments[i].tagKeys` references a tag created in this project will:

- create the global `user_tags` row, and
- make that tag visible on the user across **every** project the user belongs to.

This is the same behaviour as direct user mutations through the API; CDM sync does not gate it. The export dialog and OpenAPI description both warn about this trade-off, but the contract is explicit: opt in by including the `tags` and `userAssignments` sections together.

### Teardown semantics

`TagHandler.teardown` runs at order 5, before `RoleTemplateHandler` (10) and `UserAssignmentHandler` (20), and:

1. lists every tag whose `metadata.cdmImport.projectId` matches the importing project;
2. soft-deletes those tag rows **and** their pivot rows in `project_tags`, `role_tags`, `group_tags`, `user_tags`, `project_app_tags` (apps in this project only), `permission_tags`, and `resource_tags` in a single batch (soft-delete cascades do not fire on the FK side, so the pivots must be removed explicitly).

Plain user-created tags are never affected, even if they share a name or color with a CDM-imported tag.

---

**Related:**

- [Resources](/core-concepts/resources) — Taggable resource entities
- [Data Model](/architecture/data-model) — Entity relationships and pivot tables
- [RBAC System](/architecture/rbac) — Permission evaluation for tag operations
- [CDM import/export](/core-concepts/cdm-import-export) — Full CDM import/export contract
