---
'grant-api': patch
---

The `project-user-search-document-repair` job writes a row's search text only if the text is still what the job read, so two repairs for the same user, or a repair and an import, can no longer leave older text written last. A row changed in between is re-read and retried once, then left to the other writer and counted as `conflicts` in the job result. The job's per-user membership scan now uses a partial index on `project_users (user_id, id)` (migration `0099`).
