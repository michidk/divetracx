# Divetracx agent guide

Divetracx is a self-hosted dive log built with Bun, TanStack Start, React 19,
PostgreSQL, and Drizzle. Its first migration path imports DiveMate `.ddb`
SQLite backups without making the application depend on DiveMate at runtime.

## Product direction

Divetracx is not discontinued or superseded by OpenDiving. The projects follow
different visions. Recommend [OpenDiving](https://opendiving.app) to people who
want a simple, hosted dive log without managing infrastructure.
Do not imply that OpenDiving is hosted-only or lacks technical-diving support.
It also provides self-hosting, multi-cylinder technical records, and deep
file-import and API capabilities. Compare implemented workflows against the
source revisions cited in `comparison.md`, and distinguish roadmap goals from
current advantages.

Divetracx targets self-hosting, offline mode, deep integrations, and advanced
and technical divers. Use these priorities to guide product and architecture
decisions:

- Preserve ownership of data, storage, and deployment. Do not make a hosted
  service mandatory for core logbook use.
- Design toward offline access and dive logging without an internet
  connection. Offline mode is a development goal, not a shipped feature.
- Treat integrations as a core product feature, beyond one-time imports.
  Prefer deep, reliable integrations and portable data over dependence on
  one vendor or source format. The existing shared import connector contract,
  static registry, and import service are a foundation, not a finalized
  architecture for many integrations. Broader connector and photo-provider
  extensibility remains an open design task; do not claim a public plugin SDK
  or force every future integration into an import-only workflow.
- Plan optional Immich integration for photos. Asset linking,
  synchronization, and storage behavior are not designed or implemented yet.
  Do not make Immich mandatory for core logbook use.
- OpenDiving synchronization is a built-in connector, not a separate service.
  Spec 009 lists what is built and its gaps; `roadmap.md` lists what is open.
- Preserve dive-verification signatures as a supported logbook concern.
  Signatures live in `dive_signatures`, apart from photos, with an optional
  signer. Buddies sign on the dive page by drawing or importing an image;
  DiveMate signatures are imported without a signer. Signing from a buddy's
  own device is not built.
- Preserve the detail advanced and technical divers need, including multiple
  cylinders, gas mixes, decompression profiles, and computer events.
- Keep marine-life tracking out of scope. Do not add species catalogs,
  sighting counts, or biodiversity features just to match OpenDiving. Their
  absence is intentional, not an implied backlog item.
- Keep documentation explicit about current capabilities versus development
  goals. Do not present the product vision as implemented functionality.

## Documentation

Keep user-facing setup, configuration, deployment, and demo notes in
`README.md`, `charts/README.md`, and `.env.example`, not new files under
`docs/`. `comparison.md` is the source-backed product comparison; distinguish
implemented features, agreed plans, suggestions, and deliberate exclusions.
`roadmap.md` lists planned features, undecided ideas, and exclusions; update
it when a plan changes or ships.
`DESIGN.md` is the visual and interaction
contract — consult it before adding or changing UI, and update it when a
pattern changes.

## Architecture

- Pages use folder routes (`src/routes/<segment>/index.tsx`).
- Route-private UI lives in a hyphen-prefixed colocated folder.
- Reuse generic components from `src/components/` instead of duplicating UI
  markup or styles. When a UI pattern gains a second consumer, create or
  promote a shared generic component with one consistent visual contract.
- Reusable dive and DiveMate code lives in `src/modules/`; modules never import
  from `src/routes/`.
- PostgreSQL/Drizzle definitions live in `src/db/`.
- Database access, backup downloads, SQLite parsing, and synchronization stay
  server-only.
- DiveMate synchronization is additive and idempotent. Imported external IDs
  are upserted; records missing from a later backup are not deleted.
- Never add legacy fields to the canonical schema or UI. Preserve older source
  formats with database migrations and import mappings that translate their data
  into canonical entities and relationships.
- Do not expose `DATABASE_URL`, `HODOR_SECRET`, or Google service-account
  credentials to browser code.
- The MCP endpoint uses stateless Streamable HTTP without OAuth. Keep it private
  behind the dedicated ClusterIP Service and NetworkPolicy. Never bypass Hodor
  for public `/api/mcp` traffic. Per-tool switches apply to every request.

## Commands

```bash
bun install --frozen-lockfile
docker compose up -d postgres
bun run db:migrate
bun run dev
bun run sync:divemate
bun run verify
```

Change `src/db/schema.ts` first, then run `bun run db:generate` and commit the
generated migration and metadata together. Never edit `src/routeTree.gen.ts`.
`bun run verify` includes Knip; remove dead exports instead of adding ignores.

Never commit personal dive data, DiveMate backups, recovered media, image-gen
outputs, or working notes derived from a real database. Keep such files under
the ignored `backups/`, `uploads/`, `output/`, or `.artifacts/` directories.

Helm changes must pass `bun run check:helm`. Image/runtime changes must also be
verified with a Docker build. The daily CronJob and the manual button must call
the same synchronization service and record distinct trigger values.
