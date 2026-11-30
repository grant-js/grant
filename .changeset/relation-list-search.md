---
'grant-api': minor
'@grantjs/schema': minor
---

The relationship lists a detail page pages through take the matching list's search and sort: `Group.users`, `Group.roles`, `Role.users`, `Permission.users` and `Permission.groups` accept optional `search: String` and `sort` (`UserSortInput`, `RoleSortInput`, `GroupSortInput`), passed to the users, roles and groups lists, so they search and sort exactly as those lists do (a user search matches the project's display name and email). Without `sort` they stay sorted by name. `Group.userCount`, `Group.roleCount`, `Role.userCount`, `Permission.userCount` and `Permission.groupCount` accept an optional `search`, so a searched list knows its total. A searched count tells who matches, so it is checked like its list (`User:Query`, `Role:Query`, `Group:Query`); without `search` a count resolves as before. Both arguments are additive; existing queries are unchanged.
