# Source recovery and history boundaries

Source project: https://lovable.dev/projects/c997be5e-7369-4fba-81e3-5a759177a0a2

Pinned source commit: `a0cda4743f89d702d0242a6db22cfdc7ef38e595`.

Recovery used read-only calls pinned to that revision. The original project, backend, source history, deployment, and visibility were not modified. No native Git objects or parent graph were exposed by the connector. This private repository therefore begins with a new, sanitized snapshot; the source SHA is a provenance reference, not a claimed Git ancestor.

All 446 edit records returned through pagination were indexed as commit SHAs, timestamps, types, and statuses. Free-text edit comments were intentionally omitted to avoid publishing operational remarks or personal identifiers. The full original history remains in Lovable; the index is not a substitute for a native read-only Git export if complete historical ancestry is needed later.

The source inventory contained 318 files. The original environment file, platform planning/metadata, original Supabase deployment configuration, and five binary assets were not copied. Two SQL migrations with identifying operational data were withheld. Staff rosters, fixed QR accounts, fixed passwords, and repeated references were removed or disabled only in the recovered copy. Local evidence records hashes and categories, never the removed identifying values or credentials.

The original `bun.lock` and package-age policy are preserved. A test script and Bun compatibility preload were added without adding dependencies or weakening the release-age guard. Existing delivery-only migrations must not be run automatically or against the original service.

No database dump, service-data export, credential rotation, deploy, GitHub/Lovable connection, force push, or replacement of source history was performed.
