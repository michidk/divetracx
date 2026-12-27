# Divetracx and OpenDiving: feature comparison

Both projects support manual logging, multiple cylinders, nitrox and trimix,
computer profiles, equipment, certifications, maps, open-format exports, and
MCP access. OpenDiving is not limited to basic recreational logging or to its
hosted instance. Its current implementation includes trips, species,
equipment servicing, and multi-computer recordings. Some are capabilities
Divetracx may develop differently; species tracking is outside Divetracx's
intended scope, rather than a feature it needs to catch up on.

The comparison below is based on the source revisions linked under
[Comparison sources](#comparison-sources), reviewed on December 27, 2026.
"Not implemented" means no corresponding feature was found in the reviewed
application, not that the project cannot add it. Roadmap items are identified
separately from implemented features. Planned features and deliberate
exclusions describe Divetracx's product direction, not behavior inferred from
missing code.

## Hosting, access, and offline use

| Area | Divetracx | OpenDiving |
| --- | --- | --- |
| Hosting | Self-hosted application, with Docker Compose and a Helm chart. The public demo is read-only sample data. | Project-operated hosted instance, documented as a closed beta, plus a complete self-hosted Docker Compose bundle. |
| Operating model | Owner-oriented private logbook behind an authentication proxy such as Hodor. No built-in account registration or invitation workflow. | Multi-account instance with invitations, registration controls, operator administration, email sign-in, Google sign-in, and passkeys. |
| Application stack | Bun, TanStack Start, React, and PostgreSQL. | Next.js web app, Python API and worker, PostgreSQL, and Redis. The install bundle includes optional Caddy and map-renderer services. |
| Offline browser use | Development goal. Offline reading, editing, and synchronization are not implemented. | The web app has a home-screen manifest, but explicitly ships without a service worker or IndexedDB. Installing it does not provide an offline logbook. |
| Native device downloads | No native companion or direct Bluetooth download workflow in this repository. Garmin downloads come through its cloud services. | The install README describes an in-development iOS companion with offline editing and Bluetooth downloads. It is not yet in the App Store; its implementation and hardware support were not audited for this comparison. |
| License | MIT. | AGPL-3.0. |

## Imports, synchronization, and portability

| Area | Divetracx | OpenDiving |
| --- | --- | --- |
| DiveMate | Imports `.ddb` backups, media, and certification cards from Google Drive. Can explicitly publish an updated DiveMate backup back to Drive. | No built-in DiveMate Google Drive synchronization workflow found in the reviewed web app or API. |
| Garmin | Connect-account login with MFA, FIT downloads, and Garmin Dive gear and certification synchronization. Supports scheduled incremental runs. | Accepts FIT files through file import and API uploads. No built-in Garmin account connector or scheduled Garmin cloud synchronization found in the reviewed web app or API. |
| Other file imports | Subsurface `.ssrf` and `.xml`. UDDF, CSV, and Divetracx JSON are currently export-only. | DiveJSON and full-export archives, UDDF, Subsurface, FIT, Suunto app JSON, Suunto DM5 XML, and Shearwater database and XML exports, including mixed-file batches and ZIPs. |
| Import workflow | Settings and CLI imports, source checkpoints, unchanged-record detection, source provenance, and scheduled DiveMate and Garmin synchronization. Incremental runs do not delete records missing upstream. | Server-held upload, per-dive review of additions and changes, transactional apply, and import history. API clients can instead request immediate import without a review. |
| Integration architecture | Shared import connector contract, static registry, and common import service today. A broader architecture for many integrations and non-import providers is still an open design task. | External clients integrate through REST/OpenAPI and scoped keys; file readers live in the DiveJSON package. |
| Replacement and edits | A full import replaces source-produced records across integrations and resets all source checkpoints. Changed source-produced fields can overwrite manual edits; populated manual or merely matched records are preserved during enrichment. | Reviews proposed changes before applying a staged import, unless the caller chooses immediate import. Matches existing records rather than treating an import as a whole-logbook replacement. |
| Export and restore | DiveMate `.ddb`, Subsurface `.ssrf`, UDDF 3.2.3, CSV, and versioned Divetracx JSON. JSON is not a full database backup or a currently supported restore input. | DiveJSON, UDDF, CSV, and a re-importable archive containing logbook data, drafts, original computer files, c-card images, and profile images. |
| Integration interface | Private, stateless MCP with per-tool switches and activity history. Every client allowed onto that private endpoint can use every enabled tool; no MCP OAuth. | Documented REST API and OpenAPI schema, account-scoped API keys, and opt-in MCP with OAuth consent and per-connection permissions. |

## Dive records and day-to-day features

| Area | Divetracx | OpenDiving |
| --- | --- | --- |
| Manual logging | Full dive editor, paper-logbook pressure groups and residual nitrogen time, and a schematic for dives without a recorded profile. | Manual dive editor, reusable form presets, drafts, tags, and multiple ordered sites on one dive. |
| Technical records | Multiple O₂/He mixes and gas roles; pressure, temperature, ceiling, NDL, TTS, CNS, nitrogen loading, and heart-rate samples; maximum ppO₂, OTU and gradient-factor summaries, and computer events where imported. Import coverage varies by source; these are not all charted channels. | Multiple O₂/He mixes, gas roles and per-cylinder ppO₂ limits; device profile channels including ppO₂ and gradient factor; gas-name, MOD, END, and EAD calculations. Technical diving is already supported. |
| Multiple computers | One canonical dive and profile data with source-contribution history. No separate per-computer recording selector. | Separate recordings and original files per device, a preferred-computer order, and a recording selector for profiles. |
| Merging split dives | Merge flow reconciles profiles, tanks, people, equipment, media, and source links. | Merge flow combines split dives and retains their recordings; nearby pieces can be suggested for merging. |
| Statistics | Overview and dedicated statistics page with calendar activity, yearly counts, depth trends, SAC summaries, decompression time, and personal records. | Home statistics, day/month/year activity charts, SAC/RMV with per-tank gas-use breakdowns, consumption trends, and a year-in-review email. |
| Sites and maps | Personal site catalog and map, coordinate picker, dive counts, deepest dive, and last visit. | Personal sites plus the shared OpenDiving Commons catalog, geographic search, aliases, personal notes and tags, site statistics, and site proposals. |
| Equipment | Items and sets, usage history, purchase details, service dates, and item photos. | Items and sets, cylinder-to-gear links, service history, schedules based on months/dives/hours, and due-soon and email reminders. |
| People and credentials | Buddies with roles, buddy certifications and agency memberships, own certifications and memberships, and a shareable diver card. | People with roles, same-instance account connections, contacts, courses linked to dives and certifications, c-card images, and expiry reminders. |
| Dive-verification signatures | DiveMate signature images are imported and shown separately from photos. A native workflow for collecting new signatures is planned. | No dive-verification signature or signing workflow found in the reviewed dive models, API, or web UI. |
| Trips and courses | Dedicated trip and course records are not implemented. | Trips and trip parts, plus training courses linked to dives and certifications. |
| Marine life | Deliberately out of scope. Species catalogs and sighting tracking are not planned. | Species sightings and counts, plus a species catalog. |
| Photos and check-in | Photo galleries on dives, sites, and equipment, plus certification images. | Computer-file attachments, c-card images, profile portraits, and species images. A general dive/site/gear photo gallery was not found. Dive-shop check-in details and revocable sharing links are implemented. |
| Immich and external photo services | Immich integration is planned; linking and synchronization architecture are not implemented or finalized. | No Immich photo connector found in the reviewed web app or API. |

Choose Divetracx for its integration-first direction and the existing
DiveMate and Garmin synchronization, DiveMate write-back, signature-image
preservation, photo galleries, and private owner-operated workflow. The aim
is more integrations, not a feature-for-feature copy of OpenDiving. Immich
and a native signing workflow are planned; the architecture for a larger
integration ecosystem is still open. Choose OpenDiving when its hosted option, broader
file-import coverage, multi-account operation, recording model, or trip and
equipment-service features fit better. Self-hosting, technical dive records,
and AI access alone do not distinguish the projects. Offline mode remains a
Divetracx priority, not an advantage the current web application can deliver.

## Further findings from the workflow review

These are additional distinctions, not a feature-parity checklist. A stored
field, an import fixture, and a complete user workflow are different levels
of support. In particular, accepting a CCR source file does not establish a
complete rebreather logbook.

| Area | Divetracx | OpenDiving |
| --- | --- | --- |
| Unfinished dives | Manual dive editing is implemented. No separate persistent draft workflow was found in the reviewed routes and schema. | Persistent drafts can be listed, edited, discarded, and completed through the web workflow and API. Server-side drafts do not by themselves establish offline browser support. |
| Reusable logging layouts | No user-managed dive-form preset workflow found. Equipment sets are reusable equipment selections, not form presets. | Saved form presets control visible fields; built-in defaults include recreational and technical layouts. A technical preset is a UI convenience, not a decompression planner. |
| Display and entry units | The reviewed application uses metric fields and formatting; no owner-selectable metric/imperial settings workflow found. | Metric/imperial defaults plus per-dimension overrides for depth, pressure, gas volume, weight, and temperature. Stored values and exports remain metric. |
| Weather, waves, and tides | Manual/imported conditions, site coordinates, altitude, and water type. No external conditions-enrichment workflow found. | Optional Open-Meteo-backed historical surface conditions, weather/marine lookup endpoints, and web conditions UI. Background filling applies to empty air-temperature, weather, and waves fields and tracks fetched values. Local underwater currents are explicitly not inferred. |
| Duplicate detection and numbering | Data Verification explains likely/possible duplicates using start time, site, duration, and depth; offers merge review and explicit chronological renumbering with a prior-dive count. These are heuristics, not certified data validation. | Number suggestions, numbering summaries, explicit bulk renumbering, and recording-aware merge suggestions. Merge matching accounts for split recordings and overlapping profiles, with special treatment of freediving sessions. The algorithms are not equivalent. |
| Credential sharing and privacy | Generated diver-card image with selected certifications and independent insurance/emergency-detail visibility controls. This is not a revocable, expiring credential-sharing service or an agency verification. | Check-in links expire after 24 hours and can be revoked; selected certification fronts can be shared. Account-connect links are a separate people-linking workflow, not dive signatures. Neither sharing mechanism alone proves an agency credential is valid. |
| Rebreather fidelity | Subsurface CCR fixtures are accepted and some technical values and events are preserved. No dedicated per-sample setpoint and individual oxygen-cell fields were found in the canonical sample schema. Full CCR fidelity is not established by that fixture. | Independent device recordings preserve supported channels such as ppO₂. This review does not establish complete rebreather/setpoint/oxygen-cell fidelity across devices or imports. Do not equate technical-gas support with complete CCR support. |

### Evidence for the additional findings

Divetracx evidence at the pinned revision below:

- [Canonical schema](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/db/schema.ts): conditions, equipment lifecycle, credential visibility, profile fields, and source records.
- [Data Verification UI](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/routes/settings/data-verification/-components/data-verification-page.tsx), [candidate algorithm](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/verification.ts), and [tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/verification.test.ts): explicit repair actions and heuristic duplicate detection.
- [Merge behavior tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/merge.test.ts): real time gaps, UTC offsets, conflict precedence, overlapping-profile rejection, tanks, and aggregate calculations.
- [Card renderer](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/profile/server/card.server.ts) and [people/credentials specification](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/specs/004-people-and-credentials/spec.md): generated card, visibility options, and current owner-scoping limitations. Do not describe this as a multi-user credential wallet.
- [Subsurface parser](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/subsurface/parser.ts) and [parser tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/subsurface/parser.test.ts): accepted CCR fixture versus fields actually mapped.

OpenDiving API evidence at `2948245` and web evidence at `498b363`:

- [Draft API](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dive_drafts.py), [draft service](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_drafts.py), and [draft UI](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/dives/dive-drafts-card.tsx).
- [Preset service/defaults](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_form_presets.py) and [preset UI](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/dives/dive-form-preset-list.tsx).
- [Unit settings](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/settings/units-card.tsx): independent dimensions and storage/display distinction.
- [Conditions enrichment](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_conditions.py), [tide and weather derivations](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/conditions_derivations.py), [lookup API](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dive_conditions.py), and [web client](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/lib/dive-conditions.ts).
- [Merge candidates](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_merge_candidates.py) and [numbering service](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_numbering.py).
- [Check-in links](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/checkin_links.py), [account-connect links](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/connect_links.py), and [service schedules](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/schemas/gear_service.py).
- [Device-profile model](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/models/dive_profile.py): independently sampled channels, recording time axis, and source/parser provenance. Recorded decompression readings are not a newly calculated dive plan.

## What this suggests for Divetracx

### Agreed product direction

- Owner-operated self-hosting and portable data.
- Offline access and logging as a development goal.
- Deep integrations as a core feature; scalable connector architecture remains open.
- Optional Immich photo integration, with linking, sync, and storage still undecided.
- Preserve imported dive signatures and add native signature capture.
- Support advanced and technical divers without losing source detail.
- No marine-life catalogs or sightings. Trips and courses are not implemented,
  but have not been declared excluded.

### Additional candidates, not an approved roadmap

1. **Trustworthy multi-source synchronization.** Preview changed fields, retain
   provenance, explicitly resolve conflicting edits, and make full-import scope
   clear. Preserving manual changes matters more than adding another connector.
2. **An integration foundation with different provider roles.** Separate file
   converters, account-sync connectors, photo providers, and device transports.
   Reuse configuration, credentials, capabilities, jobs, retries, checkpoints,
   and diagnostics where appropriate, rather than forcing everything through
   the existing import interface. This is a design proposal, not a plugin SDK.
3. **Offline drafts with deliberate reconciliation.** Define what remains
   available offline: dive editing, credentials, photos, and signature capture.
   Specify conflict handling and upload retries before calling the app offline.
   Server drafts alone are useful, but do not solve this requirement.
4. **Round-trip backup and restore.** Distinguish an exchange-format export
   from a restorable backup of the database, media, source links, and original
   recordings. Add a verified recovery path rather than implying JSON export
   already provides one.
5. **Explicit technical-fidelity coverage.** Document supported fields per
   importer; consider separate computer recordings and preserved source files.
   Evaluate CCR setpoints, individual oxygen-cell readings, bailout/gas roles,
   and sensor gaps before claiming full rebreather support. Do not reconstruct
   device decompression obligations from incomplete logbook information.
6. **Equipment service workflows.** Build on existing purchase, serial,
   retirement, and service-due data with service history and usage-based
   reminders. Do not describe the current service-date field as that workflow.
7. **Selective, revocable credential sharing.** Improve on the generated card
   with explicit field selection and expiring/revocable links if desired;
   protect insurance and emergency data. This remains separate from signatures
   and official certification verification.
8. **Efficient logging and units.** Reusable logging presets and per-dimension
   unit preferences can help technical divers without broadening the product
   into a social or marine-life application.
9. **Optional environmental context.** Weather/tide providers could exercise
   the integration architecture, but must label estimates and provenance,
   preserve user observations, and never imply local underwater conditions or
   suitability for diving. OpenDiving already provides substantial context
   enrichment, so this is not a unique differentiator.

Suggested order: synchronization trust and integration architecture first,
then offline workflows and tested recovery. The remaining candidates need
product decisions; their presence here does not commit Divetracx to them.

## Comparison sources

This is a source review, not a test of the hosted service or of dive-computer
hardware. OpenDiving's install documentation and application repositories can
advance independently. The reviewed revisions are:

- [Divetracx `84f594b`](https://github.com/michidk/divetracx/tree/84f594be1256cdeee6cee3dc952defb2c58bc703): canonical schema, import contracts and registry, import and export services, signature import and rendering, route UI, and as-built specifications.
- [OpenDiving install `3cb9b36`](https://github.com/opendiving/opendiving/tree/3cb9b36c3a1e8c5a59c82ad661183862e329d10d): feature and deployment documentation, Compose services, API-access guide, and iOS roadmap.
- [OpenDiving web `498b363`](https://github.com/opendiving/opendiving-web/tree/498b363af049bdb6b9300734d28af2d32407f2d1): route UI, gas calculations, recording selection, statistics client, and web manifest.
- [OpenDiving API `2948245`](https://github.com/opendiving/opendiving-api/tree/2948245ee70ce6d85a62267bcc255ebb5996c458): models and routes for recordings, imports, exports, courses, service schedules, check-in, and authorization.

Signature support is visible in the [DiveMate parser](src/modules/divemate/parser.ts),
its [signature fixture assertion](src/modules/divemate/parser.test.ts), the
[picture-kind schema](src/db/schema.ts), and the
[dive detail page](src/routes/dives/$diveId/-components/dive-page.tsx).
The existing integration foundation is defined by the
[connector contract](src/modules/integrations/types.ts),
[static registry](src/modules/integrations/registry.server.ts), and
[shared import service](src/modules/integrations/server/import-service.server.ts).
