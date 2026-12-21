---
'grant-api': minor
'@grantjs/schema': minor
---

Creating a project user (GraphQL `createUser`, REST `POST /api/users`) accepts an optional `password`. It is project-scope only, must meet the password policy and requires `ProjectUser:SetPassword` in addition to `User:Create`. The credential is written in the same transaction as the create, through the same call the set-password operation uses (source `admin-set`), so a failed write creates no user. The value is never returned, logged or placed in an event, an audit row or an error. The permission check that guards the `email` field is now one helper shared by both fields.

An operator-set address (create with an `email`, set email) that is already used by a member of the same project is now refused up front with a 409 `ConflictError` whose `reason` is `EMAIL_HELD_BY_PROJECT_MEMBER` (GraphQL `extensions.reason`, REST body `extensions.reason`), before anything is written. Before, a create ended in the link step, whose second call was refused for the same cause and left a user without the address behind. An address held by someone outside the project keeps the generic conflict.
