---
'grant-api': minor
'grant-web': minor
'@grantjs/schema': minor
---

A CDM merge matches roles, groups, tags, custom resources, custom permissions and project-user API keys by key instead of creating them again, and a replace no longer copies the roles, groups and tags made outside CDM.

A key that names a row of the importing project is now that row. A merge updates it in place (name, description, colour, actions, condition, metadata, `searchable`, tag pivots including the primary tag) and adds the links the document lists and the row lacks; it never removes a link, so the document no longer listing a link leaves it. Replace is what makes a project match the document. Importing an export into the project it came from creates nothing, and a second merge of the same document changes nothing. A user that already had a tag no longer fails a merge.

`mode.onConflict` now means something on a merge: `update` (the default, also when omitted) rewrites the matched row, `skip` leaves it, `fail` refuses the import at the first key that names a row of the project. A replace ignores it.

A role, group or tag made in the UI or through the API has no import marker, and an export names it by a generated key. A row of the importing project with no marker whose generated key is a key of the document is now adopted (matched, updated and marked), in merge and in replace, instead of being created a second time; a replace of a project's own export ends with one row per key. Only rows of the importing project are adopted. Teardown is unchanged: a replace removes only marked rows and leaves an unmarked row the document does not name.

Projects merged before this change can hold several rows with one key. A merge matches the oldest and adds a warning that names the kind and the counts, never a key, a name or an id. Nothing is deleted.

A merge also keeps a project-user API key whose `externalKey` and secret match, or rotates it when the secret differs, instead of creating another one. Its name, description and expiry are not rewritten.

`SyncProjectResult` adds `rolesUpdated`, `groupsUpdated`, `tagsUpdated`, `resourcesUpdated`, `permissionsUpdated` and `projectUserApiKeysUpdated` (GraphQL, REST, OpenAPI, the sync job result and its card in the web app, in English and German).
