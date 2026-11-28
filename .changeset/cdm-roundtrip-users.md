---
'grant-api': minor
---

A CDM export now lists each user once, and an export-import cycle no longer adds users.

A user that an import created and that has roles, groups or permissions used to be exported twice: with its assignments, and again as a bare entry under a generated key. Importing that export created the bare entry as a new user with no membership, and the next export named it under yet another key, so every cycle added users. The export now writes each user once, under the key the import gave it, and drops a bare entry whose user is already exported with assignments (matched by user id). A created user with no assignment still appears once, bare.

A user matched by email address or by `grantUserId` is now exported under its import key (read from the project membership first, then the global user) instead of by Grant user id. An export never names a deleted user.

A permission's `groups`, `tags` and `primaryTag` are no longer copied into its metadata on import, and an export drops them from permission metadata: they come from the tag and group links only. Exports of rows written by earlier imports no longer name tags that the document does not define.

The export reference now says that `resources` and `permissions` also list the catalog rows linked to the project.
