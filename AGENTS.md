# FinVault — Agent Instructions

## Project

FinVault is a production-oriented fintech monorepo.

Stack:

- TypeScript
- Next.js
- Fastify
- Prisma
- PostgreSQL
- Redis
- Docker
- GitHub Actions
- GHCR
- Playwright

## Infrastructure

Two deployment environments exist.

### Staging

- Provider: OVH
- Host: `151.80.87.150`
- Current SSH user: `ubuntu`
- Web: `staging.finvault.mrdanlee.dev`
- API: `api.staging.finvault.mrdanlee.dev`
- Deployment path: `/opt/finvault/app`

### Production

- Provider: Hetzner Cloud
- Server: `finvault-prod`
- Host: `167.233.200.108`
- Current SSH user: `root`
- Web: `finvault.mrdanlee.dev`
- API: `api.finvault.mrdanlee.dev`
- Deployment path: `/opt/finvault/app`

## CI/CD architecture

Expected pipeline:

```text
push main
  → CI
  → build API and web Docker images
  → push immutable SHA-tagged images to GHCR
  → deploy exact SHA to staging
  → smoke tests
  → Playwright E2E
  → deploy the exact same SHA to production
```

Production must never receive a different build from the one validated in
staging.

## SSH

There are separate SSH credentials for human administration and GitHub Actions
deployment. The GitHub Actions public key is identified by
`github-actions-finvault`.

Never request, print or commit private SSH keys.

## Secrets

Never:

- commit `.env.prod`;
- display production secrets;
- copy private SSH keys into documentation;
- hardcode credentials;
- add secrets to Docker images.

Real environment files live only on the target servers. Both VPS use:

```text
/opt/finvault/app/.env.prod
```

The filename is shared; its contents are environment-specific.

## Deployment philosophy

Prefer:

- reproducibility;
- immutable artifacts;
- fail-fast configuration;
- health checks;
- rollback;
- backups;
- least privilege;
- small reviewable changes;
- documented operational procedures.

Do not optimize only for “it works”.

## Change discipline

Before modifying deployment infrastructure:

1. Inspect current files.
2. Inspect existing uncommitted changes.
3. Read `docs/ops/CURRENT_STATE.md`.
4. Read `docs/ops/NEXT_TASK.md`.
5. Understand which deployment phase owns the change.
6. Avoid mixing unrelated phases.
7. Show the diff.
8. Run proportional validation.
9. Report remaining risks.

Do not perform real deployments or publish images unless explicitly instructed.
Do not change secrets. Do not run destructive database restores automatically.

## Current known blockers

Read these before doing deployment work:

- `docs/ops/CURRENT_STATE.md`
- `docs/ops/NEXT_TASK.md`

## Canonical operational documents

Read these when relevant and when present:

- `docs/ops/DEPLOYMENT_MASTER_PLAN.md`
- `docs/ops/CURRENT_DEPLOYMENT_AUDIT.md`
- `docs/ops/ARCHITECTURE_DECISIONS.md`
- `docs/ops/ENVIRONMENT_CONFIGURATION.md`
- `docs/ops/DOCKER_PRODUCTION_DESIGN.md`
- `docs/ops/BACKUP_AND_RECOVERY.md`

## Testing requirements

For infrastructure changes, report:

- files changed;
- commands run;
- tests run;
- output summary;
- remaining risks.

Never claim production readiness unless the relevant checks actually ran.

## Git discipline

A Docker image tagged with a Git SHA must represent exactly that Git commit.
Images built from a dirty worktree are not reproducible SHA artifacts.

Prefer small commits grouped by concern. Do not add `Co-authored-by` trailers or
change package/application versions unless explicitly requested.

## Security

Do not use `StrictHostKeyChecking=no`.

Do not expose PostgreSQL, Redis, Prometheus or Grafana directly to the public
Internet unless explicitly justified. Web and API should normally bind to host
loopback and be exposed through Nginx.

## Conflict handling

When chat instructions conflict with canonical repository documentation, stop
and report the conflict before making destructive or deployment-related changes.
