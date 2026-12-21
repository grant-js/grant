---
'grant-web': patch
---

The project user detail page has a Sign-in card with the user's sign-in methods (moved out of the General card) and the Set email and Set password actions, shown when the operator holds `ProjectUser:SetEmail` or `ProjectUser:SetPassword`. After a set the page refreshes; when Set email ends in a link to an existing user, it opens that user's detail page.

Set email no longer offers the identity link when a member of the project already uses the address; it says so instead.
