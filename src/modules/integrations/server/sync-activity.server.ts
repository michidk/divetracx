import '@tanstack/react-start/server-only'

import { and, eq, gt } from 'drizzle-orm'
import { getDb } from '@/db'
import { importRuns, integrations } from '@/db/schema'
import { getServerEnv } from '@/env'

/** Runs in progress anywhere, including the nightly CronJob in its own pod. */
export async function loadActiveSyncRuns(now = new Date()) {
  // A run older than the import timeout was cut off and is not running anymore.
  const cutoff = new Date(now.getTime() - getServerEnv().IMPORT_TIMEOUT_MS)
  return getDb()
    .select({
      id: importRuns.id,
      integration: integrations.displayName,
      direction: importRuns.direction,
      mode: importRuns.mode,
      startedAt: importRuns.startedAt,
    })
    .from(importRuns)
    .innerJoin(integrations, eq(importRuns.integrationKey, integrations.key))
    .where(and(eq(importRuns.status, 'running'), gt(importRuns.startedAt, cutoff)))
}
