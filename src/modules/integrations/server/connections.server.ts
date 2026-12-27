import '@tanstack/react-start/server-only'

import { eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { integrationConnections } from '@/db/schema'

/** The saved connection of an integration, including its secret. Server-only. */
export async function loadConnection(integrationKey: string) {
  const [connection] = await getDb()
    .select({
      settings: integrationConnections.settings,
      secret: integrationConnections.secret,
      connectedAt: integrationConnections.connectedAt,
    })
    .from(integrationConnections)
    .where(eq(integrationConnections.integrationKey, integrationKey))
    .limit(1)
  return connection ?? null
}

export async function saveConnection(
  integrationKey: string,
  secret: Record<string, unknown>,
  settings: Record<string, unknown> = {},
) {
  const now = new Date()
  await getDb()
    .insert(integrationConnections)
    .values({ integrationKey, secret, settings, connectedAt: now })
    .onConflictDoUpdate({
      target: integrationConnections.integrationKey,
      set: { secret, settings, connectedAt: now, updatedAt: now },
    })
}

export async function deleteConnection(integrationKey: string) {
  await getDb()
    .delete(integrationConnections)
    .where(eq(integrationConnections.integrationKey, integrationKey))
}
