# Feature Specification: Import Synchronization

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document the existing DiveMate, Garmin, and Subsurface import workflows and source reconciliation.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bring an existing logbook together (Priority: P1)

As the owner, I can import supported vendor records into one canonical logbook.

**Why this priority**: Existing diving history should not remain locked in separate apps.
**Independent Test**: Import non-personal examples from each supported source and inspect their dives and related records.

**Acceptance Scenarios**:

1. **Given** a configured DiveMate backup source, **When** I import it, **Then** supported dives, profiles, tanks, sites, people, gear, sets, credentials, profile details, and media become canonical records.
2. **Given** a connected Garmin account, including verification when requested, **When** I import, **Then** available dive records and computer measurements are imported without retaining the login password or verification code.
3. **Given** a supported Subsurface logbook, **When** I upload it, **Then** its dives, sites, cylinders, gas changes, profiles, people, weights, and supported tags are mapped into the logbook.
4. **Given** matching Garmin and existing dive times within 45 minutes, **When** reconciliation finds the nearest eligible dive, **Then** the recording attaches to that entry rather than creating a duplicate.

### User Story 2 - Keep imports repeatable without losing my work (Priority: P1)

As the owner, I can run incremental synchronization repeatedly while retaining manual edits and history.

**Why this priority**: Routine synchronization must not undo ownership of the canonical logbook.
**Independent Test**: Import an example, repeat it unchanged, change one source record,
remove another from the feed, and synchronize again after editing a canonical field.

**Acceptance Scenarios**:

1. **Given** previously imported records, **When** I repeat an unchanged incremental import, **Then** they are classified unchanged rather than duplicated.
2. **Given** new, changed, and missing source records, **When** an incremental import runs, **Then** it applies new or changed records, preserves manual edits, and deletes no canonical record because it disappeared upstream.
3. **Given** a source contribution to a merged dive, **When** it is refreshed, **Then** it remains associated with the survivor without recreating the absorbed dive.
4. **Given** a full-import-capable source, **When** I explicitly choose full import, **Then** its previously produced records are replaced only after validation, while manual and merely matched dives are preserved; a failed replacement leaves no partially applied replacement.

### User Story 3 - Control and diagnose imports (Priority: P2)

As the owner, I can choose what each integration syncs and understand each run's outcome.

**Why this priority**: Source capabilities and failures must be visible instead of silently changing the logbook.
**Independent Test**: Disable a supported entity, run an import, re-enable it,
then exercise a rejected concurrent run and a failed or timed-out run.

**Acceptance Scenarios**:

1. **Given** a What to sync list, **When** I disable an entity, **Then** later imports skip it without removing existing canonical records; required entities and dependent selections explain their constraints.
2. **Given** an entity switched back on, **When** I import again, **Then** its source records are reconsidered as new rather than skipped solely because of an old checkpoint.
3. **Given** a manual or scheduled run, **When** I inspect history, **Then** I can see the source, trigger, status, discovered/new/changed/unchanged/failed counts, and available diagnostics.
4. **Given** another active import, **When** a new run is attempted, **Then** concurrent application is refused; failed or timed-out runs do not advance successful progress.
5. **Given** failure of Garmin's optional gear or certification retrieval, **When** dive retrieval succeeds, **Then** the diagnostic is retained without blocking the dive import.

### Edge Cases

- DiveMate and Garmin support manual full import and incremental sync; Subsurface supports uploaded incremental import, not full replacement.
- Subsurface source dive identities use their start date and time; the supported historic layouts map into the same canonical concepts.
- Existing sites, gear, and certifications can be matched before new related records are created; no source is designated globally primary.
- Untimed dives cannot be reconciled by Garmin start-time proximity.
- Abandoned running entries are eventually marked timed out rather than remaining active forever.
- UDDF, CSV, and Divetracx JSON are export-only; this baseline does not promise to import them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to import DiveMate backups, connected Garmin dives, and uploaded Subsurface logbooks with their supported related records.
- **FR-002**: Source identities and contributions MUST be retained separately from canonical editable records so repeat imports preserve owner edits and merge associations.
- **FR-003**: Incremental imports MUST classify source changes, skip unchanged records, apply new or changed records, and never delete records merely missing upstream.
- **FR-004**: Full import MUST be explicitly manual, supported only for capable sources, validated before replacement, and failure-safe while preserving manual and merely matched dives.
- **FR-005**: Garmin matching MUST use the nearest eligible start-time candidate within the existing 45-minute window; missing entry times MUST NOT be invented for matching.
- **FR-006**: The owner MUST be able to select supported entity kinds per source; required and dependent entity rules MUST be explained and enforced.
- **FR-007**: Disabling an entity MUST preserve imported canonical records; re-enabling MUST make its source records eligible for import again.
- **FR-008**: Manual and scheduled synchronization MUST use the same import behavior while recording distinct trigger values and exposing run summaries and diagnostics.
- **FR-009**: Only one import MUST apply at a time; failed or timed-out imports MUST NOT advance successful import progress.
- **FR-010**: Garmin login MUST support requested verification and retain only the resulting connection tokens, not the password or verification code.
- **FR-011**: Failure to retrieve optional Garmin gear or certifications MUST be diagnosed independently from successful dive retrieval.

### Key Entities

- **Integration**: A supported source, connection state, capabilities, and entity selections.
- **Source record and contribution**: External identity, change detection information, and association with canonical records.
- **Import run**: Source, trigger, lifecycle status, counters, diagnostics, and progress.
- **Canonical record**: The owner-editable dive or related entity populated or enriched by a source.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each of the three supported sources produces the expected canonical records from a non-personal example.
- **SC-002**: Repeating an unchanged incremental input adds zero duplicates; removing a source record deletes zero canonical records, and a manually edited value survives a changed-source import.
- **SC-003**: A failed full-import example leaves the prior canonical history intact, including every manually created dive.
- **SC-004**: Disabled entities contribute zero newly imported records; required dependencies remain enforced, and re-enabled records are processed on the next import.
- **SC-005**: Run history accounts for each exercised run and its trigger, while two simultaneous attempts permit at most one active import application.

## Assumptions

- Source credentials, backup files, network access, and scheduled execution are supplied by the existing private deployment.
- Provider services can change or be unavailable; this baseline does not promise their uptime or coverage of data they never supplied.
- Merging and manual edits are governed by [Canonical Dive Logbook](../001-dive-logbook/spec.md); publishing a backup to Drive is an export action, not an automatic synchronization side effect.
- Acceptance scenarios are baseline contracts, not a claim that external accounts or private data were accessed during documentation.
