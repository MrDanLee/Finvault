# FinVault — Session Handoff

Date: 2026-08-11

## Completed

- Read the canonical agent, state, ADR and next-task documents.
- Classified the dirty worktree by deployment phase.
- Confirmed the web healthcheck cause from the existing runtime evidence.
- Applied only `ENV HOSTNAME=0.0.0.0` to the web runtime image.
- Built and validated a local, non-published web image.
- Created commits `01abaa8`, `f116a27`, `3679636`, `e3a16a8`, `a3805c0`,
  `3e31b34`, `a450b57`, `45252b5`, `dfcd276`, `4faa77d` and `cb18797`.
- Created `b6d190c feat(ci): promote one immutable SHA through both environments`.
- Closed the web healthcheck blocker with the validated fix in `3679636`.
- Completed and versioned FASE 1, the fail-fast VPS environment contract, in
  `a3805c0`.
- Completed, runtime-validated and versioned FASE 2, production Compose
  hardening, in `3e31b34`.
- Confirmed the containerized backup interface in `a450b57`.
- Completed, locally validated and versioned FASE 3, deployment execution and
  application rollback hardening, in `45252b5`.
- Completed and locally validated FASE 4, verifiable backup and recovery, in
  `dfcd276`.
- Completed and locally validated FASE 5, unified liveness, readiness, smoke
  and build identity, in `4faa77d`.
- Completed and locally validated FASE 6, immutable same-origin web delivery
  and Nginx routing, in `cb18797`.
- Completed and versioned FASE 7, build-once immutable SHA promotion through
  staging validation and production, in `b6d190c`.
- Attempted read-only npm security queries.
- Created a provisional dependency security triage.

## Files changed in this session

- `apps/web/Dockerfile`
- `docs/ops/CURRENT_STATE.md`
- `docs/ops/DEPENDENCY_SECURITY_TRIAGE.md`
- `docs/ops/SESSION_HANDOFF.md`

## Commands executed

```text
git status --short
git diff --stat
git diff -- apps/web/Dockerfile
docker build --progress=plain --file apps/web/Dockerfile --tag finvault-web:healthcheck-audit-20260810 .
docker info
npm audit --omit=dev --audit-level=high --json
npm audit --audit-level=high --json
npm audit --omit=dev --audit-level=high --json --fetch-retries=0 --fetch-timeout=20000
npm audit --omit=dev --audit-level=high --json --offline
```

## Tests and results

- `docker info`: Docker Desktop Linux `29.6.1`, `x86_64`, available.
- Docker build: passed in 112.4 seconds.
- Audit image: 70.99 MiB, user `nextjs`, `HOSTNAME=0.0.0.0` present.
- Runtime: Next.js ready in 574 ms and bound to `0.0.0.0:3000`.
- Bind evidence: `/proc/net/tcp` listener `00000000:0BB8`, state `0A`.
- Production health command: HTTP 200.
- Docker health status: `running/healthy` after 7.2 seconds.
- Published port: `127.0.0.1:3000` only.
- Host-loopback curl: HTTP 200.
- Cleanup: temporary container and image tag removed.
- Production Compose: PostgreSQL, Redis, API and web reached `running/healthy`.
- Production ports: PostgreSQL/Redis unpublished; API/web bound only to host
  loopback.
- Networks: web only on `frontend`; API on `frontend` and internal `backend`;
  PostgreSQL/Redis only on `backend`.
- API endpoints `/health`, `/ready` and `/metrics`: HTTP 200.
- `docker compose run --rm --no-deps api`: PostgreSQL and Redis connectivity OK.
- Runtime CPU/memory limits, restart policy and log rotation: confirmed.
- Compose audit cleanup: complete; pre-existing containers unchanged.
- FASE 3 happy path: exit `0`; backup validated, health and smoke passed, and
  `.deployed_sha` updated atomically.
- Migration failure: exit `40`; backup and previous `.deployed_sha` preserved,
  with no new application startup.
- Smoke failure: exit `70`; application rollback passed health and smoke and the
  previous SHA remained recorded.
- Failed first deployment: exit `60`; no nonexistent rollback was attempted.
- FASE 3 locks were released and all temporary test resources were removed.
- FASE 4 generated a dump, SHA-256 checksum and restrictive metadata, then
  restored a known record end to end in isolated PostgreSQL.
- Restore rejected missing confirmation, corrupt gzip and incorrect checksum;
  backup rejected concurrent execution through `flock`.
- A simulated S3 failure preserved the valid local backup and sidecars.
- `scripts/deploy.sh` propagated correct staging and production backup metadata.
- FASE 5 confirmed `/health` as dependency-free liveness and `/ready` as a
  PostgreSQL-and-Redis gate returning HTTP 503 when either dependency fails.
- `/version` returned the exact synthetic `GIT_SHA`; smoke passed with the
  expected SHA and rejected mismatches, timeouts and unavailable services.
- Deploy smoke propagates the requested SHA during normal deployment and the
  previous SHA during application rollback.
- FASE 6 validated same-origin HTTP/SSE under `/api`, Socket.IO under
  `/socket.io`, public metrics blocking and deterministic Nginx renders.
- `nginx -t` passed for staging, production and HTTP; local WebSocket and SSE
  tests passed, and the final web image contained no environment domains or
  `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_SITE_URL`.
- Registry-backed npm audits: blocked without a response and terminated.
- Offline npm audit: completed with zero cached findings; non-authoritative.

## Current blockers

The critical/high dependency findings cannot be assigned to package paths until
a registry-backed audit returns advisory details.

## Worktree classification

- Canonical context/audit: `AGENTS.md`, `docs/ops/CURRENT_*`, master plan,
  Docker audit, ADRs and next task.
- Environment normalization: `.env.prod.example`, API env schema and
  `scripts/validate-env.sh`.
- Docker production design: `docker-compose.prod.yml` and the web Dockerfile
  bind fix.
- Deploy safety: `scripts/deploy.sh`.
- Backup/recovery: backup and restore scripts plus backup documentation.
- Health/smoke/version: API health files, test env and `scripts/smoke.sh`.
- Frontend/reverse proxy contract: web API and realtime clients.
- CI/CD: `.github/workflows/deploy.yml`.
- Nginx/server documentation: `infra/nginx`, render script, deployment docs and
  README.
- Unrelated/unclassified: `oracle/`; preserve it and do not include it in
  infrastructure commits without separate review.

## Decisions made

No architecture decision changed. No dependency version changed. No image was
published, no push was performed, the workflow was not executed and no
deployment occurred. FASE 1 through FASE 7 are complete and versioned. Recovery
still requires real S3 and staging VPS validation, and RPO/RTO remain unmeasured
operational objectives. GitHub Environments, OVH application prerequisites,
real DNS, TLS/Certbot, Nginx installation, firewall validation and the first
workflow run remain pending.

## Next exact action

Prepare OVH staging for the first real deployment and configure GitHub
Environments. Do not push, execute the workflow or deploy until explicitly
authorized.

## Do not forget

The worktree remains dirty and images built from it must not be represented as
reproducible Git-SHA artifacts.
