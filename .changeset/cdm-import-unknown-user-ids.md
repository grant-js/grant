---
'grant-api': minor
'grant-web': minor
'@grantjs/schema': minor
---

A CDM document exported from one Grant instance can now be imported into another, even when it names users by id.

An export lists a user that has no import marker for the project by Grant user id, and on another instance that id belongs to nobody. The import used to fail with "User not found". It now creates that user as a keyed user under the same value: once, and the same user again on every later import of the same document, with its roles and groups linked. The user has no email address and shows as "User". An id that belongs to a deleted user still refuses the whole import, naming only the position in the document; an id of a live user behaves as before.

`SyncProjectResult.usersKeyedFromUnknownId` counts these users, and one warning reports the count. The import job's result card shows it.

An export also carries each assigned user's name for the project, which used to be their key or id, so an imported user shows the person's name.
