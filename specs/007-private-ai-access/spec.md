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
3. **Given** an unapproved host or an origin whose hostname is outside the configured allowlist, **When** it attempts access, **Then** the request is rejected rather than treated as an authorized private client; an allowlisted browser origin is not rejected merely for being a browser origin.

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
**Independent Test**: Exercise a successful tool call, a handler/HTTP failure after a parsed tool call reaches the protocol handler,
and a tool-level error returned in a successful HTTP response with non-personal
records, then inspect their entries and page through activity history.

**Acceptance Scenarios**:

1. **Given** recorded tool calls, **When** I inspect AI access history, **Then** I can see the timestamp, event, tool name, and recorded outcome, but not a client identity, protocol call identifier, or diagnostic payload.
2. **Given** more recorded calls than one page displays, **When** I move through pages, **Then** I can review the additional history without requiring one unbounded response.
3. **Given** a tool-level error returned with a successful HTTP status, **When** I inspect its audit entry, **Then** it is recorded as successful at the transport level; a failed HTTP response or thrown handler error after a parsed tool call reaches the protocol handler is recorded as failure instead. Host/origin rejections and paused-access requests return before auditing and create no activity entry.

### Edge Cases

- Every client admitted through the private network can use every enabled tool; there is no per-person isolation or OAuth account management in this baseline.
- Tool results can include private contact, location, and health-related data even for read-only access.
- Tool settings are reevaluated for each request; an already connected client does not retain permission to a disabled tool.
- Browser-origin and host checks complement the network boundary; they do not replace deployment authentication.
- Default and operator-configured allowed origins can include browser clients; origin validation compares hostnames, not scheme or port. Configuring `https://client.internal` also permits `http://client.internal` and other ports on that hostname.
- Recorded outcomes reflect HTTP success or handler failure, not the MCP result's tool-level error flag. Only parsed tool calls reaching the protocol handler are audited; host/origin rejections and paused-access requests create no entry. Activity history is not a complete diagnostic or per-client audit trail.
- The public route remains behind the application's authentication proxy; assistant access is not a public authentication bypass.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The owner MUST be able to enable or pause private MCP assistant access without discarding policy settings or history.
- **FR-002**: The owner MUST be able to control each catalogued read, create/update, and delete tool independently through AI access settings.
- **FR-003**: Tool discovery and execution MUST respect the current settings on every request; a disabled tool MUST NOT remain executable through earlier discovery.
- **FR-004**: Enabled read tools MUST provide their supported search, detail, relationship, profile, and statistics results with declared result shapes and bounded collections where supported.
- **FR-005**: Enabled mutation tools MUST validate supported entity inputs and return their declared outcomes; tool access MUST NOT bypass canonical record validation.
- **FR-006**: The owner MUST be able to inspect paginated activity for parsed tool calls that reach the protocol handler, with its timestamp, event, tool name, and transport-level outcome. No client identity, protocol call identifier, or diagnostic payload is exposed; a tool-level error returned with HTTP success is recorded as transport success.
- **FR-007**: Access MUST be limited to the configured private deployment boundary and allowed hosts, reject origins whose hostnames are outside the allowed-origin configuration (without distinguishing scheme or port), and preserve authentication on the public application route. Allowlisted browser origins are permitted by the origin check.
- **FR-008**: The private connection MUST use the existing stateless request model without an OAuth enrollment flow; every admitted client shares the enabled-tool policy.

### Key Entities

- **Assistant access policy**: Instance-wide enabled state and individually disabled tools.
- **Tool**: A supported operation, input and result contract, and read/write/delete classification.
- **Tool activity entry**: A timestamped event with tool name and transport-level outcome, without client identity, protocol call identifier, or diagnostic payload.
- **Private client**: A caller admitted by the deployment boundary, not a separately provisioned application user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An allowed private client discovers exactly the enabled tool set; unknown-host, unallowlisted-origin-hostname, and paused-access examples are rejected, while an allowlisted browser-origin request passes the origin check.
- **SC-002**: A tool disabled between two requests is absent and unavailable on the next request, without a service restart.
- **SC-003**: Valid controlled read and mutation examples satisfy their declared result contracts; invalid inputs cause zero invalid canonical changes.
- **SC-004**: A parsed tool call reaching the protocol handler with HTTP success or handler/HTTP failure can be located by timestamp, event, tool name, and transport outcome in activity history, and paging exposes entries beyond the first page. A tool-level error carried by HTTP success is recorded as success, not as a detected tool failure. Host/origin rejections and paused-access requests create no activity entry.

## Assumptions

- MCP is an existing assistant integration, not a new public developer platform, credential service, or authorization redesign.
- Private networking, optional outbound tunnelling, and public authentication are operator-managed prerequisites.
- Tool access to dives, people, sites, and gear uses the corresponding baseline specifications; interface confirmation dialogs do not imply an additional interactive confirmation step inside a tool call.
- Acceptance scenarios do not assert that a live assistant connection or production access test ran during this documentation task.
