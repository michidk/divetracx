import '@tanstack/react-start/server-only'

import { getDb } from '@/db'
import { importRuns } from '@/db/schema'
import type {
  ImportTrigger,
  IntegrationAccountExport,
  IntegrationConnector,
  IntegrationExport,
} from '../types'
import { ensureIntegration, safeError } from './import-service.server'

type ExportTarget = 'file' | 'account'

/**
 * Runs one export and records it in the same history as imports. An export
 * only reads the logbook, so it does not take the import lock.
 */
export async function performExport(
  connector: IntegrationConnector,
  target: 'file',
  trigger: ImportTrigger,
): Promise<IntegrationExport>
export async function performExport(
  connector: IntegrationConnector,
  target: 'account',
  trigger: ImportTrigger,
): Promise<IntegrationAccountExport>
export async function performExport(
  connector: IntegrationConnector,
  target: ExportTarget,
  trigger: ImportTrigger,
): Promise<IntegrationExport | IntegrationAccountExport> {
  const { capabilities, displayName } = connector.descriptor
  const run =
    target === 'file'
      ? capabilities.fileExport && connector.exportFile?.bind(connector)
      : capabilities.accountExport && connector.exportToAccount?.bind(connector)
  if (!run) {
    throw new Error(
      target === 'file'
        ? `${displayName} does not support export`
        : `${displayName} does not support export to an account`,
    )
  }

  await ensureIntegration(connector)
  const startedAt = new Date()
  // Recorded once it has finished, so a backup never contains its own
  // half-finished run.
  const record = (values: Partial<typeof importRuns.$inferInsert>) =>
    getDb()
      .insert(importRuns)
      .values({
        integrationKey: connector.descriptor.key,
        direction: 'export',
        // An export always covers the whole logbook.
        mode: 'full',
        trigger,
        startedAt,
        finishedAt: new Date(),
        ...values,
      })

  try {
    const result = await run()
    await record({
      status: 'succeeded',
      recordsDiscovered: result.recordCount ?? 0,
      diagnostics: {
        target,
        ...('destination' in result
          ? { destination: result.destination }
          : { fileName: result.fileName }),
      },
    })
    return result
  } catch (error) {
    await record({ status: 'failed', error: safeError(error) }).catch(() => undefined)
    throw error
  }
}
