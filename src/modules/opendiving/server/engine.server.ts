import '@tanstack/react-start/server-only'

import { eq } from 'drizzle-orm'
import { type DatabaseTransaction, getDb } from '@/db'
import { importRuns } from '@/db/schema'
import {
  ensureIntegration,
  safeError,
  withImportLock,
} from '@/modules/integrations/server/import-service.server'
import { hashValue } from '@/modules/integrations/server/record-hash.server'
import type { ImportTrigger, IntegrationConnector } from '@/modules/integrations/types'
import {
  type PlannedAction,
  planKind,
  type SideRecord,
  type SyncDirection,
} from '../plan'
import {
  addReviewItem,
  deleteLink,
  INTEGRATION_KEY,
  loadKindState,
  saveLink,
} from './store.server'

/**
 * Translates references between both sides through the links stored so far.
 * Shared views refer to other records by their remote id, so a reference reads
 * the same on both sides once both records are linked.
 */
export class RefIndex {
  private remoteByLocal = new Map<string, string>()
  private localByRemote = new Map<string, string>()

  set(kind: string, localId: string, remoteId: string) {
    this.remoteByLocal.set(`${kind}:${localId}`, remoteId)
    this.localByRemote.set(`${kind}:${remoteId}`, localId)
  }

  /** The remote id, or a placeholder that never matches a remote id. */
  toRemote(kind: string, localId: string | null) {
    if (!localId) return null
    return this.remoteByLocal.get(`${kind}:${localId}`) ?? `${UNLINKED}${localId}`
  }

  toLocal(kind: string, remoteId: string | null) {
    if (!remoteId || isUnlinked(remoteId)) return null
    return this.localByRemote.get(`${kind}:${remoteId}`) ?? null
  }
}

const UNLINKED = 'unlinked:'

/** A reference to a local record that has no remote counterpart yet. */
export function isUnlinked(reference: string) {
  return reference.startsWith(UNLINKED)
}

export interface SyncContext {
  refs: RefIndex
  /** Whether the owner synchronizes this record kind. */
  enabled(kind: string): boolean
}

/**
 * One record as a shared view. `token` captures details only this side has,
 * such as a file revision, so changing them counts as a change of the record
 * without making both sides look different.
 */
export interface LoadedRecord<TView> {
  id: string
  view: TView
  token?: string
}

/** Reads and writes one record kind on both sides as shared views. */
export interface KindAdapter<TView> {
  kind: string
  label: string
  loadLocal(context: SyncContext): Promise<LoadedRecord<TView>[]>
  /** Loads every remote record; later writes may use what it cached. */
  loadRemote(context: SyncContext): Promise<LoadedRecord<TView>[]>
  matches(local: TView, remote: TView): boolean
  /** `localId` names the source record, for details outside the view. */
  createRemote(
    context: SyncContext,
    view: TView,
    localId: string,
  ): Promise<LoadedRecord<TView>>
  /** Writes the view over the remote record and returns it as stored. */
  updateRemote(
    context: SyncContext,
    remoteId: string,
    view: TView,
    localId: string,
  ): Promise<LoadedRecord<TView>>
  createLocal(
    context: SyncContext,
    transaction: DatabaseTransaction,
    view: TView,
    remoteId: string,
  ): Promise<string>
  updateLocal(
    context: SyncContext,
    transaction: DatabaseTransaction,
    localId: string,
    view: TView,
    remoteId: string,
  ): Promise<void>
  /** Reloads one local record after a write so its stored hash is exact. */
  reloadLocal(
    context: SyncContext,
    transaction: DatabaseTransaction,
    localId: string,
  ): Promise<LoadedRecord<TView>>
  /** What the owner compares when deciding; large details are summarized. */
  summary(view: TView): Record<string, unknown>
}

export interface KindCounts {
  sent: number
  received: number
  unchanged: number
  review: number
  failed: number
}

