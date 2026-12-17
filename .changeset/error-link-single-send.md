---
'grant-web': patch
---

A failed GraphQL operation is sent once. The Apollo error link re-sent every operation it did not handle itself, so a refused mutation (a `CONFLICT` on create user, a validation error) reached the API twice and counted twice against rate limits. The link now re-sends an operation only after a successful session refresh or a verified MFA step-up; every other error reaches the caller once.
