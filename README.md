<!-- markdownlint-disable MD033 -->
<h1 align="center">
  <img src="public/favicon.svg" alt="" width="64" height="64"><br>
  Divetracx
</h1>

<p align="center">
  <strong>The self-hosted dive log you actually own.</strong><br>
  Import from DiveMate and Garmin, log by hand, export anywhere. Keep every
  dive on your own infrastructure.
</p>

<p align="center">
  <a href="https://michidk.github.io/divetracx/"><b>Live demo</b></a>
  &nbsp;·&nbsp;
  <a href="#-getting-dives-in">Import</a>
  &nbsp;·&nbsp;
  <a href="#-getting-dives-out">Export</a>
  &nbsp;·&nbsp;
  <a href="#-quick-start">Quick start</a>
  &nbsp;·&nbsp;
  <a href="#-documentation">Documentation</a>
</p>

<p align="center">
<a href="https://github.com/michidk/divetracx/actions/workflows/ci.yml">
<img alt="Checks and Build" src="https://github.com/michidk/divetracx/actions/workflows/ci.yml/badge.svg"></a>
<a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
<a href="https://bun.sh/"><img alt="Bun 1.4" src="https://img.shields.io/badge/bun-1.4-f9f1e1.svg?logo=bun&logoColor=black"></a>
</p>

---

