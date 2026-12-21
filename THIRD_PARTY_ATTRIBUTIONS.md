# Third-party attribution and source boundaries

Prepared 21 December 2026. Project license and attribution were approved on 21 December 2026; see [the decision record](LICENSE_PROPOSAL.md), [LICENSE](LICENSE) and [COPYRIGHT](COPYRIGHT). Upstream code, software packages, fonts, models and assets retain their own terms.

**86 directly declared package manifests** were inspected in the installed recovery environment. This is metadata review of the recovery versions, not a transitive redistribution certification.

| Component | Terms / evidence | Boundary |
|---|---|---|
| react-leaflet 5.0.0 | **Hippocratic-2.1**, Paul Le Cam and contributors; [exact upstream terms](https://raw.githubusercontent.com/PaulLeCam/react-leaflet/v5.0.0/LICENSE.md) | Retain copyright and complete license when distributing the component; the proposed MIT applies only to original project content |
| web-push 3.6.7 | MPL-2.0; Marco Castelluccio; [versioned notice](https://raw.githubusercontent.com/web-push-libs/web-push/v3.6.7/LICENSE) | File-level third-party terms remain; no modifications to this dependency are claimed |
| OpenDyslexic / Fontsource | Installed metadata OFL-1.1 | Preserve font license and reserved-name obligations; no blanket MIT claim over typography |
| JSZip 3.10.1 | `MIT OR GPL-3.0-or-later` in upstream metadata | MIT is an offered alternative for this dependency; preserve its notice, not an invented relicensing |
| React, TanStack, Radix, Supabase JS, Leaflet, jsPDF/html2pdf, xlsx, Zod and tooling | Metadata includes MIT, Apache-2.0, BSD-2-Clause, ISC and Unlicense | Dependencies are separately installed, not vendored source in this export. Package license and security are different questions |
| Lovable-origin platform/assets | Provenance documented; several binary assets absent and asset metadata pointers retained | Platform metadata does not independently grant rights over photographs, logos or institution-owned assets |

The proposed MIT does not make Hippocratic-licensed software OSI-compliant or cancel its conditions. To advertise an entirely conventional open-source dependency stack, review/replace restricted components separately; no version pin or dependency declaration was silently changed. A future binary/web bundle must include all required notices of the components actually bundled.

The owner's statement authorizing the selected contents is the basis used for this preparation. This inventory does not erase other contributors' ownership, grant institutional endorsement, or authorize publishing databases, private media or excluded model weights. Source authorship/provenance and a deployable product's license compliance are related but different review scopes.
