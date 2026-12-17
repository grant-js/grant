---
'grant-web': patch
---

The create-user page offers the identity link when the address is already held by another user of the organization. An operator with `ProjectUser:LinkIdentity` in an organization project is asked to link: on confirm the user is created without the address and linked to the existing user, on cancel nothing is created, and a failed link after the create tells the operator to use Set email on the user. Without the permission, or in an account project, the page explains the conflict instead of showing the raw API text. The confirm step is shared with the set-email dialog.
