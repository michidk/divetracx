import { closeDb } from '@/db'
import {
  runIntegrationImport,
  runIntegrationSync,
} from '@/modules/integrations/server/operations.server'
import type { SyncRunResult } from '@/modules/opendiving/server/engine.server'

function option(name: string) {
  return Bun.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3)
}

const integration = option('integration')
if (
  integration !== 'divemate' &&
  integration !== 'garmin' &&
  integration !== 'opendiving'
) {
  throw new Error(
    'Use --integration=divemate, --integration=garmin, or --integration=opendiving (Subsurface files import with import:subsurface)',
  )
}
const trigger = option('trigger') ?? 'cli'
if (trigger !== 'cli' && trigger !== 'schedule' && trigger !== 'manual') {
  throw new Error('Use --trigger=cli, --trigger=schedule, or --trigger=manual')
}

try {
  if (integration === 'opendiving') {
    const result = (await runIntegrationSync(integration, trigger)) as SyncRunResult
    const { sent, received, unchanged, review, failed } = result.totals
    console.log(
      `opendiving ${result.direction} sync ${result.runId}: ${sent} sent, ${received} received, ${unchanged} unchanged, ${review} waiting for review, ${failed} failed`,
    )
    for (const error of result.errors) console.error(error)
    if (failed > 0) process.exitCode = 1
  } else {
    const result = await runIntegrationImport(integration, 'incremental', trigger)
    console.log(
      `${integration} incremental import ${result.runId}: ${result.records.discovered} discovered, ${result.records.created} new, ${result.records.updated} changed, ${result.records.skipped} unchanged, ${result.records.failed} failed`,
    )
  }
} finally {
  await closeDb()
}
