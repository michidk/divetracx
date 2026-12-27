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

### User Story 2 - Browse views protected by the demonstration guard (Priority: P1)

As a visitor, I can browse the demonstration's ordinary application views while its request guard rejects writes handled by that application path.

**Why this priority**: The read-only claim must distinguish guarded application requests from the separate assistant endpoint.
**Independent Test**: Attempt a representative write through the guarded application path
while demo mode is enabled, inspect the unchanged sample records, compare the ordinary
edition's guard behavior, and separately inspect the assistant endpoint's dispatch boundary.

**Acceptance Scenarios**:

1. **Given** demonstration mode, **When** a non-GET/non-HEAD request reaches the ordinary application's demonstration middleware, **Then** it is refused with a read-only explanation rather than changing data.
2. **Given** a normal read request, **When** I browse the demonstration, **Then** reading remains permitted.
3. **Given** the non-demo edition, **When** the same demo-mode guard is evaluated, **Then** it does not block a request merely because the application also has a demonstration build.
4. **Given** a request to `/api/mcp`, **When** the server dispatches it before the ordinary application middleware, **Then** the demo guard does not run; MCP host, origin, access-policy, and tool controls apply instead, with no demo-specific exclusion of mutation tools or guaranteed read-only rejection.

### Edge Cases

- A fictional or anonymized sample profile is not evidence that real contacts or health details may be published.
- The sample logbook contains no contact, insurance, equipment serial-number, live connection, or imported external/source records. The generated snapshot still contains built-in integration metadata and initial state created by migrations.
- The read-only banner does not make every server path read-only. `/api/mcp` bypasses the demo middleware and has no separate demo mutation guard; admitted clients can discover enabled mutation tools. This is a known limitation, not evidence that the endpoint is reachable through any particular public deployment.
- Local navigation and search state are not permission to persist logbook mutations.
- Sample profiles and sparse photo coverage are intentional; missing data must not be filled from a private installation.
- Demonstration data generation is not a procedure for reading an arbitrary production database into a public build.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The demonstration edition MUST provide a bundled sample logbook with exactly seven dives and a recorded profile for every sample dive.
- **FR-002**: Visitors MUST be able to inspect the existing sample read views without creating an account or configuring an external database.
- **FR-003**: The interface MUST identify demonstration mode as read-only with a visible banner.
- **FR-004**: The demonstration middleware MUST reject non-GET/non-HEAD requests that reach the ordinary application handler with a read-only explanation while allowing ordinary read requests. This does not cover the separately dispatched `/api/mcp` endpoint, which has no demo-specific mutation restriction.
- **FR-005**: The sample logbook MUST omit contact, insurance, equipment serial-number, live connection, and imported external/source records and MUST NOT depend on live owner records or connections. Built-in integration metadata and initial state created by migrations remain in the generated snapshot.
- **FR-006**: The demonstration write guard MUST NOT impose demonstration-only write restrictions on the ordinary self-hosted edition.

### Key Entities

- **Sample logbook**: The bundled, non-personal example history and its related records.
- **Demonstration edition**: A presentation of sample logbook capabilities with ordinary application writes guarded, but no universal server-wide read-only guarantee.
- **Read-only guard**: Middleware rejecting non-GET/non-HEAD requests on the ordinary application path, excluding separately dispatched MCP requests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The sample history contains exactly seven dives, each with at least one recorded profile sample, and zero contact, insurance, equipment serial-number, live connection, or imported external/source records; migration-created integration metadata and initial state are permitted.
- **SC-002**: A visitor can inspect the sample dives and their related read views with zero account-creation steps and zero external-database configuration steps.
- **SC-003**: Every non-GET/non-HEAD request reaching the demonstration middleware is refused in demo mode, while ordinary reads remain permitted and those refused requests leave sample records unchanged. `/api/mcp` dispatch occurs outside this guard and cannot be counted as a passing demo read-only check.
- **SC-004**: Turning demo mode off removes the demo-specific request restriction without changing ordinary application authorization rules.

## Assumptions

- This describes the already implemented public demonstration, not a public multi-tenant hosting service or a promise to add new sample scenarios.
- Shared read behavior is described in the logbook, site, people, and equipment specifications; the demo's ordinary application path rejects writes. The separate MCP exception above must not be interpreted as a supported public demo write interface.
- Public sample content must remain non-personal; deployment credentials and production exports are not valid fixtures.
- Acceptance scenarios describe baseline expectations and do not claim a browser or demonstration build was run during this documentation task.
