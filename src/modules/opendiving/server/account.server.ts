import '@tanstack/react-start/server-only'

import { randomUUID } from 'node:crypto'
import { count, eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { syncReviewItems } from '@/db/schema'
import { safeError } from '@/modules/integrations/server/import-service.server'
import type { SyncDirection } from '../plan'
import {
  connectOpenDiving,
  disconnectOpenDiving,
  loadOpenDivingConnection,
  setOpenDivingDirection,
  synchronizeOpenDiving,
} from './connector.server'
import { INTEGRATION_KEY } from './store.server'

/** What the settings page may show: never the key. */
export async function loadOpenDivingStatus() {
  const [connection, [waiting]] = await Promise.all([
    loadOpenDivingConnection(),
    getDb()
      .select({ value: count() })
      .from(syncReviewItems)
      .where(eq(syncReviewItems.integrationKey, INTEGRATION_KEY)),
  ])
  return {
    connected: connection !== null,
    address: connection?.settings.address ?? null,
    account: connection?.settings.account ?? null,
    direction: connection?.settings.direction ?? 'push',
    connectedAt: connection?.connectedAt.toISOString() ?? null,
    reviewCount: waiting?.value ?? 0,
  }
}

export async function connectOpenDivingAccount(address: string, apiKey: string) {
  const settings = await connectOpenDiving(address, apiKey)
  return { account: settings.account, direction: settings.direction }
}

export async function updateOpenDivingDirection(direction: SyncDirection) {
  await setOpenDivingDirection(direction)
  return { direction }
}

export async function disconnectOpenDivingAccount() {
  await disconnectOpenDiving()
}

type SyncResult = Awaited<ReturnType<typeof synchronizeOpenDiving>>

export interface OpenDivingSyncRun {
  id: string
  state: 'running' | 'succeeded' | 'failed'
  startedAt: string
  result: Pick<SyncResult, 'runId' | 'direction' | 'totals' | 'byKind' | 'errors'> | null
  error: string | null
}

const syncState = globalThis as typeof globalThis & {
  __divetracxOpenDivingSync?: OpenDivingSyncRun
}

/** Starts a manual sync in the background; a running one is returned as is. */
export function startOpenDivingSyncRun(): OpenDivingSyncRun {
  const current = syncState.__divetracxOpenDivingSync
  if (current?.state === 'running') return current
  const run: OpenDivingSyncRun = {
    id: randomUUID(),
    state: 'running',
    startedAt: new Date().toISOString(),
    result: null,
    error: null,
  }
  syncState.__divetracxOpenDivingSync = run
  void synchronizeOpenDiving('manual').then(
    (result) => {
      run.state = 'succeeded'
      run.result = {
        runId: result.runId,
        direction: result.direction,
        totals: result.totals,
        byKind: result.byKind,
        errors: result.errors,
      }
    },
    (error) => {
      run.state = 'failed'
      run.error = safeError(error)
    },
  )
  return run
}

export function getOpenDivingSyncRun(): OpenDivingSyncRun | null {
  return syncState.__divetracxOpenDivingSync ?? null
}
