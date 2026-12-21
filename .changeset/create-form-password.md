---
'grant-web': patch
---

Add optional password and confirm fields to the project user create form, shown when the operator may set passwords. An email conflict resolved by linking drops the typed password and says so.

When a member of the project already uses the typed email address, the form no longer offers the link step (it could only fail and leave a user behind): it says so on the email field and in a toast, and creates nothing.
