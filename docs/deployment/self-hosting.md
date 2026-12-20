---
title: Deployment Overview
description: Deploy the Grant Platform with Docker – images, .env, and orchestration
---

# Deployment Overview

The recommended way to run the **Grant Platform** is with **Docker**: build or pull images, configure a single `.env` file, and orchestrate everything with `docker compose`.

## What you deploy

- **API** — Grant API (REST + GraphQL) on port `4000`
- **Web** — Next.js frontend on port `3000`
- **Docs** (optional) — VitePress docs on port `5173`
- **PostgreSQL** — main database
- **Redis** — cache (recommended for production)
- **Observability stack (optional)** — PgAdmin, Prometheus, Grafana, Jaeger, Umami

All of these services are described in:

- **`docker-compose.yml`** — default stack for a single host
- **`docker-compose.demo.yml`** — stack used for `demo.grantjs.org` (nginx gateway, host Postgres and Redis, one API replica)

## Configuration checklist

Start from `.env.example`, copy it to `.env`, and make sure these are correct:

| Category         | Key(s)                                                    | Description                                                                                                                                     |
| ---------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Database & cache | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`       | PostgreSQL database name, user, and password.                                                                                                   |
|                  | `REDIS_PASSWORD`                                          | Password for the Redis instance.                                                                                                                |
| Public URLs      | `APP_URL`                                                 | Single public base URL; web proxies `/api`, `/graphql`, etc. to the API.                                                                        |
| CORS             | `SECURITY_FRONTEND_URL`                                   | Must match the web app URL.                                                                                                                     |
|                  | `SECURITY_ADDITIONAL_ORIGINS`                             | Extra origins such as `https://docs.yourdomain.com`.                                                                                            |
| System user      | `SYSTEM_USER_ID`                                          | Must match the system user created during database seeding.                                                                                     |
| Demo mode        | `DEMO_MODE_ENABLED`                                       | **Keep `false`** for real deployments.                                                                                                          |
| Closed install   | `AUTH_PUBLIC_SIGNUP_ENABLED`                              | Default `true` (open SaaS). Set `false` so only the first human self-registers.                                                                 |
| Origin verify    | `ORIGIN_VERIFY_SECRET`, `SECURITY_ORIGIN_VERIFY_REQUIRED` | Shared secret on the trusted front (Next / Ingress / CloudFront origin **custom** header). Never `NEXT_PUBLIC_*`. `SECURITY_API_KEY` is unused. |

Everything else has safe defaults; you can tighten it later (rate limits, Redis TLS, email provider, etc.) using [Configuration](/getting-started/configuration).

## Deployment flow (single host)

1. **Prepare a server**
   - Linux host with Docker and Docker Compose v2 installed.
   - Optional: a domain pointing to the server for HTTPS.
2. **Copy and edit env file**
   - `cp .env.example .env`
   - Update the checklist values above (passwords, URLs, system user).
3. **Start the stack**
   - `docker compose up -d`
   - Run migrations and seed via the `api` service (see [Docker deployment](/deployment/docker)).
4. **Put a reverse proxy in front**
   - Terminate TLS and route traffic to `web` (`3000`) and `api` (`4000`) or terminate TLS directly in your infrastructure (load balancer, ingress controller).
   - In production, set `SECURITY_TRUSTED_CLIENT_IP_HEADER` to a header that proxy **overwrites**; do not key rate limits on the leftmost `X-Forwarded-For` hop. See [Security — Rate Limiting](/architecture/security#rate-limiting).

`demo.grantjs.org` uses `docker-compose.demo.yml`: an nginx gateway, one API replica, and Postgres and Redis on the host. Raise the API count with `--scale api=N` when clustering needs a live check. For Kubernetes, the same images and environment variables apply; use the [Kubernetes (Helm)](/deployment/kubernetes) guide and the `charts/grant-platform` chart.

On **AWS**, a CDK app deploys the same platform as Lambda functions behind CloudFront, with Aurora Serverless v2 and DynamoDB in place of PostgreSQL and Redis — no host to patch and no idle compute. See [AWS (serverless)](/deployment/aws-serverless).

## Rebuild the project user search text

The project user list search matches a stored text per membership (names and sign-in addresses). It is rebuilt whenever an address is set, linked, added or removed, and the other memberships of that user are rebuilt by a background job (`project-user-search-document-repair`) that those writes enqueue after they commit. The same job repairs rows written before that was the case (a user found by name but not by address, or the other way round). Run it once after upgrading to the release that carries it: a dry run first, then the write, then a dry run that reports zero changes.

It takes an optional payload: `dryRun` (boolean), and `projectId` or `userId` (UUIDs) to narrow the scope. Without `dryRun` it writes. It is idempotent and safe while imports run: a row that is already current is not written.

**AWS.** Invoke the jobs function (the Lambda whose name contains `Jobs`; it has no URL) directly:

```bash
aws lambda invoke --function-name <jobs-function> --cli-binary-format raw-in-base64-out \
  --payload '{"jobId": "project-user-search-document-repair", "payload": {"dryRun": true}}' out.json && cat out.json
aws lambda invoke --function-name <jobs-function> --cli-binary-format raw-in-base64-out \
  --payload '{"jobId": "project-user-search-document-repair", "payload": {}}' out.json && cat out.json
```

A Lambda run stops at 15 minutes. On a large installation narrow the run with `projectId`, or invoke it again: rows already rebuilt are skipped.

**Docker and Kubernetes.** Run the standalone entry in the API image, with the API's environment:

```bash
# Docker Compose
docker compose run --rm api node dist/run-project-user-search-document-repair.js --dry-run
docker compose run --rm api node dist/run-project-user-search-document-repair.js

# Kubernetes: <api-deployment> is the chart's API Deployment (see `kubectl get deploy`).
# Or run the same command in a one-off Job that uses the API image and the same environment.
kubectl exec deploy/<api-deployment> -- \
  node dist/run-project-user-search-document-repair.js --dry-run
```

Both flags `--project-id <uuid>` and `--user-id <uuid>` narrow the run. The process exits `0` when no row failed and `1` otherwise.

**Reading the counts.** The result is `{"dryRun": …, "scanned": N, "changed": N, "conflicts": N, "failed": N}` (printed as one JSON line by the standalone entry, in `result.data` on AWS) and the logs carry the same counts and nothing else: never names, addresses or search text.

- `scanned`: membership rows read.
- `changed`: rows whose text differed. In a dry run these are the rows a real run would rewrite; in a real run, the rows it rewrote.
- `conflicts`: rows another writer changed between the run's read and its write (checked again once). The run does not overwrite them; that writer's text stands, and a run repeated while nothing else is writing reports zero.
- `failed`: rows that could not be rebuilt. The run carries on with the rest; run it again, and look at the API logs for the error class if it persists.

A dry run that reports `changed: 0` means every row is current.

## Next steps

- **Walkthrough**: [Docker deployment](/deployment/docker)
- **Kubernetes**: [Kubernetes (Helm)](/deployment/kubernetes)
- **AWS**: [AWS (serverless)](/deployment/aws-serverless)
- **Environment variables**: [Environment setup](/deployment/environment)
- **Full config reference**: [Configuration](/getting-started/configuration)
- **Local development**: [Quick Start](/getting-started/quick-start)
