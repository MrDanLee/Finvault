# FinVault — Current State

Last updated: 2026-08-11

## Environments

### Staging — OVH

- Host: `151.80.87.150`
- SSH user: `ubuntu`
- Human SSH access: working
- GitHub Actions SSH key: working without a password
- Expected application path: `/opt/finvault/app`
- Web domain: `staging.finvault.mrdanlee.dev`
- API domain: `api.staging.finvault.mrdanlee.dev`

### Production — Hetzner

- Server: `finvault-prod`
- Host: `167.233.200.108`
- SSH user: `root`
- Human SSH access: working
- GitHub Actions SSH key: working without a password
- Application path: `/opt/finvault/app`
- Web domain: `finvault.mrdanlee.dev`
- API domain: `api.finvault.mrdanlee.dev`

## Docker audit

Both images build successfully.

The Docker audit was executed from the local worktree. The web bind fix and the
health/readiness/build-identity contract were subsequently isolated, validated
and confirmed in Git.

- API: approximately 192 MiB.
- Web: approximately 71 MiB.

API runtime validation passed:

- non-root user;
- PostgreSQL reachable;
- Redis reachable;
- `/health` OK;
- `/ready` OK;
- `/version` OK;
- `/metrics` OK.

The minimal web bind fix is confirmed in Git by commit `3679636`:

```dockerfile
ENV HOSTNAME=0.0.0.0
```

The fix was validated locally on 2026-08-10:

- Docker Desktop Linux backend responded successfully.
- The web image rebuilt successfully in 112.4 seconds.
- The image runs as the non-root user `nextjs`.
- Next.js reported its network bind as `http://0.0.0.0:3000`.
- `/proc/net/tcp` confirmed a listener on `00000000:0BB8` (`0.0.0.0:3000`).
- The production health command returned HTTP 200.
- Docker reported `running/healthy`.
- The host published only `127.0.0.1:3000:3000`.
- Host-loopback HTTP returned 200.
- The temporary container and audit image tag were removed.

The web healthcheck blocker is closed. The fix is empirically validated and
confirmed in Git. The web builds and runs as the non-root user `nextjs`, listens
on `0.0.0.0:3000`, returns HTTP 200 from its healthcheck, reaches
`running/healthy`, and was successfully accessed through the host publication
on `127.0.0.1:3000`.

## Environment contract — FASE 1

FASE 1 is complete and confirmed in Git by commit `a3805c0`.

- Both VPS use `/opt/finvault/app/.env.prod` with environment-specific values.
- The production contract is documented and represented by
  `.env.prod.example` without real secrets.
- Production validation is fail-fast for missing critical variables, insecure
  placeholders, weak secrets, invalid URLs and partial optional integrations.
- Development and test retain their local defaults and deterministic fixtures.

## Production Compose — FASE 2

FASE 2 is complete, runtime-validated and confirmed in Git by commit `3e31b34`.

- PostgreSQL and Redis publish no host ports.
- API publishes only `127.0.0.1:3001:3001`.
- Web publishes only `127.0.0.1:3000:3000`.
- `frontend` connects web and API.
- Internal `backend` connects API to PostgreSQL and Redis.
- Web has no direct access to PostgreSQL or Redis.
- PostgreSQL, Redis, API and web reached `running/healthy` in the isolated audit.
- CPU and memory limits, `restart: unless-stopped`, and `json-file` log rotation
  were confirmed in runtime.
- `docker compose run --rm --no-deps api` resolved and connected to PostgreSQL
  and Redis.

The runtime audit used only synthetic credentials and temporary resources. All
audit containers, networks, volumes, image tags and files were removed, and the
pre-existing local containers remained unchanged.

## Deployment execution — FASE 3

FASE 3 is complete, locally validated and confirmed in Git by commit `45252b5`.

- `scripts/deploy.sh` validates the environment, Compose resolution and
  configurable minimum free space before touching containers.
- The requested 40-character Git SHA is mandatory and is the exclusive
  `IMAGE_TAG`; there is no `latest` fallback.
- A local PID lock prevents concurrent deploys on the same VPS and is released
  on normal and error exits.
- A validated backup is created before migrations, using the containerized
  backup interface confirmed in `a450b57`.
- Migrations finish before API/web containers are replaced.
- Health retries and smoke tests must pass before deployment state is accepted.
- Health, smoke or application startup failure can trigger application-image
  rollback when a valid previous SHA exists.
- `.deployed_sha` is validated defensively and updated atomically only after a
  successful deployment.

The isolated local scenarios passed: happy path (`0`), migration failure (`40`),
smoke failure with validated rollback (`70`), and failed first deployment
without a fictitious rollback (`60`). Backups and prior deployment state were
preserved on failure, locks were released and all temporary resources removed.

Application-image rollback does not revert database schema changes. Migrations
must remain backward compatible, and no database restore is attempted
automatically. The hardened flow has not yet been validated on either real VPS.

## Backup and recovery — FASE 4

FASE 4 is complete, locally validated and confirmed in Git by commit `dfcd276`.

- Each successful backup produces a compressed dump, SHA-256 checksum and
  metadata containing UTC timestamp, hostname, environment, size and filename.
- Backup artifacts use restrictive permissions and are published from temporary
  files through atomic renames.
- `flock` prevents concurrent backups for the same backup directory.
- `scripts/deploy.sh` propagates `staging` or `production` through
  `BACKUP_ENVIRONMENT` before migrations.
