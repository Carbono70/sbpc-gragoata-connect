# SBPC Gragoatá Connect

Research and event-assistance software for campus navigation, accessibility support, transport coordination, questions, and demonstration emergency-request workflows. It combines participant/staff interfaces, administration, role-based access, QR entry points and notification source.

## Portfolio purpose and status

This repository is being prepared as a **source-code demonstration and provenance record** of the project developed by the owner. It lets reviewers inspect implementation, structure and documented work. The source is research/prototype material; it does not certify physical accessibility, navigation accuracy, emergency response or production readiness.

Canonical repository: https://github.com/Carbono70/sbpc-gragoata-connect. **Public source demonstration**, opened with the owner's explicit approval on 21 December 2026. Project license for original content: **MIT**, approved by the owner. **Copyright (c) 2026 Ricardo Campanha Carrano.** See [LICENSE](LICENSE), [COPYRIGHT](COPYRIGHT) and the [license decision](LICENSE_PROPOSAL.md). Third-party terms remain independent.

Recovered read-only from the original Lovable project at `a0cda4743f89d702d0242a6db22cfdc7ef38e595`. The original project and backend remain unchanged. The GitHub snapshot contains an index of 446 edit metadata records; native Git ancestry remains on Lovable and was not reconstructed.

## Implementation to inspect

- `src/routes/`, `src/components/`: participant, staff and administrative interfaces.
- `src/lib/`: request workflows, demonstration guard, notification logic and server functions.
- `src/integrations/supabase/`: environment-based clients and generated types.
- `drizzle/`, `supabase/migrations/`: selected schema source, delivery only.
- `docs/`: technical and historical operational documentation.
- `src/test/`, `test/`: inherited demonstration guards and recovery safety checks.

## Development and validation boundary

Use the selected source for review and provenance. A historical reproduction uses Bun 1.4.5, the preserved `bun.lock` and `bunfig.toml`, with dependency scripts disabled. The dependency audit now reports known advisories, so an operational development/deployment candidate needs a separate remediation pass before running a server or processing untrusted inputs.

No `.env` is provided. `.env.example` has blank fields for a separately configured development backend; do not connect to the original service. The migration sequence is intentionally incomplete because two data-bearing migrations were withheld. Some asset files contain platform metadata references and binary assets are absent. Source publication does not deploy an application, make a database public or activate real emergency/medical requests. The demonstration guard and bulk-account provisioning block must remain active.

The 17 December recovery validation installed the frozen lock with dependency scripts disabled, passed **four demonstration/publication-safety tests**, and compiled successfully with backend/production environment variables removed. No new application test run is claimed by this documentation-only preparation. Real authentication, storage, notifications, sensors and medical/event operation were not validated.

See [security and limitations](SECURITY_AND_LIMITATIONS.md) for the current dependency audit, data exclusions and unresolved issues. Successful selected tests/builds are not substitutes for complete operational validation.

## Authorship, licensing and release review

- [Authorship and provenance](AUTHORSHIP_AND_PROVENANCE.md): source commits, historical boundaries and preparation changes.
- [License proposal](LICENSE_PROPOSAL.md): proposed original-content license and suggested copyright attribution.
- [Third-party attributions](THIRD_PARTY_ATTRIBUTIONS.md): external components keep their own terms.
- [Public release checklist](PUBLIC_RELEASE_CHECKLIST.md): owner decisions and checks before visibility changes.

Real databases, participant/operator records, captures, recordings, field evidence, model weights, browser profiles and credentials remain outside the publication. Historical documentation may reference excluded local artifacts. Retain original source versions and do not infer a working runtime bundle from their presence in a source archive.
