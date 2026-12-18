# Story brief

Copy of Grant template `docs/contributing/templates/story-brief.md`. Project Manager owns this artifact.

Stack: [2026-12-17-grant-create-user-email-conflict-stack.md](./2026-12-17-grant-create-user-email-conflict-stack.md) (approved with this brief, gates 1–2 together).

Grounded on `main` at `3e860d8f` (package version **v1.35.2**); the behaviour below was reproduced on v1.35.1. Open-source language only: operators, organizations, projects. Do not name tenants or deployments.

## Metadata

- **Slug**: `grant-create-user-email-conflict`
- **Date**: 2026-12-17
- **Author** (human / PM agent): PM agent, from an investigation with Alejandro
- **Status**: approved

## Problem

An organization member who wants to be a user of one of the organization's projects opens **Users → Create** in the project, fills in their own address and submits. `createUser` with an `email` is refused with `CONFLICT` (HTTP 409, `errors.conflict.duplicateEntry`, message "This authentication method is already connected to another account"): the address already belongs to their own account. The whole create rolls back (`users.handler.ts`, `setOrReplaceEmailMethod` inside the create transaction), and the page shows the toast "Failed to create user" with the raw API message and nothing else. The operator has no way forward from that page.

The way forward exists since v1.30.0 ([project-user identity link](./2026-11-18-project-user-identity-link-brief.md), #750, #762): `linkProjectUserIdentity` / `POST /api/users/:id/link-identity`, permission `ProjectUser:LinkIdentity`. But only the **set-email dialog** (`apps/web/components/features/users/user-set-email-dialog.tsx`) offers it, when `setProjectUserEmail` fails with `CONFLICT` in an organization project on a user with no sign-in. The create page (`apps/web/components/features/users/user-create-viewer.tsx`) has no conflict handling, so an operator who starts there never sees the link. The API answers correctly, and Organization Owner and Organization Admin hold `ProjectUser:SetEmail` and `ProjectUser:LinkIdentity` through `ProjectUserOwner` / `ProjectUserAdmin`; nothing is missing on the server.

**Second defect, found on the way.** The web's Apollo `ErrorLink` (`apps/web/lib/apollo-client.ts`) ends its handler with `return forward(operation)`. Every error it does not handle specially (a `CONFLICT`, a validation error) sends the operation a second time. Reproduced on v1.35.1: one failed submit makes two GraphQL requests and two `ProjectUser:SetEmail` authorization checks. Failed mutations run twice, and each attempt counts twice against the set-email rate-limit bucket (`tenant:<tenant>:<id>:set-email:<actor>`, which counts `createUser` with an `email`, `setProjectUserEmail` and `linkProjectUserIdentity`; `docs/architecture/security.md`).

## Objective

An operator who creates a project user with an address another user of the organization already holds is offered the existing identity link from the create page, and ends on that user in the project. A GraphQL operation that fails for any reason other than an expired session or a required MFA step-up is sent once.

## Gate 1 decision (Alejandro, 2026-12-17)

The create page **offers the link** (option b of three):

- (a) a clearer message only, telling the operator to create the user without an email and then use Set email: not chosen, it keeps the two-step workaround;
- **(b) offer the existing link from the create page: chosen;**
- (c) a first-class "add organization member to project" action (API and web, including "add myself"), which would not create a shell user at all: not part of this story; a possible later story.

## Acceptance criteria

### Slice 1: the error link sends a failed operation once

- [ ] In `apps/web/lib/apollo-client.ts`, the `ErrorLink` handler re-sends an operation only (1) after a successful session refresh (`handleUnauthorizedError` → `createTokenRefreshObservable` → `refreshSessionViaCookie`) and (2) after a verified MFA step-up (`createMfaStepUpObservable`). Any other error, `CONFLICT` included, reaches the caller once and is not forwarded again.
- [ ] The two early returns at the top of the handler (`clearingSession` set; the `RefreshSession` operation) are checked for the same re-send and handled consistently; the PR body says what each does after the change and why.
- [ ] The not-found and forbidden redirects behave as before (`apollo-client.redirects.test.ts` stays green).
- [ ] **Tests** (vitest, `fetch` stubbed as in `apollo-client.redirects.test.ts`): a mutation answered with a `CONFLICT` GraphQL error calls `fetch` exactly once and rejects with that error; an unauthorized error followed by a successful refresh re-sends exactly once; the MFA step-up path re-sends once after a verified step-up and not at all when the step-up is cancelled.
- [ ] Patch changeset `grant-web`.

### Slice 2: the create page offers the link on a conflict

Applies when `createUser` with an `email` fails with `CONFLICT` (`hasGraphQLErrorCode(error, 'CONFLICT')`, `apps/web/lib/graphql-error-code.ts`).

- [ ] **Organization project, caller holds `ProjectUser:LinkIdentity`:** the page opens the link confirm step the set-email dialog uses today (`users.linkIdentityDialog`: title, description with the address, consequences, confirm, cancel). On confirm it (1) creates the project user **without** the email, with everything else the form holds (name, metadata, roles, groups, permissions, tags, primary tag), then (2) runs `linkProjectUserIdentity` with that user's id, the address and the scope, and (3) navigates to the user the link returns. One link path: the create page reuses the dialog's confirm step and `useUserMutations().linkProjectUserIdentity`; the step is extracted into a shared component if needed, not copied.
- [ ] **Cancel** creates nothing and returns to the filled form.
- [ ] **The link fails after the create succeeded** (the two calls are not one transaction): the operator is told that the user was created without an email and can be linked through Set email, and the page navigates to the created user. Nothing is rolled back from the web.
- [ ] **No `ProjectUser:LinkIdentity`, or not an organization project** (`Tenant.AccountProject`, where the create page also shows the Email field): no link offer; the toast says what happened without the raw API text, reusing `users.notifications.setEmailConflict` ("Another user already has this email address.") or a new create-specific key, plus what to do next where there is a next step.
- [ ] Any other create error keeps today's toast (`users.notifications.createError` with the error message).
- [ ] The success toast reflects a link, not a plain create (`users.notifications.linkIdentitySuccess` or a new key); no two contradicting toasts.
- [ ] Mutations stay in hooks (`apps/web/hooks/users/use-user-mutations.ts`; components never call Apollo directly). `handleCreateUser` gets an `onConflict` option like `handleSetProjectUserEmail`, so the caller, not the hook, decides what a conflict shows.
- [ ] **i18n `en` + `de`** for every new string (`apps/web/i18n/locales/en.json`, `de.json`).
- [ ] **Tests** (component, as `user-set-email-dialog.test.tsx`): conflict opens the confirm step; confirm creates without the email and links with the typed address, then navigates to the returned user; cancel creates nothing; link failure after create tells the operator and navigates to the created user; no offer without the permission; no offer in an account project; other errors keep the generic toast.
- [ ] **Docs:** where the docs describe the link (`docs/core-concepts/cdm-import-export.md`, "set-email … is refused … `linkProjectUserIdentity` resolves it"), say that the create page offers the same link. No new docs page.
- [ ] Patch changesets `grant-web` (and `grant-docs` if the docs change).

### Both slices

- [ ] `sh .husky/pre-push` and `pnpm release:check` run by hand before every push (hooks are not wired in this repository); the web test suite runs; the PR body lists what ran.
- [ ] A check in the running app, stated as manual: as an Organization Admin, Users → Create with the operator's own address → confirm link → the project's users list shows one row for the operator, with the roles chosen in the form; the browser's network panel shows one request per failed submit.

## Named contracts

No new contract. Reused:

| Kind             | Name                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------ |
| GraphQL mutation | `createUser(input: CreateUserInput!)` (optional `email`)                             |
| GraphQL mutation | `linkProjectUserIdentity(input: LinkProjectUserIdentityInput!): User!`               |
| Permission       | `ProjectUser:LinkIdentity` (offer), `ProjectUser:SetEmail` (Email field on the page) |
| Error            | `extensions.code: "CONFLICT"`, `translationKey: errors.conflict.duplicateEntry`      |

No API, schema, database or permission change.

## Non-goals

- (c) A first-class "add organization member to project" action, including "add myself"
- Project-user invitations
- Changing identity uniqueness (one address, one identity)
- Personal-account projects (the link is for organization projects)
- Linking an address held by a user outside the project's organization
- Making create-then-link one server transaction

## Risk flags

- [x] Auth / sessions / MFA / AAL
- [ ] API keys / tokens
- [ ] Tenancy / RLS / org scoping
- [ ] Permissions / RBAC
- [ ] GDPR export / deletion / PII
- [ ] None of the above

**Why:** slice 1 changes when the web re-sends an operation after a session refresh and an MFA step-up; a mistake signs people out or loses the retry after step-up. Slice 2 changes no server rule: the link keeps its own preconditions (organization membership of the holder, the project user is an identity shell) and its permission, reviewed in v1.30.0; the create page only decides when to offer it. A wrong offer is refused by the API with the same answers set-email gives.

## Suggested active roles

Project Manager, Principal Engineer, Senior Frontend, Senior QA, Senior Security (slice 1), Verifier. Backend and Architect inactive: no server change.

## Human gate

- [x] Gate 1: Story brief approved — Alejandro 2026-12-17, together with the stack plan (gate 2).

Confirmed with gate 1:

1. This brief, with option (b) as decided above.
2. **Branch shape:** the story trunk `feat/grant-create-user-email-conflict`, slices stacked on it, one story PR to `main` (`docs/contributing/agentic-sdlc.md`).
3. This brief and the stack plan are committed on the story trunk.

- [ ] Gate 4: Story → `main` — not opened; agents do not merge.
