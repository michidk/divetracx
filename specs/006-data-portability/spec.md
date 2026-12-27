# Feature Specification: Data Portability and Backup Export

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document existing backup downloads, interchange exports, and explicit DiveMate publication to Drive.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Take my logbook out (Priority: P1)

As the owner, I can download a backup or exchange file without giving another service ownership of my records.

**Why this priority**: Ownership requires being able to retrieve and move the data.
**Independent Test**: Export a controlled history containing manual and imported dives in each supported format and inspect the supported content.

**Acceptance Scenarios**:

1. **Given** canonical logbook records, **When** I request Divetracx JSON, **Then** I receive a versioned export of the logbook entities listed in FR-002 rather than only a dive summary; integration configuration, checkpoints, source provenance, and assistant settings and audit history are not included.
2. **Given** dives with related records and samples, **When** I export CSV, **Then** there is one joined row per dive with supported context and inline profile samples; text that could be interpreted as spreadsheet formulas is neutralized.
3. **Given** recorded dive profiles and sites, **When** I export UDDF or Subsurface, **Then** the file contains the format's supported dive and profile information with correctly escaped text.
4. **Given** a configured DiveMate schema template, **When** I export a DiveMate backup, **Then** supported tables are rebuilt from canonical records, including manual and Garmin-imported dives, instead of copying stale source content.

### User Story 2 - Exchange a logbook with Subsurface (Priority: P2)

As the owner, I can move supported diving history between Divetracx and Subsurface.

**Why this priority**: Interchange should retain supported relationships and measurements rather than just a summary.
**Independent Test**: Export a non-personal sample with locations, people, tanks,
gas switches, and samples, then parse the exported Subsurface logbook again.

**Acceptance Scenarios**:

1. **Given** supported site, cylinder, weight, person, tag, gas-change, and profile information, **When** I export Subsurface, **Then** those concepts are represented in its native format.
2. **Given** an exported Subsurface file, **When** the supported importer reads it, **Then** the represented measurements and relationships retain their supported meaning, without claiming every Divetracx-specific field is losslessly interchangeable.

### User Story 3 - Publish a DiveMate backup deliberately (Priority: P2)

As the owner, I can explicitly replace the DiveMate backup in my configured Drive folder.

**Why this priority**: Writing back into another app's source is consequential and must not happen as an unnoticed sync side effect.
**Independent Test**: With a non-production Drive folder, review the publish action
and its confirmation before replacing the target backup.

**Acceptance Scenarios**:

1. **Given** a configured DiveMate Drive destination, **When** I choose Export to Drive, **Then** confirmation is required before replacing `DiveMate.ddb`.
2. **Given** ordinary import or scheduled synchronization, **When** it finishes, **Then** no DiveMate backup is published merely because the import ran.
3. **Given** an export failure, **When** publication cannot complete, **Then** the failure is surfaced rather than reported as a successful replacement.

### Edge Cases

- A native backup includes historical import runs and their recorded state/progress, but omits current integration configuration and checkpoints, source provenance, and assistant settings and audit history. It is not a complete database backup, a matching native restore/import workflow, or a bundle of stored image bytes.
- UDDF, CSV, and Divetracx JSON are export-only in the current application.
- Quotes, delimiters, newlines, and markup characters in user text must retain their meaning in the destination format.
- A DiveMate export requires the configured backup's schema template; it is not a dependency for logging dives or exporting unrelated formats.
- Exports can contain locations, contacts, credential identifiers, and health-related notes; private access and careful handling remain required.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to download DiveMate, Divetracx JSON, CSV, UDDF, and Subsurface exports from the existing export settings.
- **FR-002**: Native JSON backup MUST identify its backup format and version and include agencies, divers, dive sites, buddies, buddy certifications and agency memberships, equipment, equipment sets and their items, profile certifications and agency memberships, shops, boats, dive types, dives, dive-buddy and dive-equipment assignments, profile samples, dive events, tanks, pictures, and import runs, including their historical state/progress. It is not a complete database backup and does not include current integration configuration or checkpoints, external-record provenance, or assistant settings and audit history.
- **FR-003**: CSV export MUST produce one joined row per dive with its supported related values and inline samples, escape field contents, and neutralize formula-like text without altering numeric measurements.
- **FR-004**: UDDF export MUST use the supported 3.2.3 format and include available diver, site, dive, and profile data with escaped content.
- **FR-005**: Subsurface export MUST use the supported native format 3 representation and preserve supported location, tank, people, tag, gas-change, and profile information.
- **FR-006**: DiveMate export MUST rebuild supported tables from canonical data using the configured schema template, including dives not originally imported from DiveMate.
- **FR-007**: Publishing a DiveMate backup to Drive MUST require an explicit owner action and confirmation and MUST NOT run automatically after import or synchronization.
- **FR-008**: Export or publication failures MUST be reported; access to personal-data exports MUST remain within the existing private application boundary.

### Key Entities

- **Export snapshot**: The canonical records collected for an export.
- **Backup or interchange file**: A representation with a declared format and its supported coverage.
- **DiveMate publication**: An explicitly requested replacement of the configured external backup file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All five supported formats can represent a controlled logbook; CSV contains exactly one row per dive and the native backup includes exactly the 22 logbook collections listed in FR-002, with no promise to include every database table.
- **SC-002**: Supported special-character and formula-like text examples are correctly escaped or neutralized without changing the known numeric measurements.
- **SC-003**: A Subsurface export can be parsed again with the supported sites, tanks, people, gas changes, and recorded samples represented.
- **SC-004**: An import run alone causes zero external backup replacements, and cancelling publication causes zero replacements.

## Assumptions

- This specifies the export directions already implemented, not a new restore, backup scheduler, or import format.
- Drive access and the DiveMate schema template are owner-configured external dependencies; preservation of Drive revision history is a provider behavior, not a new Divetracx storage guarantee.
- Canonical dive behavior is covered by [Canonical Dive Logbook](../001-dive-logbook/spec.md), and supported import directions by [Import Synchronization](../002-import-synchronization/spec.md).
- Acceptance scenarios describe baseline contracts; this documentation task does not export private database content or publish to Drive.
