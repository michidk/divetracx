# Feature Specification: Integration Layer

**Feature Branch**: None yet; specification only.
**Created**: 2026-12-27
**Status**: Implemented with the gaps listed under [Implementation status](#implementation-status).
**Input**: Build a shared synchronization layer and one import/export model, and move DiveMate, Garmin, Subsurface, and the file exporters onto it before adding further integrations.
**Related**: [Issue #93](https://github.com/michidk/divetracx/issues/93), [Import Synchronization](../002-import-synchronization/spec.md), [Data Portability](../006-data-portability/spec.md), [OpenDiving Synchronization](../009-opendiving-sync/spec.md), which depends on this.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Everything I have keeps working (Priority: P1)

As the owner, after the move my DiveMate, Garmin, and Subsurface imports, my scheduled synchronization, my exports, and my existing history behave as before.

**Why this priority**: The move touches every way data enters or leaves the logbook. It is only acceptable if nothing the owner relies on changes or is lost.
**Independent Test**: Take a logbook with records from all three sources and an import history, upgrade it, then repeat each import and each export and compare with the results from before.

**Acceptance Scenarios**:

1. **Given** a logbook imported before the move, **When** I upgrade, **Then** every dive, source association, synchronization checkpoint, entity selection, and history entry is still there.
2. **Given** the same source input as before the move, **When** I repeat an incremental import, **Then** every record is reported as unchanged and nothing is duplicated.
3. **Given** each export format offered today, **When** I export, **Then** I get the same content as before the move for the same logbook.
4. **Given** a saved Garmin connection, **When** I upgrade, **Then** it stays connected without signing in again.
5. **Given** the scheduled job and the manual button, **When** either runs, **Then** both still run the same synchronization and record their own trigger.

### User Story 2 - One model for data coming in and going out (Priority: P1)

As the owner, I see every integration in one place with what it can do: bring records in, send records out, from a file or through an account.

**Why this priority**: Today incoming connectors and outgoing file formats are separate things with separate rules. Further integrations, and any that work in both directions, need one model.
**Independent Test**: Open the integrations page and check each existing source and format against what it can do; use one that does both directions.

**Acceptance Scenarios**:

1. **Given** the integrations page, **When** I look at an integration, **Then** I see which of these it supports: import from a file, import from an account, export to a file, and send to an account.
2. **Given** an integration that supports both directions, such as DiveMate or Subsurface, **When** I open it, **Then** import and export are offered together instead of in two unrelated places.
3. **Given** a format that is export-only today, **When** I look at it, **Then** it appears in the same list and clearly shows that import is not offered.
4. **Given** an integration that needs a connection, **When** I connect or disconnect, **Then** it works the same way for every integration and the secret is never shown again.
5. **Given** an ability an integration does not have, **When** it is requested, **Then** the request is refused with an explanation instead of failing part-way.

### User Story 3 - Replacing one source leaves the others alone (Priority: P1)

As the owner, when I fully re-import one source, records and synchronization progress from my other sources are untouched.

**Why this priority**: Today a full import replaces the produced records of every source and resets every checkpoint. With an outgoing integration that would also erase which dive belongs to which remote dive and cause duplicates there.
**Independent Test**: With records from two sources and one outgoing integration, fully re-import the first source and inspect the other two.

**Acceptance Scenarios**:

1. **Given** records produced by two sources, **When** I fully re-import one, **Then** only records produced by that source are replaced.
2. **Given** a dive that two sources contributed to, **When** I fully re-import one of them, **Then** the dive stays, keeps the other source's contribution, and is refreshed from the re-imported source.
3. **Given** other integrations with their own progress and pairings, **When** I fully re-import one source, **Then** their progress and pairings are unchanged.
4. **Given** a full re-import that fails, **When** it stops, **Then** the logbook is as it was before.

### User Story 4 - One history for every run (Priority: P2)

As the owner, I can see every run in one history, whichever direction it went.

**Why this priority**: Outgoing work is invisible today. Sending data to another service must be at least as traceable as importing it.
**Independent Test**: Run an import, a file export, and a publication to an account, then read the history.

**Acceptance Scenarios**:

1. **Given** any run, **When** I open history, **Then** I see its integration, direction, trigger, status, counts, and any error.
2. **Given** a publication to an account, such as sending a DiveMate backup to Drive, **When** it finishes, **Then** it appears in history like an import does.
3. **Given** a run in progress, **When** another run that could change the same records is started, **Then** it is refused, as two imports are today.
4. **Given** a run that fails or times out, **When** I look at it, **Then** its progress was not advanced and the reason is shown.

### User Story 5 - My edits and my decisions are respected (Priority: P2)

As the owner, a later import does not silently undo a value I corrected, and anything the system cannot decide safely is put in front of me.

**Why this priority**: Today a changed source value can overwrite an owner's edit. That is tolerable with one-way imports and unacceptable once data flows in both directions.
**Independent Test**: Import a dive, correct one value, change a different value at the source, change the corrected value at the source, and import again.

**Acceptance Scenarios**:

1. **Given** a value I edited after it was imported, **When** the source later changes a different value on the same dive, **Then** the new source value is applied and my edit stays.
2. **Given** a value I edited, **When** the source later changes that same value, **Then** my edit stays and the difference is listed for my decision.
3. **Given** a listed difference, **When** I choose my value or the source's value, **Then** the choice is applied and remembered, so the same difference is not listed again.
4. **Given** a record that cannot be matched with confidence, **When** a run meets it, **Then** it is listed for my decision instead of being linked or duplicated silently.
5. **Given** items waiting for a decision, **When** I open the integrations page, **Then** I see how many there are and can work through them.

### User Story 6 - Adding an integration means writing only its own part (Priority: P3)

As a contributor, I add an integration by describing what it can do and how its data maps to the logbook; scheduling, history, pairing, change detection, and connection handling come from the layer.

**Why this priority**: This is what makes "more integrations" affordable. It matters after the existing ones have been moved.
**Independent Test**: Add a small example integration for a documented format following the written checklist, without changing shared code.

**Acceptance Scenarios**:

1. **Given** the documented checklist, **When** I add an integration, **Then** I write no code of my own for run history, locking, scheduling, repeat detection, or secret storage.
2. **Given** an integration that only sends data out, **When** I add it, **Then** I do not have to supply import behavior, and the reverse.
3. **Given** an integration whose records are not dives, such as a photo service, **When** I describe it, **Then** the model has a place for it without pretending it is an import.

### Edge Cases

- History entries, checkpoints, and source associations created before the move must stay readable and usable afterwards; the upgrade must be repeatable if it is interrupted.
- An integration that is listed but not configured in this deployment still appears, with what is missing.
- The read-only demo shows the integrations and refuses every run.
- A dive merged from several sources keeps each source's contribution through the move and through a scoped re-import.
- Existing download addresses for exports keep working.
- A decision the owner already made must survive later runs and a scoped re-import of that source.
- Entity switches keep their current meaning: switching a kind off stops future runs from touching it and removes nothing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: After the move, DiveMate, Garmin, and Subsurface imports and all current export formats MUST produce the same results as before for the same input, except where this specification changes a rule.
- **FR-002**: The upgrade MUST keep all existing dives, source associations, checkpoints, entity selections, saved connections, and run history, without requiring the owner to import or sign in again.
- **FR-003**: Every integration MUST declare which abilities it has among: import from a file, import from an account, export to a file, and send to an account. The existing sources and file formats MUST all be described this way.
- **FR-004**: An ability an integration does not declare MUST be refused before any data is read or written.
- **FR-005**: The model MUST allow integrations whose records are not dives, with a photo service as the worked example, without treating them as imports. Building such an integration is not part of this feature.
- **FR-006**: Connecting, checking, and disconnecting an account MUST work the same way for every integration. Secrets MUST stay on the server, MUST NOT be shown again after saving, and MUST be removed on disconnect.
- **FR-007**: A full re-import MUST replace only records produced by the selected integration and reset only that integration's progress. Records with another producing source or no source MUST remain.
- **FR-008**: The pairing between a logbook record and its counterpart in an integration MUST survive runs of other integrations, including their full re-imports.
- **FR-009**: Every run in either direction MUST be recorded with integration, direction, trigger, status, counts, and available error, in one history.
- **FR-010**: Manual and scheduled runs MUST use the same behavior and record distinct triggers.
- **FR-011**: Runs that could change the same records MUST NOT overlap. A failed or timed-out run MUST NOT advance progress.
- **FR-012**: For every paired record, the layer MUST remember what the record looked like when last synchronized, so it can tell which side changed.
- **FR-013**: An incoming change MUST NOT overwrite a value the owner edited after the last synchronization. When both changed, the owner's value stays and the difference MUST be listed for a decision.
- **FR-014**: The owner MUST be able to see, decide, and dismiss listed items: differing values and uncertain matches. Decisions MUST be remembered.
- **FR-015**: Incremental runs MUST stay additive and repeatable: unchanged records are skipped and nothing is deleted because it disappeared from a source.
- **FR-016**: Entity selection, with required and dependent kinds, MUST apply to every integration in both directions.
- **FR-017**: The repository MUST document the chosen design, the alternatives considered, and a checklist for adding an integration.
- **FR-018**: Core logbook use MUST NOT require any integration to be configured.

### Key Entities

- **Integration**: A source or destination, with the abilities it declares and the record kinds it handles.
- **Connection**: The saved address, account, and secret of an integration that needs one, with its status.
- **Record pairing**: The association between a logbook record and its counterpart in one integration, including whether the integration produced the record or only matched it, and what it looked like when last synchronized.
- **Run**: One piece of work for one integration: direction, trigger, status, counts, error, and progress.
- **Decision item**: Something a run could not settle: a value changed on both sides or an uncertain match, with the owner's choice once made.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a controlled example of each source, the logbook after importing through the new layer is identical to the logbook produced before the move.
- **SC-002**: For the same logbook, each export format produces the same content before and after the move, apart from the export time.
- **SC-003**: Upgrading an existing logbook loses zero dives, zero source associations, and zero history entries, and the first repeated import reports zero new records.
- **SC-004**: With records from two sources, a full re-import of one changes zero records and zero progress belonging to the other.
- **SC-005**: A value edited by the owner survives 100% of later imports in which the source did not change that same value, and is never replaced without the owner's choice when it did.
- **SC-006**: Every run exercised in either direction appears in history with its direction and trigger.
- **SC-007**: A new example integration can be added by following the checklist without modifying shared layer code.

## Assumptions

- The work is delivered in steps that each leave the application working: scoped re-import first, then the shared model and the move of existing integrations, then change tracking and decisions.
- A public plugin SDK, loading integrations at run time, a separate job service, and new vendor integrations are out of scope. Integrations stay part of the application and are listed in the codebase.
- The existing single-owner deployment, private-data rules, and server-only credential handling continue to apply.
- This specification changes two rules of the [import baseline](../002-import-synchronization/spec.md): full re-import becomes scoped to one integration, and owner edits to source-produced values are preserved. Everything else in that baseline stays.
- Direct downloads from dive computers and offline synchronization are not designed here.

## Implementation status

Built: scoped re-import, the shared ability model with file exporters as
integrations, one run history for both directions, the shared connection
store with Garmin moved onto it, protection of owner-edited values with a
decision list, and the contributor checklist.

Gaps against this specification:

- **User Story 5, scenario 4 and FR-011/FR-014 (uncertain matches):** no
  integration reports an uncertain match yet, so the decision list only holds
  differing values.
- **FR-013:** protection covers the values of dives, sites, buddies,
  equipment, certifications, and the diver profile. A dive's tanks, buddies,
  gear links, and profile samples are not protected.
- **Edge case, decisions surviving a scoped re-import:** a full import deletes
  and recreates the records that source produced, so edits and decisions on
  them are dropped.
- **FR-006:** the store is shared, but connecting and disconnecting still use
  each integration's own screen; only Garmin has one.
- **FR-005 and User Story 6, scenario 3:** the model does not yet have a role
  for integrations whose records are not dives; that is left to the Immich
  design.
