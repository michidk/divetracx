import { createServerOnlyFn } from '@tanstack/react-start'
import type { PgliteDatabase } from 'drizzle-orm/pglite'
import * as schema from './schema'

export type Database = PgliteDatabase<typeof schema>
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0]

declare const __DIVETRACX_BUILD_ROOT__: string

let instance: Database | undefined

if (import.meta.env.SSR) {
  const [{ readFile }, { PGlite }, { drizzle }, { PgDatabase }] = await Promise.all([
    import('node:fs/promises'),
    import('@electric-sql/pglite'),
    import('drizzle-orm/pglite'),
    import('drizzle-orm/pg-core'),
  ])
  // postgres-js resolves raw SQL to the row array; PGlite wraps it in { rows }.
  // Unwrap here (transactions inherit it) so shared queries behave as in PostgreSQL.
  const execute = PgDatabase.prototype.execute
  // biome-ignore lint/suspicious/noExplicitAny: bridges two driver result shapes
  PgDatabase.prototype.execute = async function (this: unknown, query: any) {
    const result = await execute.call(this, query)
    return (result as { rows?: unknown }).rows ?? result
  } as typeof execute
  // The demo server only runs on the build machine, while prerendering.
  const pglite = `${__DIVETRACX_BUILD_ROOT__}/node_modules/@electric-sql/pglite/dist`
  const [snapshot, wasm, fsBundle] = await Promise.all([
    readFile(`${__DIVETRACX_BUILD_ROOT__}/.demo-build/demo-db.tar.gz`),
    readFile(`${pglite}/pglite.wasm`),
    readFile(`${pglite}/pglite.data`),
  ])
  const client = await PGlite.create({
    dataDir: 'memory://',
    loadDataDir: new Blob([snapshot]),
    wasmModule: await WebAssembly.compile(wasm),
    fsBundle: new Blob([fsBundle]),
  })
  instance = drizzle(client, { schema })
}

export const getDb = createServerOnlyFn((): Database => {
  if (!instance) throw new Error('Demo database is only available on the server')
  return instance
})

export async function closeDb() {}

export async function tryAcquireDbAdvisoryLock(): Promise<() => Promise<void>> {
  return async () => {}
}
