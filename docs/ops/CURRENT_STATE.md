# FinVault — Current State

Last updated: 2026-08-10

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

All evidence in this Docker audit was obtained from the current local,
uncommitted worktree. It records empirical validation only: it does not imply
that `HEAD` contains the tested health/version endpoints or the web bind fix.

- API: approximately 192 MiB.
- Web: approximately 71 MiB.

API runtime validation passed:

- non-root user;
- PostgreSQL reachable;
- Redis reachable;
- `/health` OK;
- `/ready` OK;
- `/build` OK;
- `/metrics` OK.

The minimal web bind fix has been applied to the dirty worktree:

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

The web healthcheck blocker is resolved locally and the fix is empirically
validated, but `ENV HOSTNAME=0.0.0.0` is not yet committed to Git. This does not
make the dirty worktree reproducible or authorize deployment.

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

Blocking work:

1. Reconcile the dirty worktree.
2. Establish a clean Git commit for the isolated web bind fix.
3. Normalize the environment contract.
4. Verify the workflow against the actual server users and permissions.

## Canonical evidence

- `docs/ops/CURRENT_DEPLOYMENT_AUDIT.md`
- `docs/ops/DOCKER_IMAGE_AUDIT.md`
- `docs/ops/DEPLOYMENT_MASTER_PLAN.md`
