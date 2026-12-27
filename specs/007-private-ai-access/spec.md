# Feature Specification: Private AI Access

**Feature Branch**: None; retrospective documentation only.
**Created**: 2026-12-27
**Status**: As-built baseline; not a new implementation commitment.
**Input**: Document existing private assistant access, owner-controlled tools, and activity history.
**Baseline**: Repository commit `8d1988b8ec5ae2b1af38093f8c364b26a6361abb`; evidence is listed in [the quality checklist](checklists/requirements.md).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask an assistant about my logbook (Priority: P1)

As the owner, I can let an assistant on my private network search and inspect supported logbook data.

**Why this priority**: Assistant access is useful only when it preserves the owner's private deployment boundary.
**Independent Test**: Connect a client through the allowed private boundary,
discover enabled tools, search dives, and request a bounded dive detail.

**Acceptance Scenarios**:

1. **Given** private access is enabled, **When** an allowed client connects, **Then** it can discover enabled tools without an account-authorization flow.
2. **Given** enabled read tools, **When** the client requests supported dive, site, buddy, gear, profile, or statistics data, **Then** the result follows the tool's declared bounded result shape.
3. **Given** an unapproved host or a browser-origin request, **When** it attempts access, **Then** the request is rejected rather than treated as an authorized private client.

### User Story 2 - Decide exactly what assistants can change (Priority: P1)

As the owner, I can enable or disable individual read, create/update, and delete tools and pause all assistant access.

**Why this priority**: Private network access must not imply that every assistant can perform every operation forever.
**Independent Test**: Disable a tool between two client requests, then pause all
access and inspect the next request's behavior.

**Acceptance Scenarios**:

1. **Given** the AI access settings, **When** I inspect the controls, **Then** tools are grouped into Read, Create and update, and Delete with an independent control for each.
2. **Given** a tool that was discoverable, **When** I disable it and the client makes another request, **Then** it is no longer available for discovery or execution.
3. **Given** assistant access is paused, **When** a client sends another request, **Then** access is refused without deleting the retained policy or activity history.
4. **Given** an enabled write or delete tool, **When** a client submits valid input, **Then** the corresponding supported operation runs under the same entity rules as ordinary logbook maintenance; invalid input is rejected.

### User Story 3 - Inspect assistant activity (Priority: P2)

As the owner, I can inspect the recorded history of tool calls.

**Why this priority**: Consequential assistant actions should be visible for review.
**Independent Test**: Exercise successful and failed tool calls with non-personal
records, then inspect their entries and page through activity history.

**Acceptance Scenarios**:

1. **Given** recorded tool calls, **When** I inspect AI access history, **Then** I can see the available call identity, timing, outcome, and diagnostic information.
2. **Given** more recorded calls than one page displays, **When** I move through pages, **Then** I can review the additional history without requiring one unbounded response.

### Edge Cases

- Every client admitted through the private network can use every enabled tool; there is no per-person isolation or OAuth account management in this baseline.
- Tool results can include private contact, location, and health-related data even for read-only access.
- Tool settings are reevaluated for each request; an already connected client does not retain permission to a disabled tool.
- Browser-origin and host checks complement the network boundary; they do not replace deployment authentication.
- The public route remains behind the application's authentication proxy; assistant access is not a public authentication bypass.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to enable or pause private MCP assistant access without discarding policy settings or history.
- **FR-002**: The owner MUST be able to control each catalogued read, create/update, and delete tool independently through AI access settings.
- **FR-003**: Tool discovery and execution MUST respect the current settings on every request; a disabled tool MUST NOT remain executable through earlier discovery.
- **FR-004**: Enabled read tools MUST provide their supported search, detail, relationship, profile, and statistics results with declared result shapes and bounded collections where supported.
- **FR-005**: Enabled mutation tools MUST validate supported entity inputs and return their declared outcomes; tool access MUST NOT bypass canonical record validation.
- **FR-006**: The owner MUST be able to inspect paginated recorded tool activity and its available outcome and diagnostic information.
- **FR-007**: Access MUST be limited to the configured private deployment boundary and allowed hosts, reject browser-origin requests, and preserve authentication on the public application route.
- **FR-008**: The private connection MUST use the existing stateless request model without an OAuth enrollment flow; every admitted client shares the enabled-tool policy.

### Key Entities

- **Assistant access policy**: Instance-wide enabled state and individually disabled tools.
- **Tool**: A supported operation, input and result contract, and read/write/delete classification.
- **Tool activity entry**: A recorded tool call with timing, outcome, and available diagnostics.
- **Private client**: A caller admitted by the deployment boundary, not a separately provisioned application user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An allowed private client discovers exactly the enabled tool set; unknown-host, browser-origin, and paused-access examples are rejected.
- **SC-002**: A tool disabled between two requests is absent and unavailable on the next request, without a service restart.
- **SC-003**: Valid controlled read and mutation examples satisfy their declared result contracts; invalid inputs cause zero invalid canonical changes.
- **SC-004**: Recorded successful and failed tool calls can be located in activity history, and paging exposes entries beyond the first page.

## Assumptions

- MCP is an existing assistant integration, not a new public developer platform, credential service, or authorization redesign.
- Private networking, optional outbound tunnelling, and public authentication are operator-managed prerequisites.
- Tool access to dives, people, sites, and gear uses the corresponding baseline specifications; interface confirmation dialogs do not imply an additional interactive confirmation step inside a tool call.
- Acceptance scenarios do not assert that a live assistant connection or production access test ran during this documentation task.
