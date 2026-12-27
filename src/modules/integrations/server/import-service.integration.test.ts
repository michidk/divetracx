import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { and, desc, eq } from 'drizzle-orm'
import { closeDb, getDb } from '@/db'
import {
  diveSites,
  dives,
  externalRecordLinks,
  externalRecords,
  importRuns,
  integrationState,
  integrations,
  ownerEdits,
  syncDecisions,
} from '@/db/schema'
import { mergeDivesInto } from '@/modules/dives/server/merge.server'
import type { ExternalRecordInput, ImportingConnector } from '../types'
import { MATCHED_LINK_ROLE } from '../types'
import { deleteConnection, loadConnection, saveConnection } from './connections.server'
import { performExport } from './export-service.server'
import {
  expireTimedOutImportRuns,
  ImportAlreadyRunningError,
  performFullImport,
  performIncrementalImport,
} from './import-service.server'
import {
  loadSyncDecisions,
  recordOwnerEdits,
  resolveSyncDecision,
} from './owner-edits.server'

const enabled = process.env.RUN_IMPORT_INTEGRATION_TESTS === 'true'
const INTEGRATION_KEY = 'test-import'

interface TestBatch {
  records: ExternalRecordInput[]
  cursor: string
  failApply?: boolean
  failPrepare?: boolean
  prepareStarted?: () => void
  waitForPrepare?: (signal: AbortSignal) => Promise<void>
}

let batch: TestBatch = { records: [], cursor: '0' }

const connector: ImportingConnector = {
  descriptor: {
    key: INTEGRATION_KEY,
    displayName: 'Test import',
    capabilities: {
      fullImport: true,
      incrementalImport: true,
      importSource: 'account',
      fileExport: false,
      accountExport: false,
    },
    entities: [
      {
        key: 'dives',
        label: 'Dives',
        description: 'Synthetic dives',
        recordTypes: ['dive'],
      },
    ],
  },
  async prepareImport(context) {
    batch.prepareStarted?.()
    await batch.waitForPrepare?.(context.signal)
    if (batch.failPrepare) throw new Error('synthetic prepare failure')
    return {
      records: batch.records,
      data: null,
      nextState: { cursor: batch.cursor },
      validation: { complete: true, sourceDescription: 'synthetic complete feed' },
    }
  },
  async applyImport(context) {
    if (batch.failApply) throw new Error('synthetic apply failure')
    let created = 0
    let updated = 0
    let skipped = 0
    for (const record of context.records) {
      if (record.change === 'unchanged') {
        skipped += 1
        continue
      }
      const link = record.canonicalLinks.find(
        (candidate) => candidate.canonicalEntityType === 'dive',
      )
      // A matched dive belongs to the logbook, not to this feed: it is only
      // ever enriched, exactly as the real connectors treat one.
      if (link?.role === MATCHED_LINK_ROLE) {
        skipped += 1
        continue
      }
      const raw = record.input.rawPayload
      const values = {
        diveDate: String(raw.diveDate),
        durationSeconds: Number(raw.durationSeconds),
        maximumDepthMeters: String(raw.maximumDepthMeters),
        notes: typeof raw.notes === 'string' ? raw.notes : null,
        updatedAt: new Date(),
      }
      const existingId = context.findCanonicalId('dive', record.input.identityKey, 'dive')
      let diveId = existingId
      if (diveId) {
        await context.transaction.update(dives).set(values).where(eq(dives.id, diveId))
        updated += 1
      } else {
        const [inserted] = await context.transaction
          .insert(dives)
          .values(values)
          .returning({ id: dives.id })
        diveId = inserted?.id ?? null
        created += 1
      }
      if (!diveId) throw new Error('Synthetic connector failed to store a dive')
      await context.linkCanonicalRecord(record.id, 'dive', diveId)
    }
    return { created, updated, skipped }
  },
}

