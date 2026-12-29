# 🤿 Divetracx vs OpenDiving

Both are open-source dive logs you can self-host. Both handle manual logging,
multiple cylinders, nitrox and trimix, computer profiles, equipment,
certifications, maps, open-format exports, and MCP access.

This page compares what each one ships today, based on the source revisions
listed under [Sources](#-sources), reviewed on December 27, 2026.

**Legend:** ✅ shipped · 🟡 partial · 🚧 planned · ❌ not found in the reviewed
code · 🚫 out of scope on purpose

## 🧭 Which one?

- **Divetracx:** you want DiveMate and Garmin synchronization, DiveMate
  write-back, buddy signatures, photo galleries, and a private
  single-owner logbook. More integrations are the direction.
- **OpenDiving:** you want a hosted option, more file formats, several
  accounts on one instance, separate recordings per computer, trips, or
  equipment service schedules.
- **No difference:** self-hosting, technical dive records, and AI access.
  Both have them. Neither web app works offline today.

## 🏠 Hosting and access

| | Divetracx | OpenDiving |
| --- | --- | --- |
| Hosted instance | ❌ Read-only public demo with sample data only | ✅ Run by the project, closed beta |
| Self-hosting | ✅ Docker Compose and a Helm chart | ✅ Docker Compose bundle |
| Accounts | 🟡 One owner, behind an authentication proxy such as Hodor | ✅ Many accounts, invitations, email, Google, and passkey sign-in |
| Stack | Bun, TanStack Start, React, PostgreSQL | Next.js, Python API and worker, PostgreSQL, Redis |
| Offline web app | 🚧 A goal; nothing shipped | ❌ Home-screen manifest only, no service worker or IndexedDB |
| Native app | ❌ | 🚧 iOS companion in development (offline editing, Bluetooth downloads); not reviewed here |
| Units | ❌ Metric only | ✅ Metric or imperial, set per dimension |
| License | MIT | AGPL-3.0 |

## 🔌 Imports, synchronization, and exports

| | Divetracx | OpenDiving |
| --- | --- | --- |
| DiveMate | ✅ `.ddb` backups, media, and certification cards from Google Drive; can publish an updated backup back | ❌ |
| Garmin | ✅ Connect login with MFA, FIT downloads, gear and certification sync, scheduled runs | 🟡 FIT files by upload or API; no account connector |
| File imports | 🟡 Subsurface `.ssrf` and `.xml` | ✅ DiveJSON, UDDF, Subsurface, FIT, Suunto app JSON, Suunto DM5 XML, Shearwater database and XML; mixed batches and ZIPs |
| Import flow | 🟡 Settings and CLI, checkpoints, unchanged-record detection, provenance, scheduled sync. No preview | ✅ Per-dive review of additions and changes, transactional apply, history. API clients can skip the review |
| Re-imports and manual edits | 🟡 Incremental runs never delete. A full import replaces only what that source produced. Edited values are kept and a changed source value is listed for a decision; tanks, buddies, gear, and profile are not protected. No preview | ✅ Matches existing records; changes are reviewed first unless the caller skips the review |
| Exports | ✅ DiveMate `.ddb`, Subsurface `.ssrf`, UDDF 3.2.3, CSV, Divetracx JSON | ✅ DiveJSON, UDDF, CSV |
| Backup and restore | ❌ The JSON export is not a full backup and cannot be re-imported | ✅ Re-importable archive with logbook data, drafts, original computer files, and images |
| API | 🟡 Export and import endpoints only; no documented API | ✅ REST with OpenAPI and account-scoped keys |
| MCP | 🟡 Private and stateless, per-tool switches, activity history. No OAuth: every client on the private endpoint can use every enabled tool | ✅ Opt-in, OAuth consent, per-connection permissions |
| Divetracx ↔ OpenDiving sync | ✅ Built-in connector, one-way or two-way; profiles only from OpenDiving so far, see the [roadmap](roadmap.md#-opendiving-sync) | ❌ |
| Integration architecture | 🟡 One model for imports and exports, static registry, shared run history and connection store. No plugin SDK | 🟡 Clients use the API; file readers live in the DiveJSON package |

## 📒 Logging a dive

| | Divetracx | OpenDiving |
| --- | --- | --- |
| Manual logging | ✅ Full editor, paper-logbook pressure groups and residual nitrogen time, schematic for dives without a profile | ✅ Editor, tags, several ordered sites per dive |
| Drafts | ❌ | ✅ Saved on the server; list, edit, discard, complete |
| Form presets | ❌ Equipment sets exist, but they are not form layouts | ✅ Presets choose the visible fields; recreational and technical defaults |
| Technical records | ✅ Several O₂/He mixes and gas roles; pressure, temperature, ceiling, NDL, TTS, CNS, nitrogen loading, and heart-rate samples; maximum ppO₂, OTU, gradient factors, computer events. Coverage depends on the source, and not every channel is charted | ✅ Several O₂/He mixes, gas roles, per-cylinder ppO₂ limits; profile channels including ppO₂ and gradient factor; MOD, END, and EAD calculations |
| Rebreathers | 🟡 Subsurface CCR files import and keep some values and events. No per-sample setpoint or oxygen-cell fields | 🟡 Recordings keep supported channels such as ppO₂. Full setpoint and cell coverage not confirmed |
| Several computers | 🟡 One merged dive with source history; no per-computer selector | ✅ Separate recording and original file per device, preferred order, selector |
| Merging split dives | ✅ Reconciles profiles, tanks, people, equipment, media, and source links | ✅ Combines dives, keeps their recordings, suggests nearby pieces |
| Duplicates and numbering | ✅ Data Verification flags likely duplicates by start time, site, duration, and depth; merge review; chronological renumbering | ✅ Number suggestions, bulk renumbering, merge suggestions that understand split recordings and freediving sessions |
| Weather, waves, tides | 🟡 Entered or imported conditions only | ✅ Optional Open-Meteo lookup that fills empty fields. Does not guess underwater currents |
| Statistics | ✅ Overview and statistics page: calendar activity, yearly counts, depth trends, SAC, decompression time, personal records | ✅ Home statistics, activity charts, SAC/RMV with per-tank gas use, consumption trends, year-in-review email |

## 🗺️ Sites, gear, people, and photos

| | Divetracx | OpenDiving |
| --- | --- | --- |
| Sites and maps | ✅ Personal catalog and map, coordinate picker, dive counts, deepest dive, last visit | ✅ Personal sites plus the shared OpenDiving Commons catalog, geographic search, aliases, notes, tags, proposals |
| Equipment | 🟡 Items and sets, usage history, purchase details, service dates, item photos | ✅ Items and sets, cylinder-to-gear links, service history, schedules by months, dives, or hours, reminders |
| People | ✅ Buddies with roles, their certifications and agency memberships | ✅ People with roles, account connections on the same instance, contacts |
| Certifications | ✅ Own certifications and memberships with card images | ✅ C-card images, expiry reminders |
| Credential sharing | 🟡 Generated diver-card image; choose certifications and whether to show insurance and emergency details. No links | ✅ Check-in links that expire after 24 hours and can be revoked |
| Dive signatures | ✅ Signature pad or imported image, a signer per signature, DiveMate signatures imported. 🚧 Signing from a buddy's device | ❌ |
| Trips and courses | ❌ | ✅ Trips with parts; courses linked to dives and certifications |
| Marine life | 🚫 No species catalogs or sightings | ✅ Species catalog, sightings, counts |
| Photos | ✅ Galleries on dives, sites, and equipment | 🟡 Computer files, c-card images, portraits, species images. No general gallery |
| Immich | 🚧 Planned and optional; not designed yet | ❌ |

Neither project verifies a certification with its agency.

## 🧱 Where Divetracx is heading

See the [roadmap](roadmap.md) for planned features, open ideas, and what is
out of scope.

## 📚 Sources

This is a source review. Nothing was tested on the hosted service or on
dive-computer hardware, and both projects keep changing. ❌ means the feature
was not found at these revisions:

- [Divetracx `84f594b`](https://github.com/michidk/divetracx/tree/84f594be1256cdeee6cee3dc952defb2c58bc703)
- [OpenDiving install `3cb9b36`](https://github.com/opendiving/opendiving/tree/3cb9b36c3a1e8c5a59c82ad661183862e329d10d)
- [OpenDiving web `498b363`](https://github.com/opendiving/opendiving-web/tree/498b363af049bdb6b9300734d28af2d32407f2d1)
- [OpenDiving API `2948245`](https://github.com/opendiving/opendiving-api/tree/2948245ee70ce6d85a62267bcc255ebb5996c458)

<details>
<summary>Files behind specific rows</summary>

**Divetracx**

- Schema: [schema.ts](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/db/schema.ts)
- Duplicates and numbering: [UI](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/routes/settings/data-verification/-components/data-verification-page.tsx), [algorithm](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/verification.ts), [tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/verification.test.ts)
- Merging: [tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/dives/merge.test.ts)
- Diver card: [renderer](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/profile/server/card.server.ts), [specification](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/specs/004-people-and-credentials/spec.md)
- Rebreathers: [Subsurface parser](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/subsurface/parser.ts), [tests](https://github.com/michidk/divetracx/blob/84f594be1256cdeee6cee3dc952defb2c58bc703/src/modules/subsurface/parser.test.ts)
- Signatures: [schema](src/db/schema.ts), [signatures section](src/routes/dives/$diveId/-components/signatures-section.tsx), [upload](src/modules/media/server/upload.server.ts), [DiveMate import](src/modules/divemate/server/apply-snapshot.server.ts)
- Integrations: [connector contract](src/modules/integrations/types.ts), [registry](src/modules/integrations/registry.server.ts), [import service](src/modules/integrations/server/import-service.server.ts)

**OpenDiving**

- Drafts: [API](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dive_drafts.py), [service](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_drafts.py), [UI](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/dives/dive-drafts-card.tsx)
- Form presets: [service](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_form_presets.py), [UI](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/dives/dive-form-preset-list.tsx)
- Units: [settings card](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/components/settings/units-card.tsx)
- Weather, waves, tides: [enrichment](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_conditions.py), [derivations](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/conditions_derivations.py), [API](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dive_conditions.py), [web client](https://github.com/opendiving/opendiving-web/blob/498b363af049bdb6b9300734d28af2d32407f2d1/src/lib/dive-conditions.ts)
- Duplicates and numbering: [merge candidates](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_merge_candidates.py), [numbering](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/dive_numbering.py)
- Sharing and service: [check-in links](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/checkin_links.py), [account-connect links](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/services/connect_links.py), [service schedules](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/schemas/gear_service.py)
- Recordings: [device-profile model](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/models/dive_profile.py)

</details>
