import '@tanstack/react-start/server-only'

import {
  deleteConnection,
  loadConnection,
  saveConnection,
} from '@/modules/integrations/server/connections.server'
import type { ImportTrigger, IntegrationConnector } from '@/modules/integrations/types'
import { OPENDIVING_ENTITIES } from '../entities'
import type { SyncDirection } from '../plan'
import { createAdapters } from './adapters.server'
import { createOpenDivingClient, type OpenDivingClient } from './client.server'
import { runSync, type SyncContext } from './engine.server'
import { INTEGRATION_KEY } from './store.server'

export interface OpenDivingSettings {
  address: string
  account: string
  direction: SyncDirection
}

/** The account label of a key, which also proves the key works. */
async function whoAmI(client: OpenDivingClient) {
  const user = await client.get<Record<string, unknown>>('/user')
  const label = [user.username, user.name, user.email].find(
    (value): value is string => typeof value === 'string' && value.trim() !== '',
  )
  return label ?? 'OpenDiving account'
}

export async function loadOpenDivingConnection() {
  const connection = await loadConnection(INTEGRATION_KEY)
  if (!connection) return null
  const settings = connection.settings as Partial<OpenDivingSettings>
  const apiKey = connection.secret.apiKey
  if (typeof apiKey !== 'string' || typeof settings.address !== 'string') return null
  return {
    apiKey,
    settings: {
      address: settings.address,
      account: settings.account ?? 'OpenDiving account',
      direction: settings.direction ?? 'push',
    } satisfies OpenDivingSettings,
    connectedAt: connection.connectedAt,
  }
}

/** Verifies the key before saving it. A new connection sends to OpenDiving. */
export async function connectOpenDiving(address: string, apiKey: string) {
  const client = createOpenDivingClient(address, apiKey)
  const account = await whoAmI(client)
  const previous = await loadOpenDivingConnection()
  const settings: OpenDivingSettings = {
    address: client.address,
    account,
    direction: previous?.settings.direction ?? 'push',
  }
  await saveConnection(INTEGRATION_KEY, { apiKey }, { ...settings })
  return settings
}

export async function setOpenDivingDirection(direction: SyncDirection) {
  const connection = await loadOpenDivingConnection()
  if (!connection) throw new Error('Connect an OpenDiving account first')
  await saveConnection(
    INTEGRATION_KEY,
    { apiKey: connection.apiKey },
    { ...connection.settings, direction },
  )
}

/** Forgets the key. Links stay, so reconnecting continues where it stopped. */
export async function disconnectOpenDiving() {
  await deleteConnection(INTEGRATION_KEY)
}

export const openDivingConnector: IntegrationConnector = {
  descriptor: {
    key: INTEGRATION_KEY,
    displayName: 'OpenDiving',
    capabilities: {
      fullImport: false,
      incrementalImport: false,
      importSource: null,
      fileExport: false,
      accountExport: false,
      sync: true,
    },
    entities: OPENDIVING_ENTITIES,
  },
  synchronize: (trigger) => synchronizeOpenDiving(trigger),
}

export async function synchronizeOpenDiving(trigger: ImportTrigger) {
  const connection = await loadOpenDivingConnection()
  if (!connection) throw new Error('Connect an OpenDiving account first')
  const client = createOpenDivingClient(connection.settings.address, connection.apiKey)
  let context: SyncContext | null = null
  const adapters = createAdapters(client, () => {
    if (!context) throw new Error('The synchronization context is not ready')
    return context
  })
  return runSync({
    connector: openDivingConnector,
    adapters,
    direction: connection.settings.direction,
    trigger,
    verify: () => whoAmI(client),
    onContext: (created) => {
      context = created
    },
  })
}
