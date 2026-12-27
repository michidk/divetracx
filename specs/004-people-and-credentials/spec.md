# Feature Specification: People, Credentials, and Diver Profile

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document existing owner and buddy profiles, certifications, agency memberships, and profile-card controls.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Maintain people I dive with (Priority: P1)

As the owner, I can maintain buddy records and see the dives we share.

**Why this priority**: Dive teams should link to reusable people instead of disconnected text.
**Independent Test**: Create a buddy, assign them to dives, edit their details,
and inspect their shared history and credentials.

**Acceptance Scenarios**:

1. **Given** a valid buddy record, **When** I save and reopen it, **Then** its supported identity and contact fields remain available with its shared-dive summary.
2. **Given** a buddy's certification or agency membership, **When** I save it against an existing agency, **Then** it appears on that person's record rather than the owner's record.
3. **Given** a duplicate buddy membership or nonexistent agency, **When** I save it, **Then** an explanatory error is shown instead of a raw storage error.

### User Story 2 - Keep my own credentials and memberships (Priority: P1)

As the owner, I can maintain my diver profile, certifications, and agency memberships.

**Why this priority**: The logbook also holds my diving identity and qualifications.
**Independent Test**: Edit the owner profile and create, update, and remove an owner certification and agency membership using non-personal examples.

**Acceptance Scenarios**:

1. **Given** the owner profile, **When** I save supported personal, contact, insurance, and emergency-contact details, **Then** they are retained on that profile.
2. **Given** an existing agency, **When** I add a certification or membership, **Then** it is linked to the owner and can be reopened and updated.
3. **Given** a certification with stored card scans, **When** I confirm its deletion, **Then** the credential is removed and its stored scans are cleaned up.
4. **Given** a Garmin-imported certification with no agency, **When** I inspect it, **Then** its qualification remains available without claiming an agency was supplied; normal manual credential saves still require a valid agency.

### User Story 3 - Choose what appears on my diver card (Priority: P2)

As the owner, I can choose the qualifications and sensitive details shown on my generated profile card.

**Why this priority**: A convenient card must not imply that every stored personal field should be displayed.
**Independent Test**: Feature certifications up to the supported maximum, try one more,
and independently toggle insurance and emergency-contact visibility.

**Acceptance Scenarios**:

1. **Given** certifications in the profile list, **When** I star up to eight, **Then** only starred certifications appear on the card; featuring a ninth is rejected, including competing requests. The list and limit cover all profile certifications, not only rows assigned to the primary diver.
2. **Given** insurance and emergency-contact details, **When** I turn off either card-visibility control, **Then** that group is omitted from the card independently of the other group, without erasing its stored profile values.
3. **Given** no portrait or an unavailable agency image, **When** the card renders, **Then** the illustrated diver or agency-initial fallback is used and full credential labels remain available.

### Edge Cases

- A person can exist without shared dives, credentials, a portrait, or contact details.
- A credential or membership cannot be saved against a nonexistent agency.
- Imported owner certifications can lack an agency. Profile certification loading and the eight-item limit are not filtered by primary-diver ownership; a certification assigned to another diver or no diver can appear in the list and, when starred, on the card. Buddy credentials use a separate list.
- The featured-certification limit remains eight when several changes happen concurrently.
- Unknown card fields are not replaced with fictional personal data.
- Card visibility is presentation control, not permission to publish the underlying logbook or export.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to create, inspect, edit, and request confirmed deletion of buddy records and inspect their shared dives.
- **FR-002**: Manual buddy and owner credential and membership saves MUST associate the record with the intended person and an existing agency. Imported profile certifications can have no agency or assigned diver; their presentation has the ownership limitation described in FR-006.
- **FR-003**: The owner MUST be able to maintain their profile's supported identity, contact, insurance, and emergency-contact fields.
- **FR-004**: Certifications and memberships MUST support their existing create, inspect, update, and delete workflows; deleting a certification MUST clean up its stored scans.
- **FR-005**: Duplicate buddy memberships and missing-agency references MUST produce explanatory validation errors.
- **FR-006**: The generated diver card MUST show only starred profile certifications and MUST enforce a maximum of eight across the profile certification list, including concurrent changes. Neither the list nor the feature limit is scoped to the primary diver; owner-only filtering is not implemented.
- **FR-007**: Insurance and emergency-contact card visibility MUST be independently controllable without deleting the stored values; their existing default is visible when information is present.
- **FR-008**: Person portraits and agency images MUST have their documented visual fallbacks; card labels MUST retain full certification names.
- **FR-009**: The owner MUST be able to maintain the agency reference list used by credentials and memberships through Settings.

### Key Entities

- **Owner profile**: The primary diver's personal information and card presentation settings.
- **Buddy**: Another person, their contact information, and shared dives.
- **Certification**: A person's qualification, agency, dates and identifiers, optional scans, and owner-card selection where applicable.
- **Agency membership**: A person's relationship to an agency and their membership identifier.
- **Agency**: A reusable credential issuer with its identity and available branding.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Manually saved owner and buddy credential examples retain their intended person association, and invalid-agency or duplicate-membership examples create zero invalid relationships. An agency-less Garmin qualification remains available in the profile list without an invented issuer.
- **SC-002**: Eight profile certifications can be featured; a ninth is refused until one is unfeatured, and competing requests never exceed eight. A controlled starred certification belonging to another diver is included in the same list, card selection, and limit rather than being filtered out.
- **SC-003**: All four combinations of the two card-visibility settings independently show or omit the corresponding sensitive groups while retaining their stored values.
- **SC-004**: After a confirmed credential deletion, that credential and its scan references no longer appear in the person's record.

## Assumptions

- This is a single-owner logbook, not an identity provider, public credential-verification service, or multi-user account system.
- A buddy's role on a specific dive is specified in [Canonical Dive Logbook](../001-dive-logbook/spec.md), not fixed permanently by the buddy record.
- Images and scans depend on the existing private media storage; credential content is not verified against an external training authority by this feature.
- Acceptance scenarios are baseline contracts, not a claim that personal or health records were read during documentation.
