# Divetracx Constitution

## Core Principles

These principles govern changes; they are not evidence that the retrospective
baseline already complies with every rule. Known implementation limitations
below and in the feature specifications MUST NOT be presented as guarantees.

### I. Owner-Controlled Canonical Records

The logbook MUST use canonical dive, site, person, equipment, profile, and
credential entities rather than expose vendor schemas as application fields.
External identifiers, original source material, and contribution history MUST
remain in the integration layer. Imports MUST preserve manually edited canonical
fields. Older source formats MUST be translated through migrations and import
mappings, not accommodated by adding legacy fields to the canonical model or UI.

This separation keeps the logbook usable without DiveMate or any other vendor
and preserves the owner's corrections when source data changes.

### II. Safe and Observable Synchronization

Incremental imports MUST be additive and idempotent: stable source identities
are upserted, unchanged records are skipped, and absence from a later input MUST
NOT delete canonical history. Explicitly requested full imports MUST remain
separate, validated, failure-safe replacement operations for source-produced
records; they MUST preserve manual and merely matched dives.

Manual and scheduled synchronization MUST call the same import service and
record distinct triggers. Runs MUST expose their status, counters, and available
errors; successful runs MUST retain structured diagnostics, which history does
not display. Failure and timeout paths record errors instead of structured
diagnostics. Entity selections MUST honor source capabilities and dependencies.
Merged records MUST retain their provenance so subsequent synchronization does
not recreate absorbed dives.

These rules distinguish routine retention from intentional replacement instead
of hiding destructive behavior behind the word "sync."

### III. Private Data and Server Trust Boundaries

Database access, backup retrieval, SQLite parsing, credentials, and synchronization
MUST remain server-only. Browser code MUST NOT receive `DATABASE_URL`,
`HODOR_SECRET`, or Google service-account credentials. Personal dive data, backups,
recovered images, and database-derived working material MUST NOT be committed;
use the repository's ignored private-data directories.

MCP MUST remain private behind the dedicated internal service and network policy,
using the existing stateless transport without OAuth. Public `/api/mcp` traffic
MUST NOT bypass Hodor. Tool policy MUST be applied on every request. Every client
admitted to the private boundary shares the enabled tools; this is not per-user
access isolation. Demo fixtures MUST remain non-personal and the demo MUST reject
writes.

Self-hosting is meaningful only when exports, assistant access, and convenient
views do not silently make private history public.

### IV. Modular Architecture and Consistent Interaction

Reusable domain behavior MUST live in `src/modules/` and MUST NOT import from
`src/routes/`. Pages MUST use folder routes; route-private UI MUST be colocated
in hyphen-prefixed folders. A UI pattern with a second consumer MUST use a shared
generic component with one consistent visual contract rather than duplicated
markup and styling.

UI changes MUST follow `DESIGN.md`, including metric formatting, accessible
controls, explicit unknown values, and confirmed destructive actions. Recorded
profiles and provenance MUST remain view-only; manual schematics MUST NOT pretend
to be recorded telemetry. The design contract MUST be updated when an existing
pattern changes.

Shared boundaries and consistent interaction make both code ownership and
sensitive logbook operations easier to understand.

### V. Verifiable Behavior and Data Portability

Changes MUST be checked with the repository's relevant validation commands, and
reports MUST distinguish checks actually run from scenarios merely documented.
Specification-quality checkboxes MUST NOT be presented as evidence that the
application passed acceptance tests. Dead exports MUST be removed instead of
hidden from Knip.

Supported exports MUST be generated from canonical data rather than stale vendor
payloads. Interchange coverage MUST be explicit: an export format MUST NOT be
advertised as an import or complete restore path unless that path exists. Stored
images MUST retain immutable originals and generated thumbnails. Public demo
data MUST remain separate from personal exports and production credentials.

Data ownership requires retrievable records and honest descriptions of what has
actually been implemented and verified.

## Technology and Data Constraints

- The existing application uses Bun, TanStack Start, React, PostgreSQL, and
  Drizzle. JavaScript and TypeScript tooling MUST use Bun and the committed
  `bun.lock`; npm, pnpm, and Yarn lockfiles MUST NOT be introduced.
