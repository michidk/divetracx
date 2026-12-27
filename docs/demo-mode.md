# Read-only demo mode

The public demo at <https://michidk.github.io/divetracx/> is the same application,
built as a separate **edition** selected at build time rather than through a
runtime flag. It is hosted on GitHub Pages as static files, with no server and no
database behind it.

## How it is built

```bash
bun run build:demo
```

This runs three steps:

1. `scripts/generate-demo-snapshot.ts` creates an in-memory PGlite database,
   applies every committed migration from `drizzle/`, seeds the fictional
   dataset, and dumps the result as a gzipped data directory.
2. `DIVETRACX_EDITION=demo vite build` compiles the application, starts the real
   server against that snapshot, and prerenders every page it can reach by
   following links. Each loader result is saved next to the pages as a JSON
   file, so navigating in the browser reads those files instead of a server.
3. `scripts/write-demo-static-files.ts` adds the generated profile card, the
   not-found page, and `.nojekyll`.

The result in `.output/public` is deployed by the `demo` job in
`.github/workflows/ci.yml` on every push to `main`. A page that fails to render
fails the build.

New routes and loaders are included automatically. Nothing needs to be written
for the demo unless a page depends on server credentials; those are excluded by
the `prerender.filter` in `vite.config.ts`.

## What the demo edition changes

- Anything that was not captured at build time, such as saving a change or
  searching dives, shows one "Not available in the demo" notice.
- The UI shows a persistent read-only banner and a demo landing page.
- Integrations, export, and MCP are unavailable.
- The site is served below `/divetracx/`. Build asset and media URLs with
  `publicUrl` or `mediaUrl` from `src/lib/public-url.ts` so they work there.

Because `DIVETRACX_EDITION` is read only by `vite.config.ts`, no runtime
environment variable can turn a production build into a demo or a demo build
into a production instance.

## The fixture

The demo holds seven dives with real-shaped but fully anonymized profiles, five
fictional sites, three fictional buddies, and no contact, insurance,
certification-number, or provenance data. `bun run db:seed` loads exactly the
same dataset into a regular PostgreSQL database for local development.