export interface SyncRunResult {
  runId: string
  direction: SyncDirection
  byKind: Record<string, KindCounts>
  totals: KindCounts
  errors: string[]
}

function hashed<TView>(record: LoadedRecord<TView>): SideRecord<TView> {
  const shared = hashValue(record.view)
  return {
    id: record.id,
    view: record.view,
    shared,
    hash: record.token === undefined ? shared : hashValue([shared, record.token]),
  }
}

const emptyCounts = (): KindCounts => ({
  sent: 0,
  received: 0,
  unchanged: 0,
  review: 0,
  failed: 0,
})

async function execute<TView>(
  adapter: KindAdapter<TView>,
  context: SyncContext,
  action: PlannedAction<TView>,
  counts: KindCounts,
) {
  const kind = adapter.kind
  const db = getDb()
  const link = async (
    executor: Parameters<typeof saveLink>[0],
    localId: string,
    remoteId: string,
    localHash: string,
    remoteHash: string,
  ) => {
    await saveLink(executor, kind, { localId, remoteId, localHash, remoteHash })
    context.refs.set(kind, localId, remoteId)
  }

  switch (action.type) {
    case 'unchanged':
      counts.unchanged++
      return
    case 'adopt':
      await link(
        db,
        action.local.id,
        action.remote.id,
        action.local.hash,
        action.remote.hash,
      )
      counts.unchanged++
      return
    case 'send': {
      const stored = hashed(
        await adapter.updateRemote(
          context,
          action.remote.id,
          action.local.view,
          action.local.id,
        ),
      )
      await link(db, action.local.id, action.remote.id, action.local.hash, stored.hash)
      counts.sent++
      return
    }
    case 'create-remote': {
      const created = hashed(
        await adapter.createRemote(context, action.local.view, action.local.id),
      )
      await link(db, action.local.id, created.id, action.local.hash, created.hash)
      counts.sent++
      return
    }
    case 'receive':
    case 'create-local': {
      const remote = action.remote
      await db.transaction(async (transaction) => {
        const localId =
          action.type === 'receive'
            ? action.local.id
            : await adapter.createLocal(context, transaction, remote.view, remote.id)
        if (action.type === 'receive') {
          await adapter.updateLocal(context, transaction, localId, remote.view, remote.id)
        }
        const stored = hashed(await adapter.reloadLocal(context, transaction, localId))
        await link(transaction, localId, remote.id, stored.hash, remote.hash)
      })
      counts.received++
      return
    }
    case 'conflict':
      await addReviewItem(db, {
        kind,
        reason: 'conflict',
        localId: action.local.id,
        remoteId: action.remote.id,
        localHash: action.local.hash,
        remoteHash: action.remote.hash,
        localVersion: adapter.summary(action.local.view),
        remoteVersion: adapter.summary(action.remote.view),
      })
      counts.review++
      return
    case 'uncertain':
      await addReviewItem(db, {
        kind,
        reason: 'uncertain_pair',
        localId: action.local.id,
        localHash: action.local.hash,
        candidateRemoteIds: action.candidates.map((candidate) => candidate.id),
        localVersion: adapter.summary(action.local.view),
        remoteVersion: {
          candidates: action.candidates.map((candidate) => ({
            id: candidate.id,
            ...adapter.summary(candidate.view),
          })),
        },
      })
      counts.review++
      return
    case 'missing-local':
      await addReviewItem(db, {
        kind,
        reason: 'missing_local',
        localId: action.link.localId,
        remoteId: action.link.remoteId,
        remoteVersion: adapter.summary(action.remote.view),
      })
      counts.review++
      return
    case 'missing-remote':
      await addReviewItem(db, {
        kind,
        reason: 'missing_remote',
        localId: action.link.localId,
        remoteId: action.link.remoteId,
        localVersion: adapter.summary(action.local.view),
      })
      counts.review++
      return
    case 'forget':
      await deleteLink(db, kind, action.link.localId)
      return
  }
}

