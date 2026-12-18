# SBPC Gragoatá Connect

An event assistance web application for campus navigation, accessibility support, transport coordination, public questions, and emergency-request workflows. The source also includes administrative interfaces, role-based access, QR entry points, notifications, and operational documentation.

The recovered version is in **demonstration mode by default**: public submission and service activation are disabled. Source publication is not a live emergency, medical, accessibility, or transport service.

Stack: React, TypeScript, TanStack Start/Router, Vite, Tailwind CSS, Supabase, Leaflet, web push, and Bun. This is a sanitized private source recovery, not a production database export or a standalone deployment of the original service.

## Development

Use a Bun version compatible with the preserved `bun.lock` and `bunfig.toml`:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test
bun run build
bun run dev
```

The existing package-age guard and its original exceptions are preserved; no exception was added. Development and server flows require a separately configured backend. Copy `.env.example` to an ignored `.env` and supply only credentials for an independent development environment. Browser configuration uses publishable keys; privileged service-role credentials must stay server-only and must never receive a `VITE_` prefix.

Do not connect this copy to the original backend or run migrations automatically. Two historical migrations containing identifying operational data were omitted. Schema and RLS code in this source snapshot do not constitute a validated, complete backend installation sequence.

The source uses platform-specific asset metadata and five binary public assets that the connector did not export as text. The pointers are preserved for provenance, but a standalone deployment needs a separate, approved asset export and validation. No placeholder images were invented.

## Publication safety changes

- The original `.env` was not read or copied.
- Embedded staff rosters and contact lists were removed from the recovery copy; the operational source remains unchanged on Lovable.
- Fixed account/password tables and related UI password references were removed. Bulk demo/test/QR account provisioning now rejects requests in this publication copy; ordinary administrative APIs still require their existing authentication and a separate configured backend.
- Operational e-mails were replaced with reserved examples where needed. Synthetic, explicitly tagged demonstration generators are distinct from real records.
- No database, user record, patient/incident record, child photograph, capture bucket, or notification service was queried during recovery.

## Validation of this recovery

With Bun 1.4.5, installation using the original frozen lockfile succeeded with lifecycle scripts disabled. Four tests passed: the three inherited demonstration-guard cases and the publication account-safety case. The production build completed with production/backend environment variables removed.

The bundler reports warnings about ignored client directives in third-party SSR bundles. These are recorded limitations; successful compilation is not end-to-end validation of authentication, storage, notifications, assets, account management, or live event/medical workflows. No production backend was exercised.

## Layout

- `src/routes/`, `src/components/`: participant, staff, and administrative interfaces.
- `src/lib/`: request workflows, demonstration guard, notification logic, and server functions.
- `src/integrations/supabase/`: environment-based client/server integration and generated types.
- `drizzle/`, `supabase/migrations/`: selected schema/migration source, delivery only.
- `docs/`: technical and operational guides.
- `src/test/`: demonstration-mode and publication-safety checks.

## Provenance and rights

Canonical private repository: https://github.com/Carbono70/sbpc-gragoata-connect

Source: [SBPC Gragoatá Connect on Lovable](https://lovable.dev/projects/c997be5e-7369-4fba-81e3-5a759177a0a2), pinned at `a0cda4743f89d702d0242a6db22cfdc7ef38e595`.

The original code, history, publication, and visibility remain unchanged. The connector does not export native Git history; this repository starts with a new sanitized snapshot. `LOVABLE_HISTORY.json` preserves the 446 exposed edit records as SHAs/dates/types, with free-text comments omitted for privacy. It is not a reconstruction of Git ancestry. See [PROVENANCE.md](PROVENANCE.md).

The owner authorized private hosting of all contents. No new license, public release, deployment, service connection, or distribution of personal/operational records is authorized. Third-party obligations remain applicable. See [PUBLICATION_SCOPE.md](PUBLICATION_SCOPE.md).