- Restore requires `--confirm-restore` and an explicit container or
  `DATABASE_URL` destination.
- Restore validates gzip and available checksum metadata before executing SQL.
- An isolated end-to-end recovery restored a known record successfully.
- Corrupt gzip, incorrect checksum, missing confirmation and concurrent backup
  scenarios were rejected as designed.
- An S3 upload failure preserves the valid local dump and its sidecars.

Remaining recovery risks:

- Real S3 upload and retrieval have not been validated.
- RPO of at most six hours and RTO of at most one hour remain operational
  objectives, not measured production metrics.
- The procedure has not yet been validated on the staging VPS.
- Legacy backups without checksums remain accepted with an explicit warning.

## Health and build identity — FASE 5

FASE 5 is complete, locally validated and confirmed in Git by commit `4faa77d`.

- `/health` is process liveness and does not query PostgreSQL or Redis.
- `/ready` requires both PostgreSQL and Redis and returns HTTP 503 when either
  dependency is unavailable.
- `/metrics` remains the operational metrics endpoint.
- `/version` is the only canonical build-identity endpoint and exposes only the
  API protocol version, `GIT_SHA` and environment.
- `GIT_SHA` is the sole deployed-artifact identity; `/build` and `APP_VERSION`
  are not part of the contract.
- `scripts/smoke.sh` validates `/health`, `/ready`, `/metrics`, `/version` and
  exact agreement with the expected SHA.
- `scripts/deploy.sh` propagates `EXPECTED_SHA` for both normal deployment and
  application rollback smoke tests.

The API image was built and exercised locally with a synthetic SHA; `/version`
returned that exact SHA and the isolated runtime smoke passed. No image was
published and no real deployment was performed.

## Same-origin and Nginx — FASE 6

FASE 6 is complete, locally validated and confirmed in Git by commit `cb18797`.

- Production HTTP and SSE use `/api` under the web origin.
- Socket.IO uses same-origin `/socket.io`.
- The production web no longer depends on `NEXT_PUBLIC_API_URL` or
  `NEXT_PUBLIC_SITE_URL` to select an environment.
- Nginx templates route web, API, Socket.IO and SSE to their loopback services.
- Public `/metrics` access is blocked while the loopback endpoint remains
  available for local smoke and future restricted observability.
- Staging and production renders differ only in their domains, so the exact
  same immutable web image can be promoted between environments.
- WebSocket, persistent SSE and HTTP routing were validated through an isolated
  local Nginx stack. `nginx -t` passed for staging, production and HTTP renders.

Real DNS, TLS certificate issuance and renewal with Certbot remain pending. The
design has not yet been validated on the real staging VPS.

## Immutable promotion pipeline — FASE 7

FASE 7 is complete and confirmed in Git by commit `b6d190c`.

- `DEPLOY_SHA` is the single canonical identity throughout the workflow.
- API and web images are built once and published only with the exact SHA tag.
- Staging and production promote exactly the same immutable images; production
  never rebuilds them and the workflow does not use `latest`.
- Staging deployment, public verification and Playwright E2E remain in one job
  under the same environment lock.
- Production depends on the complete staging validation and uses its own
  non-cancelling deployment lock.
- `EXPECTED_SHA` is the current smoke and deployment identity contract.

The pipeline is versioned but has not been pushed or executed. The next work is
not another pipeline refactor: it is preparing the external prerequisites for
the first real staging deployment.

Pending external staging prerequisites:

- configure the `staging` and `production` GitHub Environments;
- configure and verify staging DNS;
- prepare `/opt/finvault/app` and permissions on OVH;
- install the environment-specific `.env.prod` on OVH;
- configure read-only GHCR access on OVH;
- install and validate the rendered Nginx configuration;
- issue and validate real TLS certificates with Certbot;
- configure and verify the host firewall;
- run and observe the first real workflow.

## Reproducibility

The local Docker audit was executed from a dirty worktree. Therefore, the SHA
tag used by that audit does not guarantee exact commit contents.

No deployment should be treated as reproducible until the worktree is
reconciled and the images are built from a clean commit.

## Security audit

The latest recorded `npm audit` result reported:

- 6 moderate vulnerabilities;
- 9 high vulnerabilities;
- 2 critical vulnerabilities.

No automatic dependency upgrades are authorized. Triage must distinguish
runtime, build, development and transitive dependencies.

## CI/CD target

```text
CI
  → build exact SHA
  → GHCR
  → staging OVH
  → smoke tests
  → Playwright
  → production Hetzner
```

The exact same immutable images must be promoted between environments.

## Current deployment status

Do not perform a real deployment yet.

No real deployment has been performed. The worktree remains dirty because it
contains changes assigned to later deployment phases.

No push has been performed for the local phase commits.

Next objective:

1. Prepare OVH staging for the first real deployment and configure GitHub
   Environments.

## Canonical evidence

- `docs/ops/CURRENT_DEPLOYMENT_AUDIT.md`
- `docs/ops/DOCKER_IMAGE_AUDIT.md`
- `docs/ops/DEPLOYMENT_MASTER_PLAN.md`
- `docs/ops/ENVIRONMENT_CONFIGURATION.md`
- `docs/ops/DOCKER_PRODUCTION_DESIGN.md`
- `docs/ops/DEPLOYMENT_SCRIPT_DESIGN.md`
- `docs/ops/HEALTH_AND_BUILD_IDENTITY.md`
- `docs/ops/SAME_ORIGIN_AND_NGINX.md`
