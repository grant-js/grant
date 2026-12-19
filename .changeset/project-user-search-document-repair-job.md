---
'grant-api': patch
'grant-docs': patch
---

A user's project list search now follows an address change in every project the user belongs to, not only the one the change was made in. The address writes (set email, create with an email, an identity link, the self-service add and remove of an address) enqueue a new `project-user-search-document-repair` job after they commit. The same job, run once by hand (a dry run first), repairs rows written before this; Docker and Kubernetes run it with `node dist/run-project-user-search-document-repair.js`, AWS by invoking the jobs function. See Deployment overview.
