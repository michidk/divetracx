import '@tanstack/react-start/server-only'

import { diveMateConnector } from '@/modules/divemate/server/sync.server'
import { fileExportConnectors } from '@/modules/export/server/connectors.server'
import { garminConnector } from '@/modules/garmin/server/connector.server'
import { openDivingConnector } from '@/modules/opendiving/server/connector.server'
import { subsurfaceConnector } from '@/modules/subsurface/server/connector.server'
import type { ImportingConnector, IntegrationConnector } from './types'

const connectors = new Map<string, IntegrationConnector>(
  [
    diveMateConnector as IntegrationConnector,
    garminConnector as IntegrationConnector,
    openDivingConnector,
    subsurfaceConnector as IntegrationConnector,
    ...fileExportConnectors,
  ].map((connector) => [connector.descriptor.key, connector]),
)

export function listIntegrationConnectors() {
  return [...connectors.values()]
}

export function getIntegrationConnector(key: string) {
  const connector = connectors.get(key)
  if (!connector) throw new Error(`Unknown integration: ${key}`)
  return connector
}

export function getImportingConnector(key: string): ImportingConnector {
  const connector = getIntegrationConnector(key)
  const { prepareImport, applyImport } = connector
  if (!connector.descriptor.capabilities.importSource || !prepareImport || !applyImport) {
    throw new Error(`${connector.descriptor.displayName} does not support import`)
  }
  return { ...connector, prepareImport, applyImport }
}
