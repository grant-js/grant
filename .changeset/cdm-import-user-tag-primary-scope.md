---
'grant-api': patch
---

A CDM import no longer touches a user's tag pivots on other projects. `user_tags` rows are global and a person can belong to several projects, but the import handed every pivot of the user to `syncTagPivots`, so naming a primary tag cleared the primary flag on another project's tag, and two projects importing at once (one tearing down its tags while the other updated the same pivot) failed with `Cannot read properties of undefined (reading 'id')`. The import now limits a user's existing pivots to the importing project's tags. `PivotRepository.update` also throws `NotFoundError('Relationship')`, as `softDelete` does, when no live row matches, instead of returning `undefined`.
