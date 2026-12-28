import '@tanstack/react-start/server-only'

import { count, eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { syncReviewItems } from '@/db/schema'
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

export async function runOpenDivingSyncForUi() {
  const result = await synchronizeOpenDiving('manual')
  return {
    runId: result.runId,
    direction: result.direction,
    totals: result.totals,
    byKind: result.byKind,
    errors: result.errors,
  }
}
