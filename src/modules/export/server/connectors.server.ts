import '@tanstack/react-start/server-only'

import type { IntegrationConnector } from '@/modules/integrations/types'
import type { ExportFormat } from '../types'
import { buildExportFile } from './files.server'

function fileExportConnector(
  key: Exclude<ExportFormat, 'subsurface'>,
  displayName: string,
): IntegrationConnector {
  return {
    descriptor: {
      key,
      displayName,
      capabilities: {
        fullImport: false,
        incrementalImport: false,
        importSource: null,
        fileExport: true,
        accountExport: false,
      },
      entities: [],
    },
    exportFile: () => buildExportFile(key),
  }
}

/** File formats Divetracx writes but does not read. */
export const fileExportConnectors = [
  fileExportConnector('json', 'Divetracx JSON'),
  fileExportConnector('csv', 'CSV'),
  fileExportConnector('uddf', 'UDDF'),
]
