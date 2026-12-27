# Feature Specification: OpenDiving Synchronization

**Feature Branch**: None yet; specification only.
**Created**: 2026-12-27
**Status**: Draft; planned feature, not implemented.
**Input**: Keep a Divetracx logbook and an OpenDiving account in step through a built-in integration, one direction first, two-way later without automatic merging.
**Depends on**: [Integration Layer](../010-integration-layer/spec.md).
**Related**: [Roadmap](../../roadmap.md#-opendiving-sync), [Import Synchronization](../002-import-synchronization/spec.md), [Data Portability](../006-data-portability/spec.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish my logbook to OpenDiving (Priority: P1)

As the owner, I can connect an OpenDiving account and have my Divetracx dives appear there and stay current, without anything in Divetracx being changed.

**Why this priority**: Divetracx already gathers DiveMate, Garmin, and Subsurface records, so it holds the complete logbook. Sending it out cannot damage that logbook, which makes this the safest first step.
**Independent Test**: Connect a test OpenDiving account, synchronize a non-personal logbook, edit one dive in Divetracx, synchronize again, and compare both sides.

**Acceptance Scenarios**:

1. **Given** an OpenDiving address and access key, **When** I connect, **Then** the connection is verified and I see which account it belongs to before anything is sent.
2. **Given** a connected account and the direction "Divetracx to OpenDiving", **When** I synchronize, **Then** each selected dive appears once in OpenDiving with its supported details.
3. **Given** a dive already sent, **When** I edit it in Divetracx and synchronize again, **Then** the same OpenDiving dive is updated and no second copy is created.
4. **Given** nothing changed since the last run, **When** I synchronize, **Then** nothing is sent and the run reports every dive as unchanged.
5. **Given** this direction, **When** any run finishes, **Then** no Divetracx record was created, changed, or removed by it.

### User Story 2 - Bring my OpenDiving dives into Divetracx (Priority: P2)

As the owner, I can instead make OpenDiving the source and have its dives arrive in Divetracx like any other import.

**Why this priority**: It serves owners who log in OpenDiving and want a self-hosted copy, and it is the second half that two-way synchronization needs.
**Independent Test**: Synchronize a test account into an empty logbook, then into one that already holds some of the same dives.

**Acceptance Scenarios**:

1. **Given** the direction "OpenDiving to Divetracx", **When** I synchronize, **Then** OpenDiving dives become Divetracx dives with their supported details, following the existing incremental-import rules.
2. **Given** a dive that already exists in Divetracx from another source, **When** the same dive arrives from OpenDiving, **Then** it is attached to the existing dive instead of duplicated, or listed for my decision when the match is uncertain.
3. **Given** this direction, **When** any run finishes, **Then** nothing in OpenDiving was created, changed, or removed by it.

### User Story 3 - Synchronize both ways and decide conflicts myself (Priority: P3)

As the owner, I can let changes flow in both directions, and when the same dive changed on both sides I choose which version to keep.

**Why this priority**: It is the most convenient mode and the only one that can lose data, so it comes after both single directions work.
**Independent Test**: With two-way synchronization on, edit one dive only in Divetracx, another only in OpenDiving, and a third on both sides; synchronize; then resolve the third.

**Acceptance Scenarios**:

1. **Given** a dive changed on one side only since the last run, **When** I synchronize, **Then** the change is applied to the other side.
2. **Given** a dive changed on both sides since the last run, **When** I synchronize, **Then** neither side is changed for that dive, it is listed as a conflict, and all other dives synchronize normally.
3. **Given** a listed conflict, **When** I open it, **Then** I see both versions and what differs, and I can keep the Divetracx version or the OpenDiving version.
4. **Given** my choice, **When** I confirm, **Then** the chosen version replaces the other one and the dive synchronizes normally from then on.
5. **Given** a dive that exists on one side and was removed from the other after having been synchronized, **When** I synchronize, **Then** nothing is deleted and the dive is listed for my decision.
6. **Given** unresolved items, **When** I look at the integration, **Then** I see how many are waiting.

### User Story 4 - Control and diagnose the connection (Priority: P2)

As the owner, I can choose what is synchronized, run it on a schedule, and understand each run.

**Why this priority**: The same visibility the other integrations give must hold here, especially because this one can write to another service.
**Independent Test**: Run manually and on schedule, switch an optional record kind off, use an invalid access key, and disconnect.

**Acceptance Scenarios**:

1. **Given** a connected account, **When** I open the integration, **Then** I see its direction, last run, and the record kinds I can switch on or off.
2. **Given** a manual or scheduled run, **When** I inspect history, **Then** I see its trigger, direction, status, counts of sent, received, unchanged, skipped, and conflicting dives, and any error.
3. **Given** an access key that stopped working or an unreachable OpenDiving address, **When** a run starts, **Then** it fails with an explanation and changes nothing on either side.
4. **Given** a connection, **When** I change its direction, **Then** I am told what the new direction may change and must confirm before the next run.
5. **Given** a connection, **When** I disconnect, **Then** the access key is forgotten and dives on both sides stay as they are.

### Edge Cases

- Details one side cannot store are not sent and are never treated as removed: trips, species, and separate recordings per computer exist only in OpenDiving; photos and signature images exist only in Divetracx.
- A difference caused only by rounding, units, or such unsupported details is not a change and never a conflict.
- Dives that existed on both sides before the first synchronization are paired by start time and depth; uncertain pairs are listed for a decision instead of being linked or duplicated silently.
- Dives merged or split on one side after synchronization are listed for a decision.
- A run interrupted part-way can be repeated without creating duplicates.
- The read-only demo offers no connection.
- A full import in Divetracx resets what it knows about earlier runs; the next OpenDiving run then pairs dives again instead of sending everything as new.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to connect one OpenDiving account by address and access key, see the connected account, and disconnect.
- **FR-002**: The owner MUST choose one direction: Divetracx to OpenDiving, OpenDiving to Divetracx, or both ways. New connections MUST default to Divetracx to OpenDiving.
- **FR-003**: In a single direction, a run MUST NOT create, change, or remove anything on the source side.
- **FR-004**: Every synchronized dive MUST stay linked to its counterpart so that later runs update it instead of creating a copy.
- **FR-005**: Runs MUST be repeatable: unchanged dives are skipped and an interrupted run can be repeated safely.
- **FR-006**: No run MUST delete a dive on either side. A dive missing on one side after it was synchronized MUST be listed for the owner.
- **FR-007**: Dives arriving in Divetracx MUST follow the existing import rules, including matching against dives from other sources and preserving manually created or merely matched records.
- **FR-008**: In both-ways mode, a dive changed on both sides since its last synchronization MUST be left untouched on both sides and listed as a conflict; other dives MUST continue to synchronize.
- **FR-009**: The owner MUST be able to compare both versions of a conflicting dive and keep one of them as a whole. Automatic merging of the two versions MUST NOT happen.
- **FR-010**: Details the receiving side cannot store MUST NOT be sent, MUST NOT count as changes, and MUST NOT be cleared on the side that holds them.
- **FR-011**: Uncertain pairings of existing dives MUST be listed for the owner instead of being linked or duplicated automatically.
- **FR-012**: Manual and scheduled runs MUST behave identically, record distinct triggers, and appear in history with direction, status, counts, and available errors.
- **FR-013**: A failed connection or run MUST explain the failure and MUST NOT leave a dive partly written on either side.
- **FR-014**: The access key MUST stay on the server, MUST NOT be shown again after it is saved, and MUST be removed on disconnect.
- **FR-015**: Changing direction MUST require confirmation that names what the new direction may change.
- **FR-016**: The owner MUST be able to exchange dives with OpenDiving as DiveJSON files, without connecting an account.

### Key Entities

- **OpenDiving connection**: Address, verified account, direction, selected record kinds, schedule, and last run.
- **Dive link**: The pairing of one Divetracx dive with one OpenDiving dive, with what both looked like when last synchronized.
- **Review item**: A dive waiting for the owner: a conflict, a dive missing on one side, an uncertain pairing, or a merged or split dive.
- **Synchronization run**: Trigger, direction, status, counts, and error.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Synchronizing a 500-dive example logbook to an empty account produces exactly 500 dives there; repeating it produces zero new and zero changed dives.
- **SC-002**: In each single direction, the source side is identical before and after every run.
- **SC-003**: Across all exercised runs, zero dives are deleted on either side.
- **SC-004**: With one dive edited on each side and one on both, a both-ways run applies the two single-sided edits, changes neither version of the third, and lists exactly one conflict.
- **SC-005**: After the owner resolves a conflict, both sides show the chosen version and the next run reports no conflict.
- **SC-006**: A dive sent to OpenDiving and returned unchanged causes zero changes and zero conflicts in Divetracx.
- **SC-007**: A run with an invalid access key changes nothing on either side and shows the reason in history.

## Assumptions

- OpenDiving keeps offering account access keys and the ability to read, create, and update single dives with stable identities. Its dive list, read, create, and update operations were seen in the [reviewed source](https://github.com/opendiving/opendiving-api/blob/2948245ee70ce6d85a62267bcc255ebb5996c458/src/app/api/v1/dives.py); their request details were not reviewed.
- The first version synchronizes dives with the details that belong to them: profile, cylinders and gases, site, and buddies. Standalone equipment, certifications, trips, and courses are out of scope.
- Conflicts are resolved per dive, not per field.
- One OpenDiving account per Divetracx logbook.
- Whether OpenDiving reports when a dive last changed is unknown; if it does not, runs compare every dive and take longer.
- Stories are ordered for delivery: each can ship and be useful without the later ones.