> [!TIP]
> **Try it in ten seconds.** The
> [read-only demo](https://michidk.github.io/divetracx/) runs entirely from seven
> anonymized sample dives with complete profiles — no account, no database,
> nothing to install.

<img src=".github/images/overview.webp" alt="Divetracx overview with logbook statistics and recent dives" width="800">

## 🤿 What it is

Divetracx is a self-hosted home for your dives, sites, buddies, equipment,
cylinders, gases, profiles, pictures, and certifications.

Dive computers, phone apps, and exchange formats each keep their own copy of
your dives, with their own schemas and their own gaps. Divetracx pulls them
together into **one canonical logbook**: run a full historical import once,
then let incremental syncs pick up new dives — or skip the import entirely and
log dives straight from the UI. Either way the data lives on your own
PostgreSQL and storage, and you can export it again in the format of your
choice.

## Project direction

> [!TIP]
> **Looking for a simple, hosted dive log?** We recommend
> [OpenDiving](https://opendiving.app) if you want to log dives without running
> your own infrastructure.

OpenDiving and Divetracx serve different needs.
Choose Divetracx if you want to self-host your logbook and need deep
integrations and detailed records for advanced or technical diving.
Those needs are not exclusive to Divetracx: OpenDiving also supports
self-hosting and technical diving. The comparison below describes the
differences in their current workflows.

Divetracx's development priorities are:

- Integrations as a core product feature, connecting dive computers, existing
  logbooks, and self-hosted services through reliable synchronization and
  portable data.
- Self-hosting and ownership of your data, storage, and deployment.
- Offline mode for access to your logbook and dive logging without an
  internet connection, including on boats and at remote dive sites.
- Detailed records for advanced and technical divers, including multiple
  cylinders, gas mixes, decompression profiles, and computer events.
- Dive-verification signatures: buddies sign a dive in Divetracx, and
  signatures imported from DiveMate are kept.

These priorities guide development, not a promise that every capability is
already available. Self-hosting and the integrations described below exist
today. Offline mode is a development goal, not a currently supported feature.

### Integration-first roadmap and scope

Integrations are not limited to one-time migrations. The aim is to connect
the tools a diver already uses, including services outside dive logging.
Today, DiveMate, Garmin, and Subsurface share an import connector contract,
a static registry, and an import service with capability checks, entity
selection, checkpoints, run history, and source provenance.

That is an existing foundation, not a finished architecture for a large
integration ecosystem. The architecture for many integrations, including
photo providers and other workflows beyond imports, remains to be designed.
There is no public plugin SDK or dynamic plugin-loading system today.

- **Immich photo integration is planned.** Connect photos managed in a
  self-hosted Immich instance to the logbook. Asset linking, synchronization,
  and storage behavior still need a design; no Immich connector exists yet.
  Immich will not be mandatory for core logbook use.
- **OpenDiving sync is built in.** It keeps a Divetracx logbook and an
  OpenDiving account in step through the OpenDiving API: dives, sites,
  buddies, certifications, equipment, and equipment sets. DiveJSON files and
  sending profiles to OpenDiving are still open.
- **Buddies sign dives on the dive page.** They draw on a signature pad on the
  same device, or you import a photo or scan of a signed logbook page. Each
  signature records who signed and when, and is kept apart from photos.
  DiveMate signatures are imported without a signer, because DiveMate never
  recorded one; pick it afterwards. Signing from a buddy's own device and
  cropping imported images are not built yet.
- **Marine-life tracking is deliberately out of scope.** Species catalogs,
  sighting counts, and biodiversity features are not planned. Their absence
  is a scope decision, not a backlog to copy from another logbook.

See the [roadmap](roadmap.md) for everything planned and under consideration.

### How it compares with OpenDiving

Both projects support self-hosting, technical dive records, imports, exports,
and MCP access. Divetracx focuses on an owner-operated logbook and ongoing
integrations; OpenDiving also offers hosted operation, multi-account access,
a broader file-import workflow, and separate computer recordings.

See [the detailed feature comparison](comparison.md) for implemented workflows,
source evidence, intentional exclusions, and proposed next steps. Offline
operation and Immich integration are Divetracx goals, not shipped advantages.

## ✨ Why Divetracx

- 🔌 **Integrations are a core feature.** DiveMate, Garmin, and Subsurface
  connect through a shared import foundation today, and OpenDiving syncs
  both ways. More integrations,
  including Immich for photos, are planned; the architecture for a larger
  ecosystem is still being designed.
- 📥 **Import from multiple sources.** DiveMate `.ddb` backups (with photos and
  certification cards) and Garmin dive computers via the official FIT SDK.
- 🔁 **Reliable ongoing sync.** Full imports are manual, validated, and
  transactional. Incremental imports skip unchanged records and never delete a
  dive just because it disappeared from a later feed.
- ✍️ **Log anything by hand.** Dives, tanks, sites, buddies, gear, and
  certifications have full editors in the UI. No dive computer required —
  manual dives take paper-logbook fields (pressure groups, surface interval,
  safety stop, residual nitrogen time) and render a logbook-style schematic
  instead of an empty profile chart.
- 🧩 **One canonical record.** Different source schemas map into one durable
  model with full provenance. Vendor IDs and raw payloads stay in a separate
  integration layer. A value you edit on an imported record is kept by later
  imports; when the source changes that same value, both are listed under
  **Settings → Integrations** for you to choose. This covers a record's own
  values, not a dive's tanks, buddies, gear, or profile.
- 📈 **Complete dive detail.** Profiles, tanks, gases, pressure, temperature,
  decompression ceiling, ppO₂, notes, ratings, and media in one place.
- ✍️ **Dive signatures.** Buddies sign on a signature pad or by importing a
  signed logbook page, and each signature shows who signed. DiveMate signatures
  come across too.
- 🗺️ **Maps and statistics.** Interactive profiles, a site map with a
  click-to-pin coordinate picker, calendar activity, trends, personal records,
  and aggregate statistics.
- 📤 **Your data, portable.** Export to DiveMate `.ddb`, Subsurface `.ssrf`,
  UDDF 3.2.3, CSV, or versioned Divetracx JSON at any time.
- 🤖 **Ask your agent.** An optional private MCP endpoint with
  owner-controlled read, write, and delete tools
  lets your own AI tools search dives, load details, list sites, and read
  statistics.
- 🔒 **Yours, end to end.** Self-hosted on your own PostgreSQL and your own
  storage, behind your own auth proxy. No accounts, no telemetry, no upsell.
- 🚀 **Deploys in one command.** Docker Compose for a home server, a Helm chart
  for a cluster.

## 📥 Getting dives in

Three import sources are supported today. All are run from
**Settings → Integrations** and from the command line; DiveMate and Garmin can
also run on a schedule. Every run lands in **Run history**, which reports discovered,
new, changed, unchanged, and failed source records, and lists exports as well.

| Source | Full import | Incremental sync | What comes across | How it connects |
| --- | :---: | :---: | --- | --- |
| **DiveMate** `.ddb` | ✅ | ✅ | Dives, profiles, tanks, sites, buddies, equipment, equipment sets, certifications with card images, shops, dive types, diver profile, pictures | Reads `DiveMate.ddb` plus its `Media` and `Cards` files from a Google Drive folder via a service account |
| **Garmin** dive computers | ✅ | ✅ | Dives, profiles, tanks, gases; gear and certifications from the Garmin Dive app | Divetracx signs in with your account (MFA supported), pulls FIT activities from Garmin Connect, and reads gear from the Garmin Dive service |
| **Subsurface** `.ssrf` / `.xml` | — | ✅ | Dives, profiles, cylinders, gas changes, sites with GPS, buddies and dive guides, weights, tags | Upload a logbook file from the browser or the CLI |

> [!NOTE]
> **Not yet supported:** importing UDDF, CSV, or Divetracx JSON. Those three
> formats are export-only for now. If your dives live elsewhere, log them by
> hand, or export them from [Subsurface](https://subsurface-divelog.org/) —
> which reads most dive computers and logbook formats — and upload that file.

**Full** and **incremental** mean different things:

- A **full import** is a deliberate, manual operation. It re-reads the whole
  source, validates it, and applies the result in a single transaction. It is
  destructive by design for records that source previously produced, but it
  never touches dives you created by hand, dives that only matched an imported
  profile, records another integration produced, or sites, buddies, and gear a
  surviving dive still uses.
- An **incremental import** is safe to run as often as you like. It compares
  stable source identities and content hashes, applies only new or changed
  records, never deletes anything, and leaves values you edited as they are.

Each integration card has a **What to sync** list where you can switch off the
kinds of data you don't want brought across — say, certifications from DiveMate
while you keep its dives. Everything is on by default. A switched-off kind is
left out of later imports but nothing already imported is removed, and dives
keep pointing at sites, people, and gear that came across earlier. Some kinds
are tied together and the list says so: profiles and tanks belong to dives, gear
sets are made of gear, and a Garmin activity or Subsurface dive is the thing its
profile and people are read from, so those dives are always on. Switching an
entity back on imports its records as new.

<details>
<summary><b>DiveMate details</b></summary>

Configure `DIVEMATE_GOOGLE_DRIVE_FOLDER_ID` and `GOOGLE_APPLICATION_CREDENTIALS`
for a service account with read access to the Drive folder holding your
backup. The importer uses SQLite row IDs and content hashes for idempotent
incremental detection. Images are copied to configured storage with immutable
originals and generated WebP thumbnails.

DiveMate buddy IDs import as buddies. Its legacy free-text `Divemaster` value
imports as a linked person with the Divemaster role. Divetracx exports
Divemaster, Instructor, and Guide assignments back into that field with role
labels, so those richer assignments survive a Divetracx → DiveMate → Divetracx
round trip.

```bash
bun run sync:divemate                              # incremental, from the CLI
bun run import:incremental --integration=divemate  # same thing, generic entry point
```

</details>

<details>
<summary><b>Garmin details</b></summary>

Garmin Connect runs directly in Divetracx’s server process. Connect your Garmin
account once from **Settings → Integrations**; MFA is supported. Passwords and
verification codes are used only for the login, while the resulting OAuth tokens
are retained in Divetracx’s server-only database for later imports.

Dives are listed through the Garmin Dive service (the backend of the Garmin Dive
app), so dives you logged by hand in the app come across too, and each dive’s
original FIT file is downloaded for everything the computer recorded: the
depth, temperature, and ceiling profile with remaining no-deco limit, time to
surface, CNS and nitrogen loading per sample; gases with their planned role
(bottom, deco, travel); the decompression model and gradient factors; CNS and
OTU totals; fresh or salt water; every alert and gas switch as a timeline of
computer events; the recording device with serial and firmware; and — when the
watch recorded it — heart rate. Wrist heart rate underwater is off by default on
Descent computers; enable it in the watch’s dive settings if you want it in
your profiles.

A dive read from more than one source shows all of them under **Recorded by**
on its page, with what each contributed. No source is treated as primary: each
one fills in whatever the dive did not have yet.

Activities are reconciled against existing log entries by start time within
45 minutes, so a computer-recorded profile attaches to the dive you already
logged instead of creating a duplicate.

Gear and certifications you keep in the **Garmin Dive** app come across too.
They live in a separate, undocumented Garmin service (the one the Dive app
talks to), which Divetracx reaches by exchanging the stored Connect token for a
Dive-scoped one — no second login. Gear brings brand, model, serial number,
purchase date, price and shop, weight, retirement, and the next service date;
Garmin stores certifications as a kind of gear, so those arrive with name and
date only. Both are matched to existing gear and certifications by name before
anything new is created, so a DiveMate import of the same item is enriched, not
duplicated. Because this API is unofficial, a failure there is recorded in the
run's diagnostics and never blocks the dive import. Switch either off under
**What to sync** to skip the Dive service entirely.

The **Probe Dive API** button under the Garmin account exercises those endpoints
read-only and shows what each returned, which is useful when Garmin changes
something.

```bash
bun run import:incremental --integration=garmin
```

</details>

<details>
<summary><b>Subsurface details</b></summary>

Divetracx reads the native Subsurface XML in all three layouts it has used over
the years — the original `<dives>` files, `<divelog version='2'>` with inline
`<location>` elements, and the current `<divelog version='3'>` with a
`<divesites>` table — so `.ssrf` files saved by any Subsurface release import.
Because Subsurface has no stable dive identifier, each dive is keyed by its
start date and time; uploading a newer export of the same logbook updates those
dives in place and never deletes anything. Sites are matched to existing
Divetracx sites by name or coordinates before new ones are created, buddies and
dive guides become people, cylinders become tanks, gas-change events become the
active tank on each profile sample, and `boat`/`shore`/`deco` tags map onto the
entry type and decompression flag. A tag that matches one of your dive types
assigns it. The file itself is not stored; only the parsed records and a
fingerprint of the upload are kept for change detection.

```bash
bun run import:subsurface --file=backups/logbook.ssrf
```

</details>

<details>
<summary><b>OpenDiving sync</b></summary>

OpenDiving is not an import source but a sync partner. Under
**Settings → Integrations**, enter the OpenDiving address and an API key from
your OpenDiving account settings; Divetracx checks the key before saving it,
keeps it on the server, and never shows it again. Then pick a direction:

- **Send to OpenDiving** (the default): Divetracx wins for linked records.
- **Receive from OpenDiving**: OpenDiving wins for linked records.
- **Two-way**: edits flow both ways. A record edited on both sides since the
  last run is left alone on both sides and listed for you to compare and keep
  one version.

Dives, sites, buddies, equipment, equipment sets, and certifications with
their card images are synchronized, sites, buddies, and gear before the dives
that use them. Each record stays linked to its counterpart, so later runs
update it instead of creating a copy. Records that might be the same as more
than one counterpart, and records deleted on one side, are listed instead of
guessed or deleted. Nothing is ever deleted by a run. Dives received from
OpenDiving bring their recorded profile; Divetracx profiles are not sent yet,
because OpenDiving accepts profiles only as uploaded files.

```bash
bun run import:incremental --integration=opendiving
```

</details>

## 📤 Getting dives out

Everything you put in, you can take out again. **Settings → Export** offers
one-click downloads, and the same files are served from `/api/export/*` for
scripts and backups.

| Format | Endpoint | Best for | What it contains |
| --- | --- | --- | --- |
| **DiveMate backup** `.ddb` | `/api/export/divemate` | Opening your whole logbook in DiveMate again | A DiveMate-compatible SQLite database rebuilt from canonical data, including Garmin-imported and hand-logged dives |
| **Divetracx backup** `.json` | `/api/export/json` | Complete, lossless backups | Every table in the database as versioned JSON (`divetracx-backup`, currently version 20) |
| **Dive spreadsheet** `.csv` | `/api/export/csv` | Spreadsheets and data analysis | One joined row per dive: site, buddies, equipment, tanks, conditions, notes, and the full profile as inline samples |
| **Universal dive log** `.uddf` | `/api/export/uddf` | Other logbook software | UDDF 3.2.3 with diver, sites, and dives including depth profiles |
| **Subsurface logbook** `.ssrf` | `/api/export/subsurface` | Opening the logbook in Subsurface, or a Subsurface ⇄ Divetracx round trip | Native Subsurface XML (format 3) with sites and GPS, cylinders, weights, buddies and dive team, tags, gas-change events, and full profiles with per-tank pressure and deco ceiling |

The DiveMate export uses your configured `.ddb` only as a schema template and
rebuilds the supported tables from canonical data. Besides downloading it, you
can **publish it back to Google Drive** with *Export to Drive* on the
Integrations page. That replaces `DiveMate.ddb` in your Drive folder, asks for
confirmation, and is never triggered automatically; Drive keeps the previous
revision. The same export is available from the CLI:

```bash
bun run export:divemate --output=backups/DiveMate.ddb
```

> [!WARNING]
> Exports contain personal data — locations, health-related notes, contact
> details, certification numbers. Treat the files accordingly.

## ✍️ Logging dives by hand

You do not need a dive computer or a DiveMate history to use Divetracx. The UI
is a complete logbook editor, and hand-logged records live alongside imported
ones in the same canonical model.

- **Dives** — date, entry time, duration, surface interval, maximum and average
  depth, air and water temperature, weights, conditions (visibility, current,
  waves, weather), suit, boat, dive computer, shop, dive type, rating, and
  notes. Search for people and assign each one as Buddy, Divemaster,
  Instructor, or Guide; attach gear; and add one or more **tanks** with volume,
  start and end pressure, and O₂/He mix.
- **Dive sites** — name, water body, region, country, and notes, with a map
  where you click to pin the coordinates. Each site shows its dive count,
  deepest dive, and last visit.
- **Buddies** — the people you dive with, including their certifications and
  agency memberships.
- **Gear and gear sets** — track individual equipment items and group them
  into sets you can attach to a dive in one step.
- **Profile** — your diver profile, certifications, and agency memberships,
  plus a generated shareable diver card.
- **Photos** — upload pictures to dives, sites, and gear items; originals stay
  immutable and WebP thumbnails are generated.
- **Settings** — maintain your own lists of dive types and agencies.

> [!TIP]
> **Planning your next dive?** [DiveCalc.app](https://divecalc.app/) offers free
> scuba calculators and practical guides for MOD, SAC/RMV, gas planning,
> Nitrox, unit conversions, and safer dive preparation.

### Merging a split dive

Dive computers end a dive when you surface, so a short surface interval can
leave one dive logged as two. Open either entry, choose **Merge dives**, and
pick the ones that belong with it. The earliest entry is the one that is kept —
that is where the dive began, so it keeps its dive number — and the rest are
appended to it at their real clock times and deleted. The tanks you kept
breathing are continued rather than duplicated, buddies, gear, photos, and notes
move across, and the duration, depths, and temperatures are recomputed over the
whole dive.

The profile chart draws each recorded segment separately, with the surface
interval between them shaded and left empty — no sample is invented to bridge
the gap.

A merged dive is an ordinary dive and keeps syncing. It holds the provenance of
every entry that went into it, so later imports update it as they always would
and never recreate the entries you merged in. Merging itself is not reversible.

Because provenance is stored separately from the logbook, re-running an import
never overwrites a field you edited yourself.

## 🤖 Ask your AI assistant

Divetracx exposes a scoped
[Model Context Protocol](https://modelcontextprotocol.io) endpoint so your own
AI tools can search and maintain dives, sites, buddies, gear, and your diver
profile. Every tool can be switched on or off under **Settings → AI access**.
MCP uses stateless Streamable HTTP without OAuth. Deploy it behind a private
network boundary or an outbound ChatGPT tunnel. In ChatGPT, choose the tunnel
and No authentication. The Helm chart exposes a separate ClusterIP MCP Service
and restricts port 3000 to explicitly allowed namespaces. Public ingress stays
behind Hodor, including `/api/mcp`.

Tool results may contain private dive and health data. Every enabled tool is
available to every client allowed onto this private network. Disable tools you
do not want assistants to use under Settings > AI access. You can pause all
MCP access there and inspect the paginated tool activity history.

## 📸 Screenshots

<details>
<summary><b>More screenshots</b></summary>

<table>
  <tr>
    <td width="50%"><img src=".github/images/dive-detail.webp" alt="Dive detail page with a depth and temperature profile and a tank-switch marker"></td>
    <td width="50%"><img src=".github/images/dives.webp" alt="Searchable dive table with type, site, date, time, depth, and water temperature"></td>
  </tr>
  <tr>
    <td align="center"><sub>Dive detail with computer profile</sub></td>
    <td align="center"><sub>Searchable logbook</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/stats.webp" alt="Statistics page with time underwater, depth, and a depth-over-time chart"></td>
    <td><img src=".github/images/profile.webp" alt="Diver profile with certifications and a generated share card"></td>
  </tr>
  <tr>
    <td align="center"><sub>Statistics</sub></td>
    <td align="center"><sub>Profile and shareable diver card</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src=".github/images/sites.webp" alt="Dive sites table with dive counts, deepest dive, last dive, and rating"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Dive sites</sub></td>
  </tr>
</table>

</details>

## 🧱 Tech stack

A modern, boring-where-it-counts TypeScript stack with full-stack type safety
from the database row to the rendered field:

| Layer | Choice |
| --- | --- |
| Runtime and package manager | Bun 1.4 |
| Full-stack framework | TanStack Start with server functions |
| Routing | TanStack Router, file-based and fully typed |
| UI | React 19, shadcn/ui, Base UI, Tailwind CSS v4 |
| Icons and maps | Lucide, MapLibre GL |
| Database | PostgreSQL 18 with Drizzle ORM and committed migrations; ephemeral PGlite for the demo |
| Media storage | Local filesystem or any S3-compatible bucket |
| Dive computer data | Garmin's official FIT JavaScript SDK |
| Validation | Zod at every boundary, including environment variables |
| Tooling | Vite, Biome, Knip, `bun test` |
| Deployment | Docker Compose or Helm, fronted by the Hodor auth proxy |

Server-only concerns — database access, storage providers, Google Drive and
Garmin transport, and secrets — never cross into browser code, and
configuration is validated lazily on first use, reporting the affected
variable names.

## 🚀 Quick start

Docker Compose starts PostgreSQL 18, applies committed migrations, starts
Divetracx, and exposes it through Hodor.

```bash
cp .env.example .env
# Replace HODOR_PASSWORD and HODOR_SECRET in .env.
# Generate a signing secret with: openssl rand -hex 32
docker compose up -d postgres
docker compose run --rm app bun run scripts/migrate.ts
docker compose up -d
```

Open <http://localhost:3000>, sign in through Hodor, and either start logging
dives or head to **Settings → Integrations** to connect DiveMate or Garmin.

## 🔧 Local development

Divetracx uses Bun 1.4.4. With PostgreSQL available at the `DATABASE_URL` from
`.env`:

```bash
bun install --frozen-lockfile
cp .env.example .env
docker compose up -d postgres
bun run db:migrate
bun run dev
```

The unauthenticated development server listens on <http://localhost:3000>. It
applies pending migrations before startup and watches for newly generated
migrations.

<details>
<summary><b>All available commands</b></summary>

| Command | Purpose |
| --- | --- |
| `bun run dev` | Apply migrations and start the watched development server |
| `bun run check` | Check source formatting and lint |
| `bun run typecheck` | Run TypeScript without emitting files |
| `bun run test` | Run tests; environment-gated integration suites are skipped |
| `bun run test:integration:imports` | Run the PostgreSQL-backed import integration tests |
| `bun run test:integration:divemate-export` | Run the DiveMate writeback integration tests |
| `bun run lint:deadcode` | Find unused code and dependencies with Knip |
| `bun run build` | Build production assets |
| `bun run build:demo` | Build the static GitHub Pages demo |
| `bun run check:helm` | Lint and template the Helm chart |
| `bun run verify` | Run the complete local quality gate |
| `bun run db:generate` | Generate a Drizzle migration after a schema change |
| `bun run db:migrate` | Apply committed migrations |
| `bun run db:studio` | Open Drizzle Studio |
| `bun run db:seed` | Seed the same fictional dataset as the public demo |
| `bun run sync:divemate` | Run an incremental DiveMate import |
| `bun run import:incremental --integration=garmin` | Run an incremental Garmin import |
| `bun run import:subsurface --file=backups/logbook.ssrf` | Import a Subsurface logbook file |
| `bun run export:divemate --output=backups/DiveMate.ddb` | Rebuild a DiveMate backup from canonical data |
| `bun run media:refresh-thumbnails` | Regenerate WebP thumbnails for stored pictures |

</details>

## 📚 Documentation

### As-built specifications

The Spec Kit specifications below describe existing behavior at commit
`8d1988b8ec5ae2b1af38093f8c364b26a6361abb`, reviewed on December 27, 2026.
They are a retrospective baseline, not a new feature roadmap. The project
direction above distinguishes development goals from current capabilities.
Their quality checklists link the source and
existing tests used as evidence; checked items assess specification quality,
not whether every acceptance scenario has been executed.

| Specification | Scope |
| --- | --- |
| [Dive logbook](specs/001-dive-logbook/spec.md) | Browsing, manual editing, profiles, merging, verification, and statistics |
| [Import synchronization](specs/002-import-synchronization/spec.md) | DiveMate, Garmin, Subsurface, provenance, entity selection, and import history |
| [Sites and map](specs/003-sites-and-map/spec.md) | Site records, visit summaries, coordinates, and map browsing |
| [People and credentials](specs/004-people-and-credentials/spec.md) | Owner and buddy profiles, agencies, qualifications, and diver-card controls |
| [Equipment and media](specs/005-equipment-and-media/spec.md) | Gear inventory, reusable sets, photographs, and portraits |
| [Data portability](specs/006-data-portability/spec.md) | Five export formats and explicit DiveMate publication |
| [Private AI access](specs/007-private-ai-access/spec.md) | Private MCP access, tool controls, and activity history |
| [Read-only demo](specs/008-read-only-demo/spec.md) | Sample history, privacy exclusions, and mutation restrictions |

Two newer specifications list their remaining gaps under Implementation
status: the [integration layer](specs/010-integration-layer/spec.md) and,
built on it, [OpenDiving synchronization](specs/009-opendiving-sync/spec.md).

The [project constitution](.specify/memory/constitution.md) captures existing
engineering constraints. Select a feature explicitly with
`SPECIFY_FEATURE_DIRECTORY=specs/<number>-<name>` when running Spec Kit scripts;
the current-feature pointer is local to each checkout. No implementation plans
or task lists are implied by these baseline specifications.

### Existing guides

| Guide | What is inside |
| --- | --- |
| [Development and testing](docs/development.md) | Workflow, tests, tooling, CLI import and export |
| [Configuration reference](docs/configuration.md) | Every environment variable |
| [Deployment](docs/deployment.md) | Docker, Compose, Helm, MCP routing, security boundary |
| [Read-only demo mode](docs/demo-mode.md) | How the PGlite demo is built |
| [Design system](DESIGN.md) | Layout contract and UI conventions |
| [Helm chart reference](charts/README.md) | Chart values, Secrets, CronJobs |

## 📁 Project layout

```text
src/routes/                 TanStack Router file routes and API endpoints
src/components/             Shared application UI and shadcn/ui primitives
src/modules/                Domain modules: dives, sites, gear, export, media, profile, …
src/modules/mcp/            Private MCP tools and owner policy
src/modules/integrations/   Generic import service, runs, and provenance
src/modules/divemate/       DiveMate .ddb reader, mapper, and writer
src/modules/garmin/         Garmin Connect client, FIT mapping, and import flow
src/db/                     Drizzle schema and database connection
drizzle/                    Committed migrations and metadata
scripts/                    CLI entry points: migrate, seed, sync, and export
charts/                     Helm chart
```

> [!WARNING]
> `src/routeTree.gen.ts` is generated. Run `bun run generate-routes` instead of
> editing it manually.

## 📄 License

[MIT](LICENSE)

---

<p align="center">
  Open-source software for people who care about their dives. 🌊<br>
  <sub><a href="https://michidk.github.io/divetracx/">Try the demo</a></sub>
</p>
