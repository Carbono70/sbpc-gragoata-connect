# Security and validation limitations

This is preparation for a source-code demonstration, not deployment. Review the original source in a controlled environment and keep production credentials and personal/operational data outside Git.

## Audit of the published source baseline

Baseline `2668e7c8cd434863608c74db56decd6cd3849e1e`: 1 reachable commits and 313 unique historical blobs reviewed. Plain-text and selected encoded-contact patterns were checked. A pattern scan does not prove absolute absence of secrets; historical blobs that were never reachable locally, external Lovable Git objects and backend data are outside its coverage.

Bun audit of the preserved recovery lockfile on 21 December 2026 reported **63 affected-version records corresponding to 53 distinct advisory URLs**. Distinct advisory severities: 3 critical, 24 high, 17 moderate and 9 low. These are database matches, not verified exploit paths or evidence of compromise.

Important reports include Vite's network-exposed development server, Windows process-spawning tools, shell-quote, Zod, DOMPurify and xlsx. The [SheetJS advisory](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6) states the historical npm package is unmaintained and certain workflows require an upstream update rather than a blind npm override. No dependency upgrade, audit fix, age-guard bypass or lock rewrite was performed; application remediation needs a separately tested candidate.

The snapshot remains useful for inspecting and documenting code produced, with this status disclosed. It must not be advertised as a hardened application or recommended for production installation. Keep it private until the owner reviews the release status and approves a source-only publication. Starting a server, processing arbitrary files or connecting a real backend needs additional remediation and authorization.

The source defaults to demonstration mode, and bulk fixed-account seed functions refuse execution. Do not reintroduce withheld staff identities/passwords. Some admin APIs still exist: backend access, RLS, authentication, notifications, storage and account policy require separate validation before operational use. No actual database, incident/patient record, microservice or notification endpoint was accessed for this audit.

## Functional validation recorded

The 17 December recovery validation installed the frozen lock with dependency scripts disabled, passed **four demonstration/publication-safety tests**, and compiled successfully with backend/production environment variables removed. No new application test run is claimed by this documentation-only preparation. Real authentication, storage, notifications, sensors and medical/event operation were not validated.

No new full-suite, cross-platform, sensor, field-accessibility, emergency-response or medical validation is claimed. Historical experiment totals retain their original date/scope. Old snapshot dependencies can remain visible as provenance only with their known status disclosed; remediation should create honest new commits rather than rewriting what was produced.

## Reporting and data boundary

Local audit logs/backups may contain personal paths or old test literals; they are not part of the intended public files. Do not publish them or paste secret values in issues. No new public vulnerability-report email is invented; use the repository owner's approved contact mechanism after visibility decisions.
