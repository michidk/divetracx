import '@tanstack/react-start/server-only'

import { desc, eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { importRuns, integrationState, integrations } from '@/db/schema'
import { getServerEnv } from '@/env'
import {
  createSubsurfaceConnector,
  type SubsurfaceUpload,
} from '@/modules/subsurface/server/connector.server'
import { selectableDisabledEntities } from '../entity-selection'
import {
  getImportingConnector,
  getIntegrationConnector,
  listIntegrationConnectors,
} from '../registry.server'
import type { ImportMode, ImportResult, ImportTrigger } from '../types'
import { performExport } from './export-service.server'
import {
  expireTimedOutImportRuns,
  performFullImport,
  performIncrementalImport,
} from './import-service.server'

const CONFIGURATION_HINTS: Record<string, string> = {
  divemate: 'Configure the Google Drive backup folder and server-side service account.',
  garmin:
    'Connect the Garmin Connect account below. Tokens stay in Divetracx’s server-only database.',
  opendiving:
    'Keep this logbook and an OpenDiving account in step. Create an API key with write access in OpenDiving under Settings → API keys and connect it below. The key stays in Divetracx’s server-only database.',
  subsurface:
    'Upload a logbook saved by Subsurface (.ssrf or .xml). Dives are matched by their start time, so re-uploading a newer export updates them in place.',
  json: 'Every table as versioned JSON. Export only; it cannot be imported back yet.',
  csv: 'One row per dive for spreadsheets. Export only.',
  uddf: 'UDDF 3.2.3 for other logbook software. Export only.',
}

export async function loadIntegrationStatus() {
  await expireTimedOutImportRuns()
  const environment = getServerEnv()
  return Promise.all(
    listIntegrationConnectors().map(async (connector) => {
      const [latestRun, storedState, registration] = await Promise.all([
        getDb()
          .select({
            id: importRuns.id,
            direction: importRuns.direction,
            mode: importRuns.mode,
            trigger: importRuns.trigger,
            status: importRuns.status,
            startedAt: importRuns.startedAt,
            finishedAt: importRuns.finishedAt,
            recordsDiscovered: importRuns.recordsDiscovered,
            recordsCreated: importRuns.recordsCreated,
            recordsUpdated: importRuns.recordsUpdated,
            recordsSkipped: importRuns.recordsSkipped,
            recordsFailed: importRuns.recordsFailed,
            error: importRuns.error,
          })
          .from(importRuns)
          .where(eq(importRuns.integrationKey, connector.descriptor.key))
          .orderBy(desc(importRuns.startedAt))
          .limit(1)
          .then((rows) => rows[0] ?? null),
        getDb()
          .select({ updatedAt: integrationState.updatedAt })
          .from(integrationState)
          .where(eq(integrationState.integrationKey, connector.descriptor.key))
          .limit(1)
          .then((rows) => rows[0] ?? null),
        getDb()
          .select({ disabledEntities: integrations.disabledEntities })
          .from(integrations)
          .where(eq(integrations.key, connector.descriptor.key))
          .limit(1)
          .then((rows) => rows[0] ?? null),
      ])
      const capabilities = connector.descriptor.capabilities
      // DiveMate reads from and publishes to the configured Drive folder.
      const available =
        connector.descriptor.key !== 'divemate' ||
        Boolean(environment.DIVEMATE_GOOGLE_DRIVE_FOLDER_ID)
      const configured = {
        fullImport: capabilities.fullImport && available,
        incrementalImport: capabilities.incrementalImport && available,
        fileExport: capabilities.fileExport && available,
        accountExport: capabilities.accountExport && available,
      }
      return {
        descriptor: connector.descriptor,
        configured,
        configurationHint: CONFIGURATION_HINTS[connector.descriptor.key] ?? '',
        disabledEntities: selectableDisabledEntities(
          connector.descriptor.entities,
          registration?.disabledEntities ?? [],
        ),
        latestRun,
        stateUpdatedAt: storedState?.updatedAt ?? null,
      }
    }),
  )
}

/**
 * Stores which of an integration's entities stay out of its imports. The list
 * is stored as chosen; dependants are widened at import time so a later change
 * to the dependency graph applies without re-saving.
 */
export async function saveIntegrationEntitySelection(
  integrationKey: string,
  disabledEntities: string[],
) {
  const connector = getIntegrationConnector(integrationKey)
  const descriptor = connector.descriptor
  const selection = selectableDisabledEntities(descriptor.entities, disabledEntities)
  await getDb()
    .insert(integrations)
    .values({
      key: descriptor.key,
      displayName: descriptor.displayName,
      capabilities: descriptor.capabilities,
      supportedEntities: descriptor.entities.map((entity) => entity.key),
      disabledEntities: selection,
    })
    .onConflictDoUpdate({
      target: integrations.key,
      set: { disabledEntities: selection, updatedAt: new Date() },
    })
  return { disabledEntities: selection }
}

export async function loadImportLogs() {
  await expireTimedOutImportRuns()
  return getDb()
    .select({
      id: importRuns.id,
      integrationKey: importRuns.integrationKey,
      integrationName: integrations.displayName,
      direction: importRuns.direction,
      mode: importRuns.mode,
      trigger: importRuns.trigger,
      status: importRuns.status,
      startedAt: importRuns.startedAt,
      finishedAt: importRuns.finishedAt,
      recordsDiscovered: importRuns.recordsDiscovered,
      recordsCreated: importRuns.recordsCreated,
      recordsUpdated: importRuns.recordsUpdated,
      recordsSkipped: importRuns.recordsSkipped,
      recordsFailed: importRuns.recordsFailed,
      sourceFingerprint: importRuns.sourceFingerprint,
      error: importRuns.error,
    })
    .from(importRuns)
    .innerJoin(integrations, eq(importRuns.integrationKey, integrations.key))
    .orderBy(desc(importRuns.startedAt))
    .limit(50)
}

/** Runs a two-way integration, for the CLI and scheduled jobs. */
export async function runIntegrationSync(integrationKey: string, trigger: ImportTrigger) {
  const connector = getIntegrationConnector(integrationKey)
  if (!connector.descriptor.capabilities.sync || !connector.synchronize) {
    throw new Error(`${connector.descriptor.displayName} does not synchronize`)
  }
  return connector.synchronize(trigger)
}

export function runIntegrationImport(
  integrationKey: string,
  mode: ImportMode,
  trigger: ImportTrigger = 'manual',
) {
  const connector = getImportingConnector(integrationKey)
  return mode === 'full'
    ? performFullImport(connector, { trigger })
    : performIncrementalImport(connector, { trigger })
}

function summarizeImportResult(result: ImportResult) {
  return {
    runId: result.runId,
    integrationKey: result.integrationKey,
    mode: result.mode,
    status: result.status,
    sourceFingerprint: result.sourceFingerprint,
    records: result.records,
    canonical: {
      created: result.canonical.created,
      updated: result.canonical.updated,
      skipped: result.canonical.skipped,
      byEntity: result.canonical.byEntity ?? null,
    },
  }
}

export async function runIntegrationImportForUi(
  integrationKey: string,
  mode: ImportMode,
) {
  return summarizeImportResult(await runIntegrationImport(integrationKey, mode, 'manual'))
}

export async function importSubsurfaceUpload(upload: SubsurfaceUpload) {
  const result = await performIncrementalImport(createSubsurfaceConnector(upload), {
    trigger: 'manual',
  })
  return summarizeImportResult(result)
}

export async function exportResponse(integrationKey: string) {
  const file = await performExport(
    getIntegrationConnector(integrationKey),
    'file',
    'manual',
  )
  const body =
    typeof file.body === 'string'
      ? file.body
      : new Blob([Uint8Array.from(file.body)], { type: file.contentType })
  return new Response(body, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${file.fileName.replaceAll('"', '')}"`,
      'Content-Type': file.contentType,
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
