# Stack plan

Copy of Grant template `docs/contributing/templates/stack-plan.md`. Principal Engineer owns this artifact. Requires an approved story brief.

Story brief: [2026-12-19-grant-project-user-search-document-sync-brief.md](./2026-12-19-grant-project-user-search-document-sync-brief.md). Gates 1 and 2 approved together (Alejandro, 2026-12-19).

Grounded on `main` `0b105769` (v1.35.4). Open-source language only — do not name tenants or deployments.

## Metadata

- **Slug**: `grant-project-user-search-document-sync`
- **Story brief**: `plans/2026-12-19-grant-project-user-search-document-sync-brief.md`
- **Status**: approved
- **Story trunk**: `feat/grant-project-user-search-document-sync` from `main` (brief, decision 4)
- **worktree_path**: one worktree per slice; never two writers in one

## Active roles

- [x] Project Manager
- [x] Principal Engineer
- [ ] Architect
- [x] Senior Backend
- [ ] Senior Frontend
- [x] Senior QA
- [x] Senior Security
- [x] Verifier

## Ordered slices (PRs)

Init `gh stack` with **slice 1 only**; `gh stack add` the next branch when it starts.

| #     | Branch                                                | Base                                           | Concern                                                                                                                  | Owner role | Review bar    | PR  |
| ----- | ----------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------- | --- |
| 1     | `feat/grant-project-user-search-document-sync-api`    | `feat/grant-project-user-search-document-sync` | Builder split; all-visible-memberships helper; rebuild after set email, create with email, link, writers in scope; tests | Backend    | light         |     |
| 2     | `feat/grant-project-user-search-document-sync-repair` | prior slice                                    | Enqueue-only rebuild job; after-commit enqueue for other memberships; runbook docs; tests                                | Backend    | security-full |     |
| final | `feat/grant-project-user-search-document-sync`        | `main`                                         | integration                                                                                                              | Principal  | deep          |     |

No db or schema slice (no migration; brief, decision 1 (b) not chosen). No web slice. **Order:** slice 1 first, because the job reuses its helper and the split builder. **Collapse rules:** do not fold 2 into 1 (the cross-project job is its own security review); tests and docs ship with the slice that introduces the behaviour. **Fan-out:** serial. Decision 5 is (i): slice 1 rebuilds the current project's row in the transaction; slice 2 adds the after-commit enqueue for the user's other memberships.

## Stack setup

```sh
# Trunk — only after the maintainer's gates 1–2
git switch -c feat/grant-project-user-search-document-sync main && git push -u origin feat/grant-project-user-search-document-sync

gh stack init --base feat/grant-project-user-search-document-sync feat/grant-project-user-search-document-sync-api

# After each slice: commit, then BOTH, every time.
gh stack submit --auto
gh stack link --base feat/grant-project-user-search-document-sync <pr> <pr>   # bottom to top

# Before the next slice:
gh stack add feat/grant-project-user-search-document-sync-repair

# After any merge, rebase or amend below a branch:
gh stack sync
```

Hooks are not wired in this repository: commit with `git -c core.hooksPath=.husky commit …`, and run `sh .husky/pre-push` and `pnpm release:check` by hand before each push. `gh stack submit --auto` opens drafts; `gh pr ready <pr>` for gate 3. Agents never merge.

## Slice notes

### 1 — Rebuild after the write (light)

- Files: `apps/api/src/lib/sync-project-user-search-document.lib.ts` (split build and persist-if-changed), `apps/api/src/repositories/project-users.repository.ts` (`updateProjectUserSearchDocument` today always writes and bumps `updated_at`, 176-189), `apps/api/src/services/project-users.service.ts` (helper beside `syncProjectUserSearchDocument`, 220-235; port in `packages/@grantjs/core/src/ports/services/project.service.port.ts`), `apps/api/src/handlers/users.handler.ts` (`createUser` after 477-488, `setProjectUserEmail` after 543-553, `linkProjectUserIdentity` in the transaction at 585-596 when `result.linked`), and per decision 3 `apps/api/src/handlers/me.handler.ts` (562-634, 645-655).
- The helper lists the user's memberships with `projectUserRepository.getProjectUsers({ userId })` in the caller's transaction; under the restricted role a project-scoped transaction sees only that project (`apps/api/src/lib/rls/rls-context.ts:94-104`, migration `0047_hesitant_joystick.sql:51`). State this in the helper's doc comment.
- Tests: unit tests beside `apps/api/tests/unit/services/project-users.service.*.test.ts`; at least one e2e through the user list search under the restricted role, synthetic addresses only.
- Patch changeset `grant-api`.

### 2 — Rebuild job (security-full)

- Files: `apps/api/src/jobs/<id>.job.ts` (enqueue-only, as `project-sync.job.ts:48-53`), `apps/api/src/jobs/index.ts` (`createJobs`), `apps/api/src/run-<id>.ts` for Docker and Kubernetes deployments (brief, decision 1 sub-choice, chosen; precedent `run-sync-job.ts`), the after-commit enqueue in the email writers (precedent `apps/api/src/lib/events/drizzle-event-publisher.ts:116-135`), a section in `docs/deployment/` (AWS: direct invoke of the jobs function with the scheduled-rule shape, `apps/api/src/rest/routes/event-dispatch.routes.ts:21-24`).
- Confirm the job's connection sees every project (`appContext.db`, as `data-retention-cleanup.job.ts`), batch the scan, and stay well inside the 15-minute jobs-function ceiling (`deploy/aws/lib/compute/jobs-function.ts`, `DEFAULT_JOB_TIMEOUT`).
- `result.data` is logged by `Job.getHandler`: counts only.
- `deploy/aws/lib/jobs/scheduled-jobs.test.ts` stays green.
- Patch changeset `grant-api`.

## Dependencies / notes

- The after-commit enqueue makes other projects' rows eventually consistent; the current project's row is right at commit.
- Deployments with stale rows run the job once after the release that carries slice 2: dry run first, then the write, then a dry run that reports zero changes.

## Human gates

- [x] Gate 2: Stack plan approved — Alejandro 2026-12-19.
- [ ] Gate 3: Stack PRs merged into trunk (light / security-full as listed).
- [ ] Gate 4: Story → `main` deep review complete.

## Cleanup

- [ ] `git worktree remove` (if used)
- [ ] Local slice branches deleted
- [ ] Stack plan status → `merged-to-main`
