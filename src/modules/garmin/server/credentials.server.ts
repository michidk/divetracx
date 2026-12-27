import '@tanstack/react-start/server-only'

import {
  deleteConnection,
  loadConnection,
  saveConnection,
} from '@/modules/integrations/server/connections.server'

const INTEGRATION_KEY = 'garmin'

export interface GarminTokens {
  oauth1: Record<string, unknown>
  oauth2: Record<string, unknown>
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export async function loadGarminTokens(): Promise<GarminTokens | null> {
  const connection = await loadConnection(INTEGRATION_KEY)
  const oauth1 = record(connection?.secret.oauth1)
  const oauth2 = record(connection?.secret.oauth2)
  return oauth1 && oauth2 ? { oauth1, oauth2 } : null
}

export async function loadGarminTokenStatus() {
  const connection = await loadConnection(INTEGRATION_KEY)
  return {
    connected: Boolean(connection),
    tokensSavedAt: connection?.connectedAt ?? null,
  }
}

export async function saveGarminTokens(tokens: GarminTokens) {
  await saveConnection(INTEGRATION_KEY, { oauth1: tokens.oauth1, oauth2: tokens.oauth2 })
}

export async function clearGarminTokens() {
  await deleteConnection(INTEGRATION_KEY)
}
