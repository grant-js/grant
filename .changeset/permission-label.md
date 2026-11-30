---
'grant-web': minor
'@grantjs/schema': minor
---

Relationship lists name a permission by what it allows: the resource and the action (`Policy · policyget`) instead of the permission's name, which for an imported permission is often its owner's name, so a group's list no longer repeats the group's name on every row. A permission without a resource shows its name with the action; a permission with a condition gets a small filter mark. One `PermissionLabel` is used by the Permissions chips of the group and user lists, an API key's permissions chip and the Permissions cards of group, user and role pages; the cards' Action column, hidden by default, is folded into the label. Chip previews are ordered by resource, then action, then name. `GetGroupRelationsPreview` and `GetUserRelationsPreview` select each permission's `action`, `resource { id name }` and `condition`, and `GetApiKeys` its `condition`. German strings for the group Permissions card are added.
