---
'grant-web': patch
---

An API key's Permissions preview names Grant scopes by their resource again (`User · Query`, German `Benutzer · Query`) instead of the raw i18n key (`resources.names.user · Query`), in the card and table views. `PermissionLabel` showed a permission's resource name as it arrived, and a seeded catalogue resource arrives as an i18n key. The labels, their titles and the previews' order now use the translated name, and so do the Name and Resource columns and the go-to link labels of the role, group and user Permissions cards. A Grant scope is not an entity of the project, so in the preview it links to its resource in the new Grant scopes section of the API keys docs, in a new tab; a project scope still links to its permission page. The docs section lists each catalogue resource's actions with the standard organization and account roles that hold them, and a test keeps it in step with the catalogue. `resources.names.projectApp` is added in English and German.