const OTHER_INTEGRATION_KEY = 'test-import-other'
const otherConnector: ImportingConnector = {
  ...connector,
  descriptor: { ...connector.descriptor, key: OTHER_INTEGRATION_KEY },
}

function diveRecord(
  identityKey: string,
  maximumDepthMeters: number,
  notes?: string,
): ExternalRecordInput {
  return {
    entityType: 'dive',
    identityKey,
    externalId: identityKey,
    rawPayload: {
      diveDate: '2026-09-01',
      durationSeconds: 1_800,
      maximumDepthMeters,
      ...(notes ? { notes } : {}),
    },
  }
}

describe.skipIf(!enabled)('generic import service database contract', () => {
  beforeAll(async () => {
    const db = getDb()
    await db.delete(dives)
    await db
      .delete(integrationState)
      .where(eq(integrationState.integrationKey, INTEGRATION_KEY))
    await db
      .delete(externalRecords)
      .where(eq(externalRecords.integrationKey, INTEGRATION_KEY))
    await db.delete(importRuns).where(eq(importRuns.integrationKey, INTEGRATION_KEY))
    await db.delete(integrations).where(eq(integrations.key, INTEGRATION_KEY))
    await db
      .delete(importRuns)
      .where(eq(importRuns.integrationKey, OTHER_INTEGRATION_KEY))
    await db.delete(integrations).where(eq(integrations.key, OTHER_INTEGRATION_KEY))
  })

  afterAll(async () => {
    await closeDb()
  })

  test('is idempotent, updates changed records, advances state only on success, and retains provenance', async () => {
    batch = { records: [diveRecord('activity-1', 18)], cursor: '1' }
    const first = await performIncrementalImport(connector, { trigger: 'manual' })
    expect(first.records).toMatchObject({ created: 1, updated: 0, skipped: 0 })

    batch = { records: [diveRecord('activity-1', 18)], cursor: '2' }
    const repeated = await performIncrementalImport(connector, { trigger: 'manual' })
    expect(repeated.records).toMatchObject({ created: 0, updated: 0, skipped: 1 })
    expect(await getDb().select().from(dives)).toHaveLength(1)

    batch = {
      records: [
        diveRecord('activity-1', 24, 'changed externally'),
        diveRecord('activity-2', 12),
      ],
      cursor: '3',
    }
    const changed = await performIncrementalImport(connector, { trigger: 'manual' })
    expect(changed.canonical).toMatchObject({ created: 1, updated: 1 })
    expect(await getDb().select().from(dives)).toHaveLength(2)

    const provenance = await getDb()
      .select({
        identityKey: externalRecords.identityKey,
        diveId: externalRecordLinks.canonicalEntityId,
      })
      .from(externalRecordLinks)
      .innerJoin(
        externalRecords,
        eq(externalRecordLinks.externalRecordId, externalRecords.id),
      )
      .where(eq(externalRecords.integrationKey, INTEGRATION_KEY))
    expect(provenance.map((item) => item.identityKey).sort()).toEqual([
      'activity-1',
      'activity-2',
    ])

    batch = {
      records: [diveRecord('activity-3', 30)],
      cursor: 'must-not-advance',
      failApply: true,
    }
    await expect(
      performIncrementalImport(connector, { trigger: 'manual' }),
    ).rejects.toThrow('synthetic apply failure')
    const [state] = await getDb()
      .select({ state: integrationState.state })
      .from(integrationState)
      .where(eq(integrationState.integrationKey, INTEGRATION_KEY))
    expect(state?.state).toEqual({ cursor: '3' })
    expect(await getDb().select().from(dives)).toHaveLength(2)
  })

  test('full import replaces imported records, preserves manual data, and is failure-safe', async () => {
    const [manual] = await getDb()
      .insert(dives)
      .values({ diveDate: '2026-08-01', durationSeconds: 600, notes: 'manual' })
      .returning({ id: dives.id })
    batch = { records: [diveRecord('replacement', 40)], cursor: 'full-1' }
    const result = await performFullImport(connector, { trigger: 'manual' })
    expect(result.mode).toBe('full')
    const afterFull = await getDb().select().from(dives)
    expect(afterFull).toHaveLength(2)
    expect(afterFull.some((dive) => dive.id === manual?.id)).toBe(true)
    expect(afterFull.some((dive) => dive.maximumDepthMeters === '40.00')).toBe(true)

    batch = {
      records: [diveRecord('broken-replacement', 99)],
      cursor: 'full-broken',
      failPrepare: true,
    }
    await expect(performFullImport(connector, { trigger: 'manual' })).rejects.toThrow(
      'synthetic prepare failure',
    )
    expect(await getDb().select().from(dives)).toEqual(afterFull)

    await expect(performFullImport(connector, { trigger: 'schedule' })).rejects.toThrow(
      'Full imports must be initiated manually',
    )
  })

  test('full import leaves other integrations and rows still in use alone', async () => {
    const db = getDb()
    batch = { records: [diveRecord('other-1', 22)], cursor: 'other-1' }
    await performIncrementalImport(otherConnector, { trigger: 'manual' })
    const otherBefore = await db
      .select()
      .from(externalRecords)
      .where(eq(externalRecords.integrationKey, OTHER_INTEGRATION_KEY))
    expect(otherBefore).toHaveLength(1)

    // A site this integration produced, used by a hand-logged dive.
    const [site] = await db
      .insert(diveSites)
      .values({ name: 'Scoped replacement reef' })
      .returning({ id: diveSites.id })
    if (!site) throw new Error('Could not create the site')
    const [siteRecord] = await db
      .insert(externalRecords)
      .values({
        integrationKey: INTEGRATION_KEY,
        entityType: 'site',
        identityKey: 'site-1',
        rawPayload: {},
        contentHash: 'site-1',
      })
      .returning({ id: externalRecords.id })
    if (!siteRecord) throw new Error('Could not create the site record')
    await db.insert(externalRecordLinks).values({
      externalRecordId: siteRecord.id,
      canonicalEntityType: 'dive_site',
      canonicalEntityId: site.id,
    })
    const [manual] = await db
      .insert(dives)
      .values({ diveDate: '2026-08-02', durationSeconds: 900, siteId: site.id })
      .returning({ id: dives.id })

    batch = { records: [diveRecord('scoped-replacement', 31)], cursor: 'full-2' }
    await performFullImport(connector, { trigger: 'manual' })

    const otherAfter = await db
      .select()
      .from(externalRecords)
      .where(eq(externalRecords.integrationKey, OTHER_INTEGRATION_KEY))
    expect(otherAfter.map((record) => record.id)).toEqual(
      otherBefore.map((record) => record.id),
    )
    const [otherState] = await db
      .select({ state: integrationState.state })
      .from(integrationState)
      .where(eq(integrationState.integrationKey, OTHER_INTEGRATION_KEY))
    expect(otherState?.state).toEqual({ cursor: 'other-1' })
    const remaining = await db.select().from(dives)
    expect(remaining.some((dive) => dive.maximumDepthMeters === '22.00')).toBe(true)
    expect(remaining.some((dive) => dive.maximumDepthMeters === '40.00')).toBe(false)
    expect(remaining.find((dive) => dive.id === manual?.id)?.siteId).toBe(site.id)

    // Other test files read the first site they find, so leave none behind.
    await db
      .delete(externalRecords)
      .where(eq(externalRecords.integrationKey, OTHER_INTEGRATION_KEY))
    await db.delete(dives)
    await db.delete(diveSites).where(eq(diveSites.id, site.id))
  })

  test('records exports in run history and refuses undeclared abilities', async () => {
    const db = getDb()
    const exporting: ImportingConnector = {
      ...connector,
      descriptor: {
        ...connector.descriptor,
        capabilities: { ...connector.descriptor.capabilities, fileExport: true },
      },
      exportFile: async () => ({
        body: 'dives',
        fileName: 'dives.txt',
        contentType: 'text/plain',
        recordCount: 3,
      }),
    }
    const runs = () =>
      db
        .select()
        .from(importRuns)
        .where(eq(importRuns.integrationKey, INTEGRATION_KEY))
        .orderBy(desc(importRuns.startedAt))
    const before = (await runs()).length

    // The test connector declares no export, and this one no account export.
    await expect(performExport(connector, 'file', 'manual')).rejects.toThrow(
      'does not support export',
    )
    await expect(performExport(exporting, 'account', 'manual')).rejects.toThrow(
      'does not support export to an account',
    )
    expect(await runs()).toHaveLength(before)

    const file = await performExport(exporting, 'file', 'manual')
    expect(file.fileName).toBe('dives.txt')
    const [recorded] = await runs()
    expect(recorded).toMatchObject({
      direction: 'export',
      trigger: 'manual',
      status: 'succeeded',
      recordsDiscovered: 3,
      diagnostics: { target: 'file', fileName: 'dives.txt' },
    })

    exporting.exportFile = async () => {
      throw new Error('synthetic export failure')
    }
    await expect(performExport(exporting, 'file', 'manual')).rejects.toThrow(
      'synthetic export failure',
    )
    expect((await runs())[0]).toMatchObject({
      direction: 'export',
      status: 'failed',
      error: 'synthetic export failure',
    })
  })

  test('keeps owner edits and lists a changed source value for a decision', async () => {
    const db = getDb()
    await db.delete(ownerEdits)
    await db.delete(syncDecisions)
    const sync = async (depth: number, notes: string) => {
      batch = { records: [diveRecord('edited', depth, notes)], cursor: `edit-${depth}` }
      await performIncrementalImport(connector, { trigger: 'manual' })
      const [dive] = await db.select().from(dives).where(eq(dives.notes, notes))
      const [mine] = await db.select().from(dives).where(eq(dives.notes, 'mine'))
      return dive ?? mine
    }
    const imported = await sync(10, 'source 1')
    if (!imported) throw new Error('The dive was not imported')
    const diveId = imported.id
    const read = async () =>
      (await db.select().from(dives).where(eq(dives.id, diveId)))[0]

    // Saving a form resubmits untouched values; only the real change counts.
    const edit = { notes: 'mine', maximumDepthMeters: '10' }
    await recordOwnerEdits(db, 'dive', diveId, edit)
    await db.update(dives).set(edit).where(eq(dives.id, diveId))
    expect(await db.select().from(ownerEdits)).toHaveLength(1)

    // The source changes another value: it arrives, and the edit stays.
    await sync(11, 'source 1')
    expect(await read()).toMatchObject({ notes: 'mine', maximumDepthMeters: '11.00' })
    expect(await loadSyncDecisions()).toHaveLength(0)

    // The source changes the edited value: the edit stays and is listed once.
    await sync(11, 'source 2')
    await sync(12, 'source 2')
    expect(await read()).toMatchObject({ notes: 'mine', maximumDepthMeters: '12.00' })
    const [decision] = await loadSyncDecisions()
    expect(await loadSyncDecisions()).toHaveLength(1)
    expect(decision).toMatchObject({
      field: 'notes',
      ownerValue: 'mine',
      sourceValue: 'source 2',
      integrationName: 'Test import',
    })

    // Keeping mine is remembered: the same source value is not listed again.
    if (!decision) throw new Error('No decision was listed')
    await resolveSyncDecision(decision.id, 'mine')
    await sync(13, 'source 2')
    expect(await read()).toMatchObject({ notes: 'mine', maximumDepthMeters: '13.00' })
    expect(await loadSyncDecisions()).toHaveLength(0)

    // Taking the source value ends the protection.
    await sync(13, 'source 3')
    const [next] = await loadSyncDecisions()
    if (!next) throw new Error('No decision was listed')
    await resolveSyncDecision(next.id, 'source')
    expect((await read())?.notes).toBe('source 3')
    expect(await db.select().from(ownerEdits)).toHaveLength(0)
    await sync(13, 'source 4')
    expect((await read())?.notes).toBe('source 4')
  })

  test('stores one connection per integration', async () => {
    await saveConnection(INTEGRATION_KEY, { token: 'first' }, { account: 'diver' })
    await saveConnection(INTEGRATION_KEY, { token: 'second' })
    expect(await loadConnection(INTEGRATION_KEY)).toMatchObject({
      secret: { token: 'second' },
      settings: {},
    })
    await deleteConnection(INTEGRATION_KEY)
    expect(await loadConnection(INTEGRATION_KEY)).toBeNull()
  })

  test('keeps a merged dive syncing without undoing the merge', async () => {
    await getDb().delete(dives)
    await getDb()
      .delete(externalRecords)
      .where(eq(externalRecords.integrationKey, INTEGRATION_KEY))

    batch = {
      records: [diveRecord('split-a', 28), diveRecord('split-b', 12)],
      cursor: 'merge-1',
    }
    await performIncrementalImport(connector, { trigger: 'manual' })
    const imported = await getDb()
      .select({ id: dives.id, maximumDepthMeters: dives.maximumDepthMeters })
      .from(dives)
      .orderBy(desc(dives.maximumDepthMeters))
    const keeper = imported[0]
    const absorbed = imported[1]
    if (!keeper || !absorbed) throw new Error('The import did not produce two dives')

    await mergeDivesInto(keeper.id, [absorbed.id])
    expect(await getDb().select().from(dives)).toHaveLength(1)

    // The absorbed dive's record now matches the keeper, so re-running the
    // import does not bring it back.
    batch = {
      records: [diveRecord('split-a', 28), diveRecord('split-b', 12)],
      cursor: 'merge-2',
    }
    await performIncrementalImport(connector, { trigger: 'manual' })
    expect(await getDb().select().from(dives)).toHaveLength(1)

    // The keeper is still an ordinary imported dive: an upstream edit reaches
    // it, and the dive it absorbed is still not recreated.
    batch = {
      records: [diveRecord('split-a', 28, 'edited upstream'), diveRecord('split-b', 12)],
      cursor: 'merge-3',
    }
    await performIncrementalImport(connector, { trigger: 'manual' })
    const afterEdit = await getDb().select().from(dives)
    expect(afterEdit).toHaveLength(1)
    expect(afterEdit[0]?.id).toBe(keeper.id)
    expect(afterEdit[0]?.notes).toBe('edited upstream')

    // Both records point at the merged dive, one as its own and one as matched.
    const provenance = await getDb()
      .select({
        identityKey: externalRecords.identityKey,
        diveId: externalRecordLinks.canonicalEntityId,
        role: externalRecordLinks.role,
      })
      .from(externalRecordLinks)
      .innerJoin(
        externalRecords,
        eq(externalRecordLinks.externalRecordId, externalRecords.id),
      )
      .where(
        and(
          eq(externalRecords.integrationKey, INTEGRATION_KEY),
          eq(externalRecords.entityType, 'dive'),
        ),
      )
    expect(provenance).toHaveLength(2)
    expect(provenance.every((item) => item.diveId === keeper.id)).toBe(true)
    expect(provenance.map((item) => item.role).sort()).toEqual([
      MATCHED_LINK_ROLE,
      'produced',
    ])
  })

  test('leaves switched-off entities out of the import until they are switched back on', async () => {
    await getDb().delete(dives)
    await getDb()
      .delete(externalRecords)
      .where(eq(externalRecords.integrationKey, INTEGRATION_KEY))
    await getDb()
      .update(integrations)
      .set({ disabledEntities: ['dives'] })
      .where(eq(integrations.key, INTEGRATION_KEY))

    batch = { records: [diveRecord('hidden-1', 15)], cursor: 'selection-1' }
    const withoutDives = await performIncrementalImport(connector, { trigger: 'manual' })
    expect(withoutDives.records).toMatchObject({ discovered: 0, created: 0 })
    expect(withoutDives.diagnostics).toMatchObject({
      disabledEntities: ['dives'],
      recordsSkippedByEntity: 1,
    })
    expect(await getDb().select().from(dives)).toHaveLength(0)
    expect(
      await getDb()
        .select()
        .from(externalRecords)
        .where(eq(externalRecords.integrationKey, INTEGRATION_KEY)),
    ).toHaveLength(0)

    // Switching the entity back on imports the record as new, not as unchanged.
    await getDb()
      .update(integrations)
      .set({ disabledEntities: [] })
      .where(eq(integrations.key, INTEGRATION_KEY))
    batch = { records: [diveRecord('hidden-1', 15)], cursor: 'selection-2' }
    const withDives = await performIncrementalImport(connector, { trigger: 'manual' })
    expect(withDives.records).toMatchObject({ discovered: 1, created: 1 })
    expect(withDives.diagnostics).not.toHaveProperty('disabledEntities')
    expect(await getDb().select().from(dives)).toHaveLength(1)
  })

  test('allows only one import job to run at a time', async () => {
    let notifyStarted: (() => void) | undefined
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve
    })
    let unblockPrepare: (() => void) | undefined
    const blocked = new Promise<void>((resolve) => {
      unblockPrepare = resolve
    })
    batch = {
      records: [],
      cursor: 'concurrency',
      prepareStarted: () => notifyStarted?.(),
      waitForPrepare: () => blocked,
    }

    const first = performIncrementalImport(connector, { trigger: 'manual' })
    await started
    await expect(
      performIncrementalImport(connector, { trigger: 'schedule' }),
    ).rejects.toBeInstanceOf(ImportAlreadyRunningError)
    unblockPrepare?.()
    await expect(first).resolves.toMatchObject({ status: 'succeeded' })
  })

  test('aborts and records imports that exceed the overall deadline', async () => {
    const originalTimeout = process.env.IMPORT_TIMEOUT_MS
    process.env.IMPORT_TIMEOUT_MS = '200'
    batch = {
      records: [],
      cursor: 'timeout',
      waitForPrepare: (signal) =>
        new Promise((_, reject) => {
          signal.throwIfAborted()
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    }

    try {
      await expect(
        performIncrementalImport(connector, { trigger: 'manual' }),
      ).rejects.toThrow('Synchronization timed out after 200ms')
      const [latest] = await getDb()
        .select({ status: importRuns.status, error: importRuns.error })
        .from(importRuns)
        .where(eq(importRuns.integrationKey, INTEGRATION_KEY))
        .orderBy(desc(importRuns.startedAt))
        .limit(1)
      expect(latest).toEqual({
        status: 'failed',
        error: 'Synchronization timed out after 200ms',
      })
    } finally {
      if (originalTimeout === undefined) delete process.env.IMPORT_TIMEOUT_MS
      else process.env.IMPORT_TIMEOUT_MS = originalTimeout
    }
  })

  test('marks abandoned running entries as timed out', async () => {
    const now = new Date()
    const [abandoned] = await getDb()
      .insert(importRuns)
      .values({
        integrationKey: INTEGRATION_KEY,
        mode: 'incremental',
        trigger: 'schedule',
        status: 'running',
        startedAt: new Date(now.getTime() - 1_000),
      })
      .returning({ id: importRuns.id })
    if (!abandoned) throw new Error('Could not create abandoned test run')

    await expireTimedOutImportRuns(500, now)

    const [expired] = await getDb()
      .select({ status: importRuns.status, error: importRuns.error })
      .from(importRuns)
      .where(eq(importRuns.id, abandoned.id))
    expect(expired).toEqual({
      status: 'failed',
      error: 'Synchronization timed out after 500ms',
    })
  })
})