export interface SyncRunOptions {
  connector: IntegrationConnector
  adapters: readonly KindAdapter<unknown>[]
  direction: SyncDirection
  trigger: ImportTrigger
  /** Checks the account before anything is read or written. */
  verify(): Promise<string>
  /** Hands adapters the run's context once it exists. */
  onContext?(context: SyncContext): void
}

/**
 * One synchronization run. Record kinds run in adapter order, so the records
 * a dive refers to are linked before the dive itself.
 */
export async function runSync(options: SyncRunOptions): Promise<SyncRunResult> {
  const disabled = await ensureIntegration(options.connector)
  return withImportLock(async () => {
    const startedAt = new Date()
    const [run] = await getDb()
      .insert(importRuns)
      .values({
        integrationKey: INTEGRATION_KEY,
        // The chosen direction is kept in the diagnostics.
        direction: 'sync',
        mode: 'incremental',
        trigger: options.trigger,
        status: 'running',
        startedAt,
      })
      .returning({ id: importRuns.id })
    if (!run) throw new Error('Could not record the synchronization run')

    const byKind: Record<string, KindCounts> = {}
    const errors: string[] = []
    try {
      const account = await options.verify()
      const context: SyncContext = {
        refs: new RefIndex(),
        enabled: (kind) => !disabled.has(kind),
      }
      options.onContext?.(context)
      const enabled = options.adapters.filter((adapter) => context.enabled(adapter.kind))
      const states = new Map(
        await Promise.all(
          enabled.map(
            async (adapter) => [adapter.kind, await loadKindState(adapter.kind)] as const,
          ),
        ),
      )
      for (const [kind, state] of states) {
        for (const link of state.links)
          context.refs.set(kind, link.localId, link.remoteId)
      }

      for (const adapter of enabled) {
        const counts = emptyCounts()
        byKind[adapter.kind] = counts
        const state = states.get(adapter.kind)
        if (!state) continue
        // Views are built after earlier kinds ran, so their new links resolve.
        const [local, remote] = await Promise.all([
          adapter.loadLocal(context),
          adapter.loadRemote(context),
        ])
        const actions = planKind({
          direction: options.direction,
          local: local.map(hashed),
          remote: remote.map(hashed),
          ...state,
          matches: (left, right) => adapter.matches(left, right),
        })
        for (const action of actions) {
          try {
            await execute(adapter, context, action, counts)
          } catch (error) {
            counts.failed++
            if (errors.length < 20) errors.push(`${adapter.label}: ${safeError(error)}`)
          }
        }
      }

      const totals = Object.values(byKind).reduce((sum, counts) => {
        for (const key of Object.keys(sum) as Array<keyof KindCounts>)
          sum[key] += counts[key]
        return sum
      }, emptyCounts())
      await getDb()
        .update(importRuns)
        .set({
          status: totals.failed > 0 ? 'partially_failed' : 'succeeded',
          finishedAt: new Date(),
          recordsDiscovered:
            totals.sent + totals.received + totals.unchanged + totals.review,
          recordsCreated: totals.received,
          recordsUpdated: totals.sent,
          recordsSkipped: totals.unchanged + totals.review,
          recordsFailed: totals.failed,
          sourceFingerprint: account,
          diagnostics: { direction: options.direction, byKind, totals },
          error: errors.length > 0 ? errors.join('\n').slice(0, 4_000) : null,
        })
        .where(eq(importRuns.id, run.id))
      return { runId: run.id, direction: options.direction, byKind, totals, errors }
    } catch (error) {
      await getDb()
        .update(importRuns)
        .set({
          status: 'failed',
          finishedAt: new Date(),
          diagnostics: { direction: options.direction, byKind },
          error: safeError(error),
        })
        .where(eq(importRuns.id, run.id))
        .catch(() => undefined)
      throw error
    }
  })
}
