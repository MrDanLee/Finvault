# FinVault — Architecture Decisions

## ADR-001 — Two-environment deployment

Status: Accepted

Staging runs on OVH. Production runs on Hetzner Cloud. Staging validates the
exact immutable image before it is promoted to production.

---

## ADR-002 — Immutable Docker image promotion

Status: Accepted

Docker images are tagged using the Git SHA. The exact same images must move from
staging to production. `latest` is not a deployment source of truth.

---

## ADR-003 — Environment files

Status: Accepted

Both VPS use:

```text
/opt/finvault/app/.env.prod
```

The filename is identical and the contents differ by environment. This keeps a
single deployment contract without unnecessary Compose branching.

---

## ADR-004 — Secrets outside Git

Status: Accepted

Real secrets live only in GitHub Secrets, protected VPS environment files or an
external secret manager. They never live in repository files or Docker images.

---

## ADR-005 — Reverse proxy

Status: Accepted

Nginx is the public entrypoint. Expected public ports are 22, 80 and 443. Web
and API bind to host loopback. PostgreSQL and Redis remain internal.

---

## ADR-006 — Database rollback

Status: Accepted

A container rollback does not imply a database rollback. Database restores must
not happen automatically after deployment failure. A pre-migration backup is
required and schema changes should be backward-compatible.

---

## ADR-007 — GitHub Actions SSH identity

Status: Accepted

GitHub Actions uses an SSH key independent from the human administrator key.
The current public-key identity is `github-actions-finvault`.

A future migration to a dedicated `deploy` Unix user is preferred.

---

## ADR-008 — Deployment user

Status: Transitional

Current users:

- OVH: `ubuntu`
- Hetzner: `root`

Target: a dedicated `deploy` user on both systems.

Do not disable root or current access until the new user is tested in a second
SSH session and CI/CD has been verified end to end.
