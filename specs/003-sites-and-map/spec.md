# Feature Specification: Dive Sites and Map

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document existing site management, location selection, and site-map browsing.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Maintain a reusable dive site (Priority: P1)

As the owner, I can save a site's descriptive information and reuse it across dives.

**Why this priority**: One site record prevents location details being repeated inconsistently in every dive.
**Independent Test**: Create a named site, edit its descriptive fields, and associate it with a dive.

**Acceptance Scenarios**:

1. **Given** a site name, **When** I save a site with optional body of water, region, country, depth, altitude, water type, difficulty, rating, and notes, **Then** those supplied values are available when I reopen it.
2. **Given** a site with associated dives, **When** I open its detail, **Then** I can inspect its dive count, deepest dive, last visit, and related dives.
3. **Given** a missing name or out-of-range coordinate, **When** I save, **Then** the invalid value is rejected rather than silently used.
4. **Given** a saved site, **When** I confirm its deletion, **Then** it is removed from the site list and map on success; a failed deletion displays an error rather than appearing successful.

### User Story 2 - Locate sites without typing coordinates (Priority: P2)

As the owner, I can pin coordinates while editing and browse recorded sites on a map.

**Why this priority**: Visual location selection makes geographical records easier to maintain and explore.
**Independent Test**: Use sites with complete, absent, and invalid coordinate pairs;
select a valid map location and inspect the resulting site marker.

**Acceptance Scenarios**:

1. **Given** a site form, **When** I select a position in the coordinate picker, **Then** its latitude and longitude reflect the selected point.
2. **Given** sites with valid coordinates, **When** I browse the map and select a marker, **Then** the selected site's summary and path to its details are available.
3. **Given** a site without usable coordinates, **When** I browse the map, **Then** no false position is invented for it; it remains accessible through the site list.

### Edge Cases

- A site can be recorded before its coordinates or any visits are known.
- Latitude is bounded to -90 through 90 and longitude to -180 through 180; zero is a valid coordinate, not a missing value.
- Closely located sites may be clustered; selecting a location must still identify the intended site.
- An empty or unavailable map does not replace the ordinary site list with fictional location data.
- The site editor is not a public directory submission or third-party place-search service.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to create, inspect, and edit named dive sites with optional descriptive and geographical fields.
- **FR-002**: Site entry MUST require a name and reject coordinates outside their latitude and longitude ranges, negative maximum depth, and ratings outside one through five.
- **FR-003**: The owner MUST be able to select coordinates by pinning a map location as well as entering coordinate values.
- **FR-004**: Site details MUST expose associated dives and their visit count, deepest dive, and latest visit when available.
- **FR-005**: The site map MUST show only sites with usable coordinates, support selecting a site's marker, and provide access to its details.
- **FR-006**: Missing location data MUST remain missing rather than being converted to a real-looking map position.
- **FR-007**: The owner MUST be able to request site deletion through the existing confirmed-delete interaction; failures MUST be reported rather than silently dismissed.

### Key Entities

- **Dive site**: Name, geographical description, optional coordinates and characteristics, rating, and notes.
- **Site visit**: A dive associated with a site, contributing to its visit summaries.
- **Map selection**: The currently selected geographical point or site, not a new canonical site record by itself.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A saved site's supplied descriptive fields and coordinates survive an edit-and-reopen cycle unchanged.
- **SC-002**: Every mapped site in a controlled set has a valid coordinate pair, and zero unlocated sites acquire invented positions.
- **SC-003**: For three visits with known dates and depths, the site reports exactly three dives, the known maximum depth, and the latest visit date.
- **SC-004**: Missing-name and out-of-range-coordinate examples are rejected without creating a partial site.
- **SC-005**: Confirming deletion of a controlled site removes it from the site list and map; a failed-delete example reports an error and does not report successful removal.

## Assumptions

- Dive association and dive editing are covered by [Canonical Dive Logbook](../001-dive-logbook/spec.md).
- The map depends on the existing deployment's map resources; no offline-map or new geocoding capability is asserted.
- Site photographs use the shared media behavior in [Equipment and Media](../005-equipment-and-media/spec.md).
- This is a retrospective contract; acceptance scenarios do not assert that a visual browser check ran during this task.
