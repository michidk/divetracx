# Feature Specification: Read-Only Demonstration Edition

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document the existing public sample-logbook edition and its read-only privacy boundary.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Explore before installing (Priority: P1)

As a prospective user, I can explore a representative logbook without an account or my own database.

**Why this priority**: A demonstration should communicate the existing product without requiring access to private diving history.
**Independent Test**: Open the demonstration edition with its bundled non-personal
sample data and inspect its dive list, profiles, map, statistics, and diver profile.

**Acceptance Scenarios**:

1. **Given** the demonstration edition, **When** I open its sample logbook, **Then** exactly seven sample dives with recorded profiles are available without signing in or supplying a database connection.
2. **Given** the sample history, **When** I inspect read views, **Then** related sites, photographs, statistics, and profile information come from the sample data rather than a live owner's records.
3. **Given** the demonstration interface, **When** I navigate, **Then** a visible read-only banner identifies the edition.

### User Story 2 - Explore without changing the sample logbook (Priority: P1)

As a visitor, I can browse the demonstration without being allowed to alter its records or trigger integrations.

**Why this priority**: Public exploration must not become a path to persistent or external changes.
**Independent Test**: Attempt a representative write while demo mode is enabled,
then inspect the unchanged sample records and compare the ordinary edition's guard behavior.

**Acceptance Scenarios**:

1. **Given** demonstration mode, **When** a write request is attempted, **Then** it is refused with a read-only explanation rather than changing data.
2. **Given** a normal read request, **When** I browse the demonstration, **Then** reading remains permitted.
3. **Given** the non-demo edition, **When** the same demo-mode guard is evaluated, **Then** it does not block a request merely because the application also has a demonstration build.

### Edge Cases

- A fictional or anonymized sample profile is not evidence that real contacts or health details may be published.
- The sample dataset contains no contact, insurance, equipment serial-number, or integration records.
- Local navigation and search state are not permission to persist logbook mutations.
- Sample profiles and sparse photo coverage are intentional; missing data must not be filled from a private installation.
- Demonstration data generation is not a procedure for reading an arbitrary production database into a public build.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The demonstration edition MUST provide a bundled sample logbook with exactly seven dives and a recorded profile for every sample dive.
- **FR-002**: Visitors MUST be able to inspect the existing sample read views without creating an account or configuring an external database.
- **FR-003**: The interface MUST identify demonstration mode as read-only with a visible banner.
- **FR-004**: Demonstration mode MUST reject write requests with a read-only explanation while allowing ordinary read requests.
- **FR-005**: The sample dataset MUST omit contact, insurance, serial-number, and integration records and MUST NOT depend on live owner records or connections.
- **FR-006**: The demonstration write guard MUST NOT impose demonstration-only write restrictions on the ordinary self-hosted edition.

### Key Entities

- **Sample logbook**: The bundled, non-personal example history and its related records.
- **Demonstration edition**: A read-only presentation of the existing logbook capabilities.
- **Read-only guard**: The distinction between permitted reading and rejected modification in demonstration mode.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The sample history contains exactly seven dives, each with at least one recorded profile sample, and zero contact, insurance, serial-number, or integration records.
- **SC-002**: A visitor can inspect the sample dives and their related read views with zero account-creation steps and zero external-database configuration steps.
- **SC-003**: Every write method covered by the demonstration guard is refused in demo mode, while ordinary reads remain permitted and sample records remain unchanged.
- **SC-004**: Turning demo mode off removes the demo-specific request restriction without changing ordinary application authorization rules.

## Assumptions

- This describes the already implemented public demonstration, not a public multi-tenant hosting service or a promise to add new sample scenarios.
- Shared read behavior is described in the logbook, site, people, and equipment specifications; write capabilities in those documents apply to the ordinary edition, not the demonstration.
- Public sample content must remain non-personal; deployment credentials and production exports are not valid fixtures.
- Acceptance scenarios describe baseline expectations and do not claim a browser or demonstration build was run during this documentation task.
