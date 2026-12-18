# Stack plan

Copy of Grant template `docs/contributing/templates/stack-plan.md`. Principal Engineer owns this artifact. Requires an approved story brief.

Story brief: [2026-12-17-grant-create-user-email-conflict-brief.md](./2026-12-17-grant-create-user-email-conflict-brief.md). Gates 1 and 2 approved together (Alejandro, 2026-12-17).

Grounded on `main` `3e860d8f` (v1.35.2). Open-source language only — do not name tenants or deployments.

## Metadata

- **Slug**: `grant-create-user-email-conflict`
- **Story brief**: `plans/2026-12-17-grant-create-user-email-conflict-brief.md`
- **Status**: approved
- **Story trunk**: `feat/grant-create-user-email-conflict` from `main`
- **worktree_path**: one worktree per slice; never two writers in one

## Active roles

- [x] Project Manager
- [x] Principal Engineer
- [ ] Architect
- [ ] Senior Backend
- [x] Senior Frontend
- [x] Senior QA
- [x] Senior Security
- [x] Verifier

## Ordered slices (PRs)

Init `gh stack` with **slice 1 only**; `gh stack add` the next branch when it starts.

| #     | Branch                                             | Base                                    | Concern                                                                | Owner role | Review bar    | PR  |
| ----- | -------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------- | ---------- | ------------- | --- |
| 1     | `feat/grant-create-user-email-conflict-error-link` | `feat/grant-create-user-email-conflict` | Error link re-sends only after refresh or MFA step-up; tests           | Frontend   | security-full |     |
| 2     | `feat/grant-create-user-email-conflict-web`        | prior slice                             | Create page offers the link on `CONFLICT`; i18n `en` + `de`; docs note | Frontend   | light         |     |
| final | `feat/grant-create-user-email-conflict`            | `main`                                  | integration                                                            | Principal  | deep          |     |

No db, schema or api slice (no server change, see brief). **Order:** slice 1 first, so slice 2's manual check runs without the double send. **Collapse rules:** do not fold 1 into 2 (the session and step-up retry is its own security review); no separate tests or docs PR — tests and the docs note ship with the slice that introduces the behaviour. **Fan-out:** serial; slice 2 is small and stacks on slice 1.

## Stack setup

```sh
# Trunk — only after Alejandro's gates 1–2
git switch -c feat/grant-create-user-email-conflict main && git push -u origin feat/grant-create-user-email-conflict

gh stack init --base feat/grant-create-user-email-conflict feat/grant-create-user-email-conflict-error-link

# After each slice: commit, then BOTH, every time.
gh stack submit --auto
gh stack link --base feat/grant-create-user-email-conflict <pr> <pr>   # bottom to top

# Before the next slice:
gh stack add feat/grant-create-user-email-conflict-web

# After any merge, rebase or amend below a branch:
gh stack sync
```

Hooks are not wired in this repository: commit with `git -c core.hooksPath=.husky commit …`, and run `sh .husky/pre-push` and `pnpm release:check` by hand before each push. `gh stack submit --auto` opens drafts; `gh pr ready <pr>` for gate 3. Agents never merge.

## Slice notes

### 1 — Error link (security-full)

- File: `apps/web/lib/apollo-client.ts` (`errorLink`, `handleUnauthorizedError`, `createTokenRefreshObservable`, `createMfaStepUpObservable`). With Apollo Client 4's `ErrorLink`, returning nothing lets the error reach the caller; confirm against the installed version.
- Tests next to `apps/web/lib/apollo-client.redirects.test.ts` (same `fetch` stub): `CONFLICT` sent once; refresh then one re-send; step-up then one re-send; cancelled step-up no re-send.
- Patch changeset `grant-web`.

### 2 — Create page (light)

- Files: `apps/web/components/features/users/user-create-viewer.tsx`, `apps/web/hooks/users/use-user-mutations.ts` (`handleCreateUser` gains an `onConflict` option like `handleSetProjectUserEmail`), the confirm step of `apps/web/components/features/users/user-set-email-dialog.tsx` (extracted into a shared component if the create page needs it; not copied), `apps/web/i18n/locales/{en,de}.json`, `docs/core-concepts/cdm-import-export.md` (one sentence).
- Offer gated by `useGrant(ProjectUser, LinkIdentity)` and `Tenant.OrganizationProject`, as the dialog does.
- Component tests as listed in the brief; a manual check in the running app.
- Patch changesets `grant-web` (and `grant-docs` if the docs change).

## Dependencies / notes

- The two calls of slice 2 (create without email, then link) are not one transaction. The brief states what the operator sees when the link fails after the create; a server-side "create and link" is out of scope.
- Rate limit: after slice 1, a confirmed create-then-link counts twice in the set-email bucket (the refused create, the link); the create without an email does not count.

## Human gates

- [x] Gate 2: Stack plan approved — Alejandro 2026-12-17.
- [ ] Gate 3: Stack PRs merged into trunk (light / security-full as listed).
- [ ] Gate 4: Story → `main` deep review complete.

## Cleanup

- [ ] `git worktree remove` (if used)
- [ ] Local slice branches deleted
- [ ] Stack plan status → `merged-to-main`
