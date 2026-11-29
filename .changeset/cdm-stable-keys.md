---
'grant-api': minor
---

A CDM export keeps the keys of tags, resources and permissions, and exports every group of a role. An import keeps a role's group under the key the document gave it.

Tags, resources and permissions an import created are now exported under the key the document gave them, as roles and groups already were, so the keys stay the same across exports. Any other row gets a generated key built from its kind and Grant id alone: renaming a tag, recolouring it or changing a permission's action no longer changes it. Every reference (role, group and user permissions, tags in every section, a permission's resource) uses the same key. A generated key for a role or group no longer depends on its name either, so a key an earlier export generated for a role, a group or a permission may differ in the next one.

A role linked to several groups used to export only the first one, in no fixed order. It now exports every live group of the project, sorted by group key, and each exported group carries its own metadata beside `grantGroupId`.

An import now creates a group named by `roles[].groups` from its `groups[]` entry under the document's group key (it used to take the role's key), keeps the group's own metadata, and creates a group several roles name once and links it to each. A role keeps only the permissions no group of its own supplies as direct permissions; a group keeps the permissions its entry lists.

A document whose `roles[].groups` names a key with no `groups[]` entry is now refused, naming the role and group position, as `users[].groups` is. It used to be ignored silently.
