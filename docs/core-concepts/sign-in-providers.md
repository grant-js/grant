---
title: Sign-in providers
description: Configure GitHub and Google OAuth, how accounts are linked, and how profile pictures are inherited from identity providers
---

# Sign-in providers

Grant users authenticate with one or more **authentication methods**. Email/password is always available. GitHub and Google are optional **social OAuth** providers: enable each independently with a client ID and secret. Unconfigured providers are omitted from platform login, register, Settings → Login & Security, and the sign-in help accordion.

**Project-app hosted sign-in uses a separate model.** Social providers for tenant products are configured as **per-project OAuth connections** (customer BYO apps), not the platform env vars below. See [Project OAuth](/core-concepts/project-oauth#social-connections-github-and-google). Platform env credentials may still be used as a **fallback** when a project has no BYO connection and `PROJECT_OAUTH_REQUIRE_BYO_SOCIAL` is false.

This page covers **platform** operator configuration, how Grant links identities, and how IdP profile photos become the user’s avatar.

## Platform configuration

Set credentials in the Config app (**GitHub OAuth** / **Google OAuth** categories) or in the root env file. Leave a provider’s client ID and secret empty to hide it on **platform** surfaces.

| Variable                                    | Purpose                                                                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App credentials                                                                                                                      |
| `GITHUB_CALLBACK_URL`                       | Platform callback (default `{APP_URL}/api/auth/github/callback`)                                                                                  |
| `GITHUB_PROJECT_CALLBACK_URL`               | Grant broker callback for project OAuth (default `{APP_URL}/api/auth/project/callback`) — register on **customer** GitHub apps, not only platform |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google Cloud Web client credentials                                                                                                               |
| `GOOGLE_CALLBACK_URL`                       | Platform callback (default `{APP_URL}/api/auth/google/callback`)                                                                                  |
| `GOOGLE_PROJECT_CALLBACK_URL`               | Grant broker callback for project OAuth (default `{APP_URL}/api/auth/project/callback`) — register on **customer** Google clients when using BYO  |
| `PROJECT_OAUTH_CONNECTION_ENCRYPTION_KEY`   | Encrypts per-project BYO client secrets at rest (required to save connections)                                                                    |
| `PROJECT_OAUTH_REQUIRE_BYO_SOCIAL`          | When `true`, project social sign-in requires BYO connections (no platform fallback; default `false`)                                              |

If either ID or secret is set, **both** are required; the API refuses to start with a half-configured provider.

The web app loads `GET /api/auth/providers` for **platform** login/register only and renders providers with `configured: true`. Project hosted sign-in uses `configuredProviders` from `GET /api/auth/project/app-info` instead. Restart the API after changing credentials.

Callback URL rules differ by IdP:

- **GitHub (platform)** — one Authorization callback URL, prefix-matched. Register `{API}/api/auth` so the platform callback works. See [Configuring platform GitHub OAuth](/architecture/security#configuring-platform-github-oauth).
- **Google (platform)** — exact Authorized redirect URI for `{API}/api/auth/google/callback`. See [Configuring platform Google OAuth](/architecture/security#configuring-platform-google-oauth).
- **Project BYO** — customer GitHub/Google apps register Grant’s **broker** project callback only (`GITHUB_PROJECT_CALLBACK_URL` / `GOOGLE_PROJECT_CALLBACK_URL`). Never add tenant SPA URLs to the platform Google client. See [Configuring social OAuth for project apps](/architecture/security#configuring-social-oauth-for-project-apps).

Requested scopes:

| Provider | Scopes                       |
| -------- | ---------------------------- |
| GitHub   | `user:email`, `read:user`    |
| Google   | `openid`, `email`, `profile` |

## Authentication methods

Each method is stored independently (`user_authentication_methods`). Constraints:

- A provider identity (for example one GitHub user id) can belong to **only one** Grant user.
- A Grant user can have **at most one** method per provider.
- Every user has exactly **one primary** method. OAuth-first signup keeps the social method primary.

**Email is the mailbox, not the password.** `provider = email` is the verified contact address (`providerId`). A password is optional and is stored as a separate platform credential, not in the Email method. Settings shows **Set password** when there is no platform credential, and **Change password** when there is.

## Account linking

OAuth callbacks resolve the Grant user in this order:

```bmermaid
flowchart TD
  A[OAuth callback] --> B{Method already exists for this provider id?}
  B -->|yes| C[Sign in as that user]
  B -->|no| D{Authenticated connect with userId in state?}
  D -->|yes| E[Link provider to that user]
  D -->|no| F{Verified Email method matches IdP email?}
  F -->|yes| G[Auto-link provider to that user]
  F -->|no| J{Claimable unverified Email method and IdP authoritative?}
  J -->|yes| K[Claim the identity, then auto-link]
  J -->|no| H[Create user + social method]
  K --> I
  C --> I[Bind passwordless Email if IdP email is verified]
  E --> I
  G --> I
  H --> I
```

| Path          | When                                                                                                                          | Result                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Login**     | The GitHub/Google identity is already linked                                                                                  | Issue a session for that user                                            |
| **Connect**   | The user started OAuth from Settings (or another authenticated flow) with `userId` in OAuth state                             | Create the social method on that account                                 |
| **Auto-link** | No social method yet, but a **verified** Email method exists for the same address **and** the IdP marked the mailbox verified | Create the social method on that existing user                           |
| **Claim**     | The Email method for the address is **unverified** but claimable, and the IdP is **authoritative** for the address            | Claim the identity (below), then auto-link                               |
| **Register**  | None of the above                                                                                                             | Create a user, the social method, and a personal or organization account |

Auto-link requires **both** sides verified. Otherwise the callback fails (`Email is not verified`) instead of creating a second account or linking silently, unless the identity can be claimed.

### Claiming an unverified identity

An Email method can exist unverified without its owner ever signing up: a [CDM import](/core-concepts/cdm-import-export) or an operator who sets a project user's email creates one, with no platform password. Its owner claims it by proving the mailbox:

- **OAuth** (console and project apps), when the IdP is **authoritative** for the address: Google for a Gmail address or an address in the Workspace domain it reports in `hd` (`email_verified` alone can describe an outside address verified long ago); GitHub for an address it lists as verified.
- **Register from an organization invitation**: the invitation link carries an emailed proof token. Registering with it on an existing unverified address claims the identity and sets the platform password, instead of failing with `An account with this email already exists`.

The identity is **claimable** only when its Email method is unverified, its address equals the proven address exactly, and nothing else can sign in as that user: no other authentication method and no enrolled MFA factor. Otherwise the request fails as before.

A claim, in the request's transaction, marks the Email method verified and drops its pending OTP, **removes the platform credential** and **revokes every session** the user had. A password or a session set before the mailbox proof was not set by a proven owner, so none survives it: this is what keeps account pre-hijacking out (someone registers your address with their own password, then waits for you to sign in with Google). The user id, memberships, roles and **project** credentials stay. The authentication-method audit row records `operation: claim-unverified-email` and the proof (`google`, `github`, `organization-invitation`).

A claim also **names the person** as a first-time sign-up through the same path would: Google's or GitHub's profile name for an OAuth claim (console or project app), the part of the address before `@` for registering from an invitation. Whatever an import or an operator called them stays in each project's display name, so projects keep showing their own name for the person. The rename is an ordinary user update (audit row with the old name) and writes nothing when the name is already that one. Only the claim renames: a later sign-in, connecting another provider, or accepting an invitation on an account the person already owns never does.

### Invited sign-up on a closed install

With `AUTH_PUBLIC_SIGNUP_ENABLED=false`, a first-time Google or GitHub sign-up is refused (`PUBLIC_SIGNUP_DISABLED`) unless the person is invited. It is admitted when **both** hold:

- The provider is **authoritative** for the address, by the same rule as a claim above: Google for a Gmail address or an address in the Workspace domain it reports in `hd`; GitHub for an address it lists as verified.
- A **pending, unexpired** organization invitation exists for that address in any organization. The address is compared exactly and case-insensitively; a revoked, accepted or expired invitation does not count.

The provider's verified address is the mailbox proof, so no emailed proof token is needed and the person may start from the sign-in page as well as the invitation link. The OAuth callback passes the address to `AuthHandler.register` as a trusted argument. It is never read from `RegisterInput` or `providerData`, so REST `/api/auth/register` and the GraphQL `register` mutation (email-only) cannot set it. Sign-up creates the account only; the invitation page accepts the invitation afterwards, as for any invited user. The API logs `Invited OAuth sign-up allowed` with the provider and the invitation and organization ids.

### Passwordless Email bind

After signup, connect, auto-link, later social login, and project OAuth, Grant also tries to attach a **passwordless** Email method when the IdP reports a verified mailbox:

- `provider = email`, `providerId` = normalized address, `isVerified = true`
- no platform credential (password) is created
- Existing Email methods are not overwritten
- If another user already owns that Email address, OAuth still succeeds and the bind is skipped

Users can set a password later from Login & Security. Email/password login then uses that hash; social login still uses the GitHub/Google method.

## Profile picture inheritance

Grant stores a single `users.pictureUrl` (max 500 characters). Social OAuth copies the IdP photo URL into that field; it does **not** download the file into Grant storage.

| Event                          | Behavior                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| **New user from OAuth**        | Persist the IdP avatar URL when it is an `http(s)` URL within the length limit       |
| **Link / auto-link / connect** | Copy the IdP URL **only if** `pictureUrl` is empty                                   |
| **Later social login**         | Does not replace an existing photo (uploaded avatar or a previous IdP URL)           |
| **User upload**                | Settings / profile upload writes a Grant storage URL and becomes the lasting picture |

The IdP URL is also kept on the social method’s `providerData.avatarUrl` for consent and display fallbacks. Access tokens in `providerData` are never sent to the client.

### Displaying Google photos

Googleusercontent URLs (`lh3.googleusercontent.com`) reject hotlinks that send a `Referer` from the Grant origin (including `localhost`). Chrome then blocks the response as **Opaque Response Blocking**. Avatar `<img>` elements use `referrerPolicy="no-referrer"` so the photo loads. GitHub avatars (`avatars.githubusercontent.com`) do not need this, and the same policy is harmless for Grant-hosted `/storage/` URLs.

## Project apps

Project OAuth is documented in [Project OAuth](/core-concepts/project-oauth). Summary:

- **Credentials** — per-project **OAuth connections** (BYO GitHub/Google client id + secret), with optional fallback to platform env vars.
- **Per app** — `ProjectApp.enabledProviders` subsets which methods each app offers (`email`, `github`, `google`, `password`); `redirectUris` hold customer product callbacks only. `password` (email and password, checked against the project's own credential, never the platform password) is **opt-in**: an empty list does not enable it.
- **Linking** — same global user resolution as platform OAuth, then project membership is checked.
- **Tokens and callbacks** — authorization-code + PKCE; [Security § Project OAuth](/architecture/security#project-oauth).

For multi-tenant SaaS, plan BYO connections per customer project rather than relying on one platform Google/GitHub app for all tenant products.

## See also

- [Security & session management](/architecture/security) — JWT, sessions, GitHub/Google callback URLs
- [Configuration](/getting-started/configuration) — Config app and env files
- [Environment setup](/deployment/environment) — Docker env for OAuth and email

## References

- Handlers: `OAuthHandler.listProviders` / `handleCallback`, `AuthHandler.createUserFromOAuth`, `linkOAuthAuthToExistingUser`, `resolveUserIdFromOAuthForProject`, `register` (invitation claim)
- Services: `UserAuthenticationMethodService.ensureVerifiedContactEmail`, `claimUnverifiedEmailMethod`
- Libs: `oauth-picture.lib.ts`, `oauth-contact-email.lib.ts` (`isGoogleEmailAuthoritative`)
- Web: `OAuthProviderButtons`, `AvatarImage` (`referrerPolicy="no-referrer"`)
