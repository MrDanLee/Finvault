# FinVault — Dependency Security Triage

Last updated: 2026-08-10

## Scope

This document triages the high and critical findings previously reported by
`npm audit`. It does not authorize dependency updates and does not change any
package or application version.

## Recorded evidence

During the Docker image audit on 2026-07-25, `npm ci` reported:

- 2 critical vulnerabilities;
- 9 high vulnerabilities;
- 6 moderate vulnerabilities;
- 17 total vulnerabilities.

The build output did not include the advisory names, affected package paths or
production/development classification.

## Attempts to obtain current advisory detail

The following read-only commands were attempted on 2026-08-10:

```text
npm audit --omit=dev --audit-level=high --json
npm audit --audit-level=high --json
npm audit --omit=dev --audit-level=high --json --fetch-retries=0 --fetch-timeout=20000
```

The registry-backed commands did not return and were terminated. No lockfile or
installed dependency was modified.

An offline query completed:

```text
npm audit --omit=dev --audit-level=high --json --offline
```

It returned zero findings for 415 production dependencies. This is not accepted
as evidence that the project is clean because no current advisory dataset was
available to the offline command.

## Current classification

| Severity | Count | Runtime exposure | Status |
| --- | ---: | --- | --- |
| Critical | 2 | Unknown | Requires advisory JSON |
| High | 9 | Unknown | Requires advisory JSON |

Until package paths are available, none of these findings may be dismissed as
development-only or unreachable. Conversely, dependency upgrades must not be
guessed from severity counts alone.

## Required triage data

For every critical/high advisory, capture:

- advisory identifier and URL;
- vulnerable package and installed version;
- dependency path from the root workspace;
- whether it is present in API runtime, web runtime, build-only or test tooling;
- exploit preconditions and whether FinVault uses the vulnerable feature;
- patched version;
- whether remediation is direct, transitive or breaking;
- compensating controls if immediate remediation is unsafe.

## Decision rules

1. Critical/high runtime findings block production release unless remediated or
   explicitly risk-accepted with evidence.
2. Build-only and development findings still require review but may have a
   different release priority.
3. Do not run `npm audit fix`, `npm audit fix --force` or `npm update`.
4. Do not change versions without an explicit, reviewable dependency task.
5. Re-run typecheck, tests, builds and Docker runtime checks after any approved
   dependency change.

## Next safe action

When registry access is healthy, capture production and full JSON reports into
a temporary directory outside the repository, then update this document with
package-level decisions. Do not commit the raw report until it has been checked
for environment-specific metadata.