- Schema definitions belong in `src/db/`. Change `src/db/schema.ts` first, then
  run `bun run db:generate` and retain the generated migration and metadata
  together. Do not edit `src/routeTree.gen.ts` by hand.
- The normal application is a privately deployed single-owner logbook, not a
  public account service. External provider access and private infrastructure
  are deployment dependencies, not browser-side responsibilities.
- `README.md`, `charts/README.md`, and `.env.example` remain the user-facing
  configuration and deployment references. New user guides MUST NOT be added
  under `docs/`. Spec Kit specifications and their quality checklists are
  requested engineering artifacts, not replacement deployment manuals.
- `DESIGN.md` remains the visual and interaction contract. This constitution
  summarizes existing constraints and does not replace that contract or
  repository and managed agent instructions.

## Development Workflow

1. Inspect the existing behavior and applicable agent instructions before
   changing it. Keep application changes limited to the requested work and
   preserve unrelated uncommitted changes.
2. Follow the active Git and GitHub instructions, including feature-branch,
   managed-identity, signing, attribution, and publication requirements. A
   documentation request does not authorize committing, pushing, opening a pull
   request, merging, or deploying.
3. For application changes, use `bun run verify` and the relevant focused tests.
   Helm changes MUST pass `bun run check:helm`; image or runtime changes MUST
   also be verified with a Docker build. Report checks not run and failures
   honestly rather than changing unrelated code to obtain a clean result.
4. Review data-model ownership, incremental retention versus full replacement,
   manual-edit preservation, privacy boundaries, and shared design contracts
   when those areas are affected.
5. Keep as-built specifications traceable to source and existing tests. Do not
   turn retrospective acceptance scenarios into unrequested implementation plans
   or task lists, or invent capabilities to fill documentation gaps.

## Known Baseline Limitations

- [Import synchronization](../../specs/002-import-synchronization/spec.md): changed
  source-produced fields can overwrite owner edits, full replacement affects all
  integrations' produced records and checkpoints, and diagnostics retained on successful runs are not
  displayed in import history; failure and timeout paths record errors instead.
- [People and credentials](../../specs/004-people-and-credentials/spec.md): the
  profile certification list and feature limit are not scoped to the primary diver.
- [Equipment and media](../../specs/005-equipment-and-media/spec.md): duplicate
  uploads to one target can share objects that deletion does not reference-count.
- [Private AI access](../../specs/007-private-ai-access/spec.md): audit outcomes
  describe transport success or failure for parsed tool calls reaching the handler,
  not tool-level errors or a full client trace. Host/origin rejections and paused
  access are not audited, and origin allowlists compare hostnames, not scheme/port.
- [Demonstration edition](../../specs/008-read-only-demo/spec.md): MCP dispatch
  precedes the demo middleware and has no separate demo mutation restriction.

These are documented gaps, not approved exceptions to the principles. This
documentation change does not repair the runtime or certify these paths as safe.

## Governance

This constitution was first recorded as version 1.0.0 on 2026-12-27. The 1.0.1
clarification distinguishes governing constraints from implemented guarantees;
it does not weaken the principles or authorize runtime changes. It does not assert
a historical ratification date for the older codebase. The project direction in
`README.md` distinguishes development priorities from supported capabilities;
offline mode remains a development goal. These artifacts document existing
behavior, not authorization to implement new features or a promise of releases.

Direct user instructions, managed environment rules, and applicable agent
instructions retain their precedence. This document MUST NOT be used to bypass
those instructions or silently weaken `DESIGN.md` or the repository's privacy
and data-integrity contracts.

A governance amendment MUST identify the affected principles, its rationale, and
any impact on specifications or checks. Record incompatible principle changes
as a major version, new or materially expanded principles as a minor version,
and wording-only clarifications as a patch version. Update the last-amended date
when changing governance, retaining the initial ratification date.

Review changes against the applicable principles and existing repository
contracts. Dependent Spec Kit templates read this file at runtime and MUST NOT
be rewritten merely to duplicate its rules. No unresolved governance placeholder
is intentionally retained.

**Version**: 1.0.1 | **Ratified**: 2026-12-27 | **Last Amended**: 2026-12-27
