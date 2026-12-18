---
'grant-web': patch
---

The create-user page offers the identity link when the address is already held by another user. An operator with `ProjectUser:LinkIdentity` in an organization project is asked to link: the page cannot know beforehand who holds the address, so the confirm step says the link is refused unless that user is an organization member not yet in the project. On confirm the user is created without the address and then linked, so a refused or failed link leaves the user in the project without an address and tells the operator to use Set email; on cancel nothing is created. Without the permission, or in an account project, the page explains the conflict instead of showing the raw API text. The confirm step is shared with the set-email dialog.
