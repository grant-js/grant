---
'grant-api': minor
'grant-web': minor
'@grantjs/schema': minor
---

A CDM export now imports on another Grant instance, whole or in part.

- **Catalog rows bind by slug.** A catalog resource or permission an export lists binds by its Grant id when that id is a catalog row of the importing instance, and otherwise by the catalog row with the same slug (a permission: the same resource slug, action and condition). Before, the id of another instance failed the import with "Resource not found". A row neither finds is refused, naming its position; an import never creates catalog rows from a document. `SyncProjectResult.catalogRowsBoundBySlug` counts the slug bindings; the import job's result card shows it.
- **Permission references keep their condition.** A `resourceSlug:action` reference in a role or user now carries the permission's condition as `?condition={JSON object}`, so two permissions that differ only by condition stay apart. Documents without it parse as before. References resolve only to catalog permissions and the importing project's own, never another project's custom permission.
- **A permission is exported with its resource.** A permission linked to the project whose resource is not linked is exported, with that resource, instead of being left out while roles still referenced it.
- **Partial exports are self-contained.** Every combination of sections the export dialog offers also carries the entries the selected sections reference, so a roles-only or users-only file imports into an empty project.
- **Grant id traces are not stored.** An import no longer writes `grantRoleId`, `grantGroupId`, `grantTagId`, `grantResourceId`, `grantPermissionId` or `grantUserId` from a document into the rows' metadata, so a first merge of a project's own export rewrites no row. Rows written by earlier imports are rewritten once.
