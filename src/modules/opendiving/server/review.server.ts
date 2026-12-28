import '@tanstack/react-start/server-only'

import { and, asc, eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { syncReviewItems } from '@/db/schema'
import { OPENDIVING_ENTITIES } from '../entities'
import { addRule, deleteLink, INTEGRATION_KEY, saveLink } from './store.server'

type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }
type Version = Record<string, JsonValue> | null

/** A hash no record has, so the next run treats that side as changed. */
const DECIDED = 'decided'

export type ReviewChoice =
  | { type: 'keep'; side: 'local' | 'remote' }
  | { type: 'pair'; remoteId: string }
  | { type: 'new' }
  | { type: 'restore' }
  | { type: 'ignore' }

export async function loadOpenDivingReviewItems() {
  const rows = await getDb()
    .select()
    .from(syncReviewItems)
    .where(eq(syncReviewItems.integrationKey, INTEGRATION_KEY))
    .orderBy(asc(syncReviewItems.createdAt))
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    kindLabel:
      OPENDIVING_ENTITIES.find((entity) => entity.key === row.kind)?.label ?? row.kind,
    reason: row.reason,
    localId: row.localId,
    remoteId: row.remoteId,
    // Stored from JSON-safe views.
    localVersion: row.localVersion as Version,
    remoteVersion: row.remoteVersion as Version,
    candidateRemoteIds: row.candidateRemoteIds ?? [],
    createdAt: row.createdAt,
  }))
}

/**
 * Records the owner's decision. Nothing is written to either side here: the
 * next run applies it, and only while the decided side still looks as shown.
 */
export async function resolveOpenDivingReviewItem(id: string, choice: ReviewChoice) {
  await getDb().transaction(async (transaction) => {
    const [item] = await transaction
      .select()
      .from(syncReviewItems)
      .where(
        and(
          eq(syncReviewItems.id, id),
          eq(syncReviewItems.integrationKey, INTEGRATION_KEY),
        ),
      )
      .limit(1)
    if (!item) throw new Error('This decision was already made')
    const { kind, localId, remoteId } = item

    const allowed: Record<typeof item.reason, ReviewChoice['type'][]> = {
      conflict: ['keep'],
      uncertain_pair: ['pair', 'new'],
      missing_local: ['restore', 'ignore'],
      missing_remote: ['restore', 'ignore'],
    }
    if (!allowed[item.reason].includes(choice.type)) {
      throw new Error('That choice does not apply to this item')
    }

    if (choice.type === 'keep') {
      if (!localId || !remoteId) throw new Error('The conflict lost one of its records')
      await saveLink(transaction, kind, {
        localId,
        remoteId,
        localHash: choice.side === 'local' ? DECIDED : (item.localHash ?? DECIDED),
        remoteHash: choice.side === 'remote' ? DECIDED : (item.remoteHash ?? DECIDED),
      })
    } else if (choice.type === 'pair') {
      if (!localId || !item.candidateRemoteIds?.includes(choice.remoteId)) {
        throw new Error('Pick one of the listed OpenDiving records')
      }
      // Both sides count as changed: equal records are linked as they are,
      // differing ones come back as a conflict in two-way mode.
      await saveLink(transaction, kind, {
        localId,
        remoteId: choice.remoteId,
        localHash: DECIDED,
        remoteHash: DECIDED,
      })
    } else if (choice.type === 'new') {
      if (!localId) throw new Error('The record to keep separate is missing')
      await addRule(transaction, kind, 'local', localId, 'new')
    } else {
      if (!localId || !remoteId) throw new Error('The missing record has no link')
      await deleteLink(transaction, kind, localId)
      if (choice.type === 'ignore') {
        // The survivor stays as it is and is left out from now on.
        if (item.reason === 'missing_local') {
          await addRule(transaction, kind, 'remote', remoteId, 'ignore')
        } else {
          await addRule(transaction, kind, 'local', localId, 'ignore')
        }
      }
    }
    await transaction.delete(syncReviewItems).where(eq(syncReviewItems.id, id))
  })
}
