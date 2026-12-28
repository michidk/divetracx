# Feature Specification: OpenDiving Synchronization

**Feature Branch**: None; built on `main`.
**Created**: 2026-12-27
**Updated**: 2026-12-28: two-way synchronization is the goal, covering every record kind both sides can store.
**Status**: Implemented with the gaps listed under [Implementation status](#implementation-status).
**Input**: Keep a Divetracx logbook and an OpenDiving account in step both ways through a built-in integration, for everything both sides can store, with conflicts decided by the owner instead of merged automatically.
**Depends on**: [Integration Layer](../010-integration-layer/spec.md).
**Related**: [Roadmap](../../roadmap.md#-opendiving-sync), [Import Synchronization](../002-import-synchronization/spec.md), [Data Portability](../006-data-portability/spec.md).

## Synchronized records

Every record kind that both sides can store is synchronized, together with the links between records:

| Divetracx | OpenDiving | Includes |
|---|---|---|
| Dive | Dive | Profile samples and events, cylinders and gases, buddies, equipment used, and site |
| Dive site | Dive site | Name, location, and notes |
| Buddy | Person | Name and the details both sides store |
| Certification | Certification | Agency, level, number, dates, instructor, and front and back card images |
| Equipment | Gear item | Manufacturer, model, serial number, purchase, and service dates |
| Equipment set | Gear set | Name and member items |

Record kinds that only one side has stay on that side and are never treated as removed. The field mapping settled during planning may move a detail between these lists:

- **Only in OpenDiving**: trips, courses, tags, species, gear service history, contacts, and separate recordings per computer.
- **Only in Divetracx**: dive photos, signature images, buddies' certifications and agency memberships, shops, and boats.

## User Scenarios & Testing *(mandatory)*

Stories 1 to 3 are delivered in order and together form the first release. The single directions are the building blocks of two-way synchronization and remain selectable modes.

### User Story 1 - Publish my logbook to OpenDiving (Priority: P1)

As the owner, I can connect an OpenDiving account and have my Divetracx records appear there and stay current, without anything in Divetracx being changed.

**Why this priority**: Divetracx already gathers DiveMate, Garmin, and Subsurface records, so it holds the complete logbook. Sending it out cannot damage that logbook, which makes this the safest first building block.
**Independent Test**: Connect a test OpenDiving account, synchronize a non-personal logbook with dives, sites, buddies, certifications, and equipment, edit one record of each kind in Divetracx, synchronize again, and compare both sides.

**Acceptance Scenarios**:

1. **Given** an OpenDiving address and access key, **When** I connect, **Then** the connection is verified and I see which account it belongs to before anything is sent.
2. **Given** a connected account and the direction "Divetracx to OpenDiving", **When** I synchronize, **Then** each selected record appears once in OpenDiving with its supported details, and each dive refers to the synchronized site, buddies, and equipment.
3. **Given** a record already sent, **When** I edit it in Divetracx and synchronize again, **Then** the same OpenDiving record is updated and no second copy is created.
4. **Given** nothing changed since the last run, **When** I synchronize, **Then** nothing is sent and the run reports every record as unchanged.
5. **Given** this direction, **When** any run finishes, **Then** no Divetracx record was created, changed, or removed by it.

### User Story 2 - Bring my OpenDiving records into Divetracx (Priority: P1)

As the owner, I can instead make OpenDiving the source and have its records arrive in Divetracx like any other import.

**Why this priority**: It serves owners who log in OpenDiving and want a self-hosted copy, and it is the second half that two-way synchronization needs.
**Independent Test**: Synchronize a test account into an empty logbook, then into one that already holds some of the same dives, sites, buddies, and certifications.

**Acceptance Scenarios**:

1. **Given** the direction "OpenDiving to Divetracx", **When** I synchronize, **Then** OpenDiving records become Divetracx records with their supported details, following the existing incremental-import rules.
2. **Given** a record that already exists in Divetracx from another source, **When** the same record arrives from OpenDiving, **Then** it is attached to the existing record instead of duplicated, or listed for my decision when the match is uncertain.
3. **Given** this direction, **When** any run finishes, **Then** nothing in OpenDiving was created, changed, or removed by it.

### User Story 3 - Synchronize both ways and decide conflicts myself (Priority: P1)

As the owner, I can let changes flow in both directions, and when the same record changed on both sides I choose which version to keep.

**Why this priority**: It is the goal of this integration. It comes last in delivery because it is the only mode that can lose data, so both single directions must work first.
**Independent Test**: With two-way synchronization on, edit one dive and one certification only in Divetracx, another of each only in OpenDiving, and a third of each on both sides; synchronize; then resolve the conflicts.

**Acceptance Scenarios**:

1. **Given** a record changed on one side only since the last run, **When** I synchronize, **Then** the change is applied to the other side.
2. **Given** a record changed on both sides since the last run, **When** I synchronize, **Then** neither side is changed for that record, it is listed as a conflict, and all other records synchronize normally.
3. **Given** a listed conflict, **When** I open it, **Then** I see both versions and what differs, and I can keep the Divetracx version or the OpenDiving version.
4. **Given** my choice, **When** I confirm, **Then** the chosen version replaces the other one and the record synchronizes normally from then on.
5. **Given** a record that exists on one side and was removed from the other after having been synchronized, **When** I synchronize, **Then** nothing is deleted and the record is listed for my decision.
6. **Given** unresolved items, **When** I look at the integration, **Then** I see how many are waiting.

### User Story 4 - Control and diagnose the connection (Priority: P2)

As the owner, I can choose what is synchronized, run it on a schedule, and understand each run.

**Why this priority**: The same visibility the other integrations give must hold here, especially because this one can write to another service.
**Independent Test**: Run manually and on schedule, switch an optional record kind off, use an invalid access key, and disconnect.

**Acceptance Scenarios**:

1. **Given** a connected account, **When** I open the integration, **Then** I see its direction, last run, and the record kinds I can switch on or off.
2. **Given** a manual or scheduled run, **When** I inspect history, **Then** I see its trigger, direction, status, counts of sent, received, unchanged, skipped, and conflicting records per kind, and any error.
3. **Given** an access key that stopped working, lacks write permission, or an unreachable OpenDiving address, **When** a run starts, **Then** it fails with an explanation and changes nothing on either side.
4. **Given** a connection, **When** I change its direction, **Then** I am told what the new direction may change and must confirm before the next run.
5. **Given** a connection, **When** I disconnect, **Then** the access key is forgotten and records on both sides stay as they are.

### Edge Cases

- Details one side cannot store are not sent and are never treated as removed; see [Synchronized records](#synchronized-records).
- A difference caused only by rounding, units, or such unsupported details is not a change and never a conflict.
- Records that existed on both sides before the first synchronization are paired: dives by start time and depth, sites by name and location, buddies by name, certifications by agency, level, and number, equipment by manufacturer, model, and serial number. Uncertain pairs are listed for a decision instead of being linked or duplicated silently.
- Records merged or split on one side after synchronization are listed for a decision.
- A dive whose site, buddy, or equipment is switched off or waiting for a decision is synchronized without that reference instead of creating it.
- A run interrupted part-way can be repeated without creating duplicates.
- The read-only demo offers no connection.
- A full import in Divetracx resets what it knows about earlier runs; the next OpenDiving run then pairs records again instead of sending everything as new.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to connect one OpenDiving account by address and access key, see the connected account, and disconnect.
- **FR-002**: The owner MUST choose one direction: Divetracx to OpenDiving, OpenDiving to Divetracx, or both ways. New connections MUST default to Divetracx to OpenDiving until the owner confirms another direction.
- **FR-003**: In a single direction, a run MUST NOT create, change, or remove anything on the source side.
- **FR-004**: Every synchronized record of every kind in [Synchronized records](#synchronized-records) MUST stay linked to its counterpart so that later runs update it instead of creating a copy.
- **FR-005**: Runs MUST be repeatable: unchanged records are skipped and an interrupted run can be repeated safely.
- **FR-006**: No run MUST delete a record on either side. A record missing on one side after it was synchronized MUST be listed for the owner.
- **FR-007**: Records arriving in Divetracx MUST follow the existing import rules, including matching against records from other sources and preserving manually created or merely matched records.
- **FR-008**: In both-ways mode, a record changed on both sides since its last synchronization MUST be left untouched on both sides and listed as a conflict; other records MUST continue to synchronize.
- **FR-009**: The owner MUST be able to compare both versions of a conflicting record and keep one of them as a whole. Automatic merging of the two versions MUST NOT happen.
- **FR-010**: Details the receiving side cannot store MUST NOT be sent, MUST NOT count as changes, and MUST NOT be cleared on the side that holds them.
- **FR-011**: Uncertain pairings of existing records MUST be listed for the owner instead of being linked or duplicated automatically.
- **FR-012**: Manual and scheduled runs MUST behave identically, record distinct triggers, and appear in history with direction, status, counts, and available errors.
- **FR-013**: A failed connection or run MUST explain the failure and MUST NOT leave a record partly written on either side.
- **FR-014**: The access key MUST stay on the server, MUST NOT be shown again after it is saved, and MUST be removed on disconnect.
- **FR-015**: Changing direction MUST require confirmation that names what the new direction may change.
- **FR-016**: The owner MUST be able to exchange dives with OpenDiving as DiveJSON files, without connecting an account.
- **FR-017**: Records a dive refers to (site, buddies, equipment) MUST be synchronized before the dive, so the dive on the receiving side refers to the synchronized counterparts.
- **FR-018**: Certification card images MUST be synchronized with their certification, and a changed image MUST count as a change of that certification.

### Key Entities

- **OpenDiving connection**: Address, verified account, direction, selected record kinds, schedule, and last run.
- **Record link**: The pairing of one Divetracx record with one OpenDiving record of a kind in [Synchronized records](#synchronized-records), with what both looked like when last synchronized.
- **Review item**: A record waiting for the owner: a conflict, a record missing on one side, an uncertain pairing, or a merged or split record.
- **Synchronization run**: Trigger, direction, status, counts per record kind, and error.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Synchronizing a 500-dive example logbook with its sites, buddies, certifications, and equipment to an empty account produces exactly the same number of records of each kind there; repeating it produces zero new and zero changed records.
- **SC-002**: In each single direction, the source side is identical before and after every run.
- **SC-003**: Across all exercised runs, zero records are deleted on either side.
- **SC-004**: With one record edited on each side and one on both, a both-ways run applies the two single-sided edits, changes neither version of the third, and lists exactly one conflict; this holds for dives and certifications alike.
- **SC-005**: After the owner resolves a conflict, both sides show the chosen version and the next run reports no conflict.
- **SC-006**: A record sent to OpenDiving and returned unchanged causes zero changes and zero conflicts in Divetracx.
- **SC-007**: A run with an invalid access key changes nothing on either side and shows the reason in history.

## Assumptions

- OpenDiving keeps offering account access keys with read and write permission, and list, read, create, and update operations with stable identities for [dives](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dives.py), [dive sites](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dive_sites.py), [people](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/people.py), [certifications and their card files](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/certifications.py), [gear items](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/gear_items.py), and [gear sets](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/gear_sets.py). None of these refuse API keys at the reviewed revision. Field-level request details were not reviewed; the field mapping is settled during planning.
- Conflicts are resolved per record, not per field.
- One OpenDiving account per Divetracx logbook.
- Whether OpenDiving reports when a record last changed is unknown; if it does not, runs compare every record and take longer.
- Stories 1 to 3 are delivered in order; each can ship and be useful without the later ones, but the integration is complete only with two-way synchronization.

## Implementation status

Built: the connection with address and API key, the three directions with
confirmation, links for every record kind in the table above, repeatable runs
that skip unchanged records, conflict, uncertain-pairing and missing-record
lists with owner decisions that the next run applies, card images with their
certification, profiles received with OpenDiving dives, a scheduled CronJob
next to the **Sync now** button, and run history with counts per kind.

Gaps against this specification:

- **FR-016 (DiveJSON files):** not built. Exchanging files without an account
  still needs a DiveJSON reader and writer.
- **Profiles from Divetracx:** OpenDiving accepts profiles only as uploaded
  files or DiveJSON imports, so profiles are received but not sent yet.
- **Fields:** visibility, current, waves, and weather are not synchronized.
  Equipment carries name, brand, type, notes, and archived state; model,
  serial number, purchase, and service dates stay on their side. Saved
  OpenDiving Commons sites accept only notes from their owner.
- **FR-007 (provenance):** records received from OpenDiving are linked in the
  sync tables, not in the import source associations other integrations use.
- **FR-013 (partial writes):** local writes are transactional. A record sent to
  OpenDiving with card images takes several requests; if one fails, the run
  reports it and the next run sends the rest.
