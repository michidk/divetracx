# Feature Specification: Canonical Dive Logbook

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document the existing dive logbook, manual editing, profiles, merging, verification, and statistics.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; source and test references are in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find and inspect a dive (Priority: P1)

As the logbook owner, I can find a dive and inspect its measurements, people,
equipment, pictures, and recording sources without consulting another app.

**Why this priority**: Reading the canonical history is the logbook's primary purpose.
**Independent Test**: Populate dives on different dates, search by site, country,
date, and dive number, then open a result and traverse its chronological neighbors.

**Acceptance Scenarios**:

1. **Given** multiple dives, **When** I search and change pages, **Then** only matching dives appear, newest first, with the matching total and valid page boundaries.
2. **Given** a dive detail, **When** I use Previous or Next, **Then** I reach the older or newer dive respectively; no link is available beyond either end.
3. **Given** recorded samples and computer events, **When** I inspect the profile, **Then** the available depth, temperature, pressure, ceiling, gas changes, and alerts are shown; heart rate appears only when recorded.
4. **Given** contributions from multiple sources, **When** I inspect Recorded by, **Then** each source and its contributions remain visible rather than being reduced to one primary source.

### User Story 2 - Log and maintain a dive by hand (Priority: P1)

As the owner, I can record a dive without a computer and correct a dive's editable fields.

**Why this priority**: Owning the logbook must not require a vendor import.
**Independent Test**: Create a dive with two tanks, people in different roles,
gear, and paper-logbook values; edit it and reopen the saved record.

**Acceptance Scenarios**:

1. **Given** valid dive details, **When** I save them, **Then** the dive retains the supplied site, taxonomy choices, conditions, notes, tank mixtures and pressures, people, and equipment.
2. **Given** a dive without recorded samples, **When** I open it, **Then** I see a schematic explicitly marked not to scale, with missing depth and pressure-group values shown as unknown; a duration left blank when saving is stored as zero and displayed as `0 min`.
3. **Given** an average depth greater than maximum depth or an invalid tank mixture, **When** I save, **Then** validation rejects the change with an explanation.
4. **Given** an imported tank, **When** I change its editable values, **Then** its existing recording metadata is retained; only tanks I remove are removed.
5. **Given** an existing dive, **When** I request deletion, **Then** the interface requires confirmation before deleting it.

### User Story 3 - Merge a split recording (Priority: P2)

As the owner, I can combine recordings separated by a short surface interval into one dive.

**Why this priority**: A computer's recording boundaries need not match my logbook entries.
**Independent Test**: Preview and merge two non-overlapping dives with samples,
tanks, photos, people, equipment, and source records.

**Acceptance Scenarios**:

1. **Given** selected non-overlapping dives, **When** I review a merge, **Then** I see the chronological segments, gaps, surviving earliest entry, resulting measurements, and entries to be deleted before confirmation.
2. **Given** overlapping dives or a self-merge, **When** I attempt the merge, **Then** the operation is blocked without changing the dives.
3. **Given** a confirmed merge, **When** I open the result, **Then** related records and provenance have moved to the survivor, continued tanks are not duplicated unnecessarily, and recorded segments retain their real times without invented gap samples.
4. **Given** a merged dive, **When** its sources are imported again, **Then** the survivor continues syncing and the absorbed entries are not recreated.

### User Story 4 - Review history and numbering (Priority: P2)

As the owner, I can review aggregate activity and detect potential logbook inconsistencies.

**Why this priority**: Summaries and explicit review tools make a long history understandable.
**Independent Test**: Use dives with known dates, depths, durations, duplicate
signals, and a prior-dive count; inspect statistics and verification findings.

**Acceptance Scenarios**:

1. **Given** known logbook records, **When** I open Overview or Stats, **Then** totals, records, activity, and trends reflect those records.
2. **Given** potential duplicates or missing, repeated, or out-of-order numbers, **When** I run data verification, **Then** findings explain their signals without changing or deleting records.
3. **Given** a changed Dives before Divetracx count, **When** I save it, **Then** existing numbers remain unchanged until I explicitly confirm chronological renumbering with that offset.

### Edge Cases

- Empty logbooks and searches with no matches have an explicit empty state.
- Requested pages outside the available range resolve to valid boundaries.
- Missing depth and pressure-group values remain unknown; a blank manual duration is stored as zero and displays as `0 min`, so duration does not have the same unknown-value representation.
- A manual schematic is not recorded telemetry or a dive-planning calculation.
- Merge review warns when the survivor is not the currently viewed dive; merging is not reversible.
- Duplicate detection is advisory and does not compare dives on different dates.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to search dives by site, country, date, and number and browse paginated newest-first results.
- **FR-002**: Dive details MUST show available measurements, relationships, pictures, chronological navigation, and all recording-source contributions.
- **FR-003**: Recorded profiles MUST preserve sample timing and expose available computer events and measurement series without fabricating missing readings.
- **FR-004**: The owner MUST be able to create and edit manual dive details, people with Buddy, Divemaster, Instructor, or Guide roles, equipment, and multiple tanks.
- **FR-005**: Dive entry MUST validate depth relationships, nonnegative quantities, pressure groups, and gas mixtures; paper-logbook totals MUST be derived rather than edited independently.
- **FR-006**: Editing existing tanks MUST retain their recording metadata; recorded profiles and external provenance MUST remain view-only.
- **FR-007**: A dive without recorded samples MUST display a labelled, non-scaled paper-logbook schematic, not an invented profile.
- **FR-008**: Interface deletion and merging MUST require confirmation; a merge MUST identify its earliest surviving entry and reject invalid or overlapping selections.
- **FR-009**: Merging MUST preserve relationships and source identities, recalculate summary measurements, retain true segment times, and leave unrecorded surface gaps empty.
- **FR-010**: Verification MUST report numbering and possible-duplicate findings without automatic mutation; explicit renumbering MUST honor the prior-dive offset.
- **FR-011**: Overview and statistics MUST summarize the recorded history with aggregate values, personal records, activity, and trends.

### Key Entities

- **Dive**: A canonical log entry with date, time, number, conditions, measurements, notes, and linked context.
- **Tank and profile segment**: Gas and cylinder details plus actual timed measurements, where available.
- **Dive person assignment**: A person and their role on a particular dive.
- **Recording source and merge history**: The origins and absorbed entries contributing to a canonical dive.
- **Verification finding**: An advisory inconsistency and the records and signals supporting review.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every supported search dimension returns exactly the matching dives in a controlled example logbook, and neighbor traversal visits every dive once in chronological order.
- **SC-002**: A valid two-tank manual dive can be saved and reopened with all submitted relationships and paper-logbook values intact; each invalid-input case leaves no partial change.
- **SC-003**: Merging two eligible entries produces one survivor with all recorded segments and source relationships, zero fabricated gap samples, and no recreated absorbed entry after re-import.
- **SC-004**: For a controlled history, displayed totals match the known inputs, verification changes zero records, and confirmed renumbering starts at the prior-dive count plus one.

## Assumptions

- This describes an existing single-owner logbook, not multi-user accounts or a new roadmap; application access is protected by the deployment's authentication boundary.
- Imports are specified in [Import Synchronization](../002-import-synchronization/spec.md), and related records in the site, people, and equipment specifications.
- Metrics use the existing metric-logbook conventions; no new performance target or medical interpretation is asserted.
- Acceptance scenarios describe observable baseline contracts; writing them does not mean they were all executed during this documentation task.
