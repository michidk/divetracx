# Feature Specification: Equipment and Media

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document existing equipment records, reusable gear sets, and shared photograph and portrait handling.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Keep an equipment inventory (Priority: P1)

As the owner, I can maintain equipment details and inspect where an item was used.

**Why this priority**: Equipment identity, ownership, and service information belong with the diving history.
**Independent Test**: Create an item with ownership and service details, attach it
to a dive, edit a field, and inspect its detail and dive history.

**Acceptance Scenarios**:

1. **Given** a named item, **When** I save supported category, manufacturer, model, serial, weight, purchase, service, retirement, and note fields, **Then** they remain available on its detail page.
2. **Given** an item used on dives, **When** I inspect it, **Then** its associated diving history is available.
3. **Given** a negative weight or price, **When** I save, **Then** the invalid value is rejected rather than stored.

### User Story 2 - Reuse a gear set (Priority: P2)

As the owner, I can group equipment into reusable sets and apply a set while logging a dive.

**Why this priority**: Repeated equipment selections should not require rebuilding the same list.
**Independent Test**: Create a set, change its ordered membership, apply it in a
dive editor, and inspect the resulting selected equipment.

**Acceptance Scenarios**:

1. **Given** existing equipment, **When** I save a named set with selected items, **Then** its membership and order are retained without duplicate items.
2. **Given** an existing set, **When** I change its members, **Then** the saved set reflects the replacement membership rather than accumulating stale selections.
3. **Given** a set in the dive editor, **When** I apply it, **Then** its equipment can be attached to the dive as ordinary equipment assignments.
4. **Given** a set I no longer need, **When** I confirm deletion, **Then** the set is removed without treating its individual equipment items as deleted inventory.

### User Story 3 - Attach and manage pictures (Priority: P2)

As the owner, I can keep photographs with dives, sites, and gear, and choose portraits for myself and buddies.

**Why this priority**: Visual records and portraits make the logbook recognisable without relying on vendor storage.
**Independent Test**: Upload supported images to each target type, replace a
portrait, and remove a gallery photograph using non-personal images.

**Acceptance Scenarios**:

1. **Given** an existing dive, site, or gear item, **When** I upload supported photographs, **Then** they are associated with that record, with original images retained and thumbnails generated.
2. **Given** an owner or buddy portrait, **When** I upload one replacement image, **Then** it becomes the current portrait rather than adding a second active portrait.
3. **Given** an unsupported image, an image exceeding 25 MB, no files, or a nonexistent target, **When** I upload, **Then** the request is rejected with a reason.
4. **Given** a picture selected for removal, **When** I remove it, **Then** its logbook association and source references are removed and stored original and thumbnail cleanup is attempted; a storage cleanup failure does not restore the removed record.
5. **Given** the same photograph uploaded twice to the same target, **When** I remove one picture, **Then** cleanup attempts to delete the shared original and thumbnail even though the other picture association remains; the remaining association can therefore reference missing objects.

### Edge Cases

- Gear can have no dive history, price, serial, service date, or photograph.
- Repeated item selections do not duplicate set membership or dive equipment assignments.
- An inactive or retired designation records equipment state; it is not an automatic safety assessment or notification service.
- Portrait uploads accept one image at a time; missing portraits use the existing diver illustration.
- Image uploads require existing record targets; deleting a record reference and deleting stored objects have different failure boundaries.
- Repeated same-content gallery uploads to the same target share stored objects. Cleanup is not reference-aware and can break a remaining duplicate; preservation of other picture associations does not guarantee their images remain accessible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to create, inspect, edit, and request confirmed deletion of equipment and inspect its associated dives.
- **FR-002**: Equipment MUST retain its supported identification, ownership, weight, service, retirement, inactive, and note fields; negative weight or purchase price MUST be rejected.
- **FR-003**: The owner MUST be able to create, edit, and request confirmed deletion of named gear sets with ordered, deduplicated item memberships.
- **FR-004**: Applying a gear set while logging a dive MUST make its equipment available as normal dive assignments; removing a set MUST NOT itself delete its equipment inventory.
- **FR-005**: The owner MUST be able to upload photographs for existing dives, sites, and gear, and one replacement portrait at a time for the owner or a buddy.
- **FR-006**: Uploads MUST reject missing files, unsupported image types, nonexistent targets, and files over the existing 25 MB limit.
- **FR-007**: Accepted images MUST retain immutable originals and generated thumbnails; a new portrait MUST replace the current portrait association.
- **FR-008**: Removing a picture MUST remove its logbook record and source references and attempt stored-object cleanup without requiring that cleanup to succeed. Same-target duplicate uploads share objects; cleanup does not check other picture references and can leave a remaining duplicate without its original or thumbnail.

### Key Entities

- **Equipment item**: A piece of gear, its identification, ownership, service state, and usage history.
- **Gear set**: A named reusable ordered collection of equipment items.
- **Picture**: A photograph or portrait associated with a logbook entity, its original, and its thumbnail.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every supplied supported equipment field survives a save-and-reopen cycle, while negative-weight and negative-price examples create no invalid value.
- **SC-002**: A set saved with repeated item selections contains each item once, and replacing its members produces exactly the new ordered membership.
- **SC-003**: Each supported image target accepts a valid non-personal image, while every exercised invalid-upload case is rejected before creating a picture association.
- **SC-004**: Replacing a portrait leaves one active portrait association; removing a photograph leaves zero references to that picture even if object cleanup fails. For two same-content gallery uploads to one target, deleting one leaves the other association but attempts deletion of their shared objects.

## Assumptions

- Private image storage and thumbnail processing are supplied by the existing deployment; this is not a new public media-sharing service.
- Dive assignments are covered by [Canonical Dive Logbook](../001-dive-logbook/spec.md), and credential scans by [People and Credentials](../004-people-and-credentials/spec.md).
- Service due dates are stored information, not a promise of reminders or equipment fitness certification.
- The acceptance scenarios are observable contracts; this task does not upload personal photographs or exercise production storage.
