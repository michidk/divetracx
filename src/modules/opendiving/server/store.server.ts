import '@tanstack/react-start/server-only'

import { and, eq } from 'drizzle-orm'
import { type Database, type DatabaseTransaction, getDb } from '@/db'
import { syncLinks, syncRecordRules, syncReviewItems } from '@/db/schema'
import type { StoredLink } from '../plan'

type Executor = Database | DatabaseTransaction

export const INTEGRATION_KEY = 'opendiving'

/** Links, owner rules, and open review items of one record kind. */
export async function loadKindState(kind: string) {
  const db = getDb()
  const [links, rules, reviews] = await Promise.all([
    db
      .select()
      .from(syncLinks)
      .where(
        and(eq(syncLinks.integrationKey, INTEGRATION_KEY), eq(syncLinks.kind, kind)),
      ),
    db
      .select()
      .from(syncRecordRules)
      .where(
        and(
          eq(syncRecordRules.integrationKey, INTEGRATION_KEY),
          eq(syncRecordRules.kind, kind),
        ),
      ),
    db
      .select()
      .from(syncReviewItems)
      .where(
        and(
          eq(syncReviewItems.integrationKey, INTEGRATION_KEY),
          eq(syncReviewItems.kind, kind),
        ),
      ),
  ])
  const ruled = (side: 'local' | 'remote', rule: 'ignore' | 'new') =>
    new Set(
      rules
        .filter((row) => row.side === side && row.rule === rule)
        .map((row) => row.recordId),
    )
  const blockedLocal = ruled('local', 'ignore')
  const blockedRemote = ruled('remote', 'ignore')
  for (const review of reviews) {
    if (review.localId) blockedLocal.add(review.localId)
    if (review.remoteId) blockedRemote.add(review.remoteId)
    for (const candidate of review.candidateRemoteIds ?? []) blockedRemote.add(candidate)
  }
  return {
    links: links.map(
      (row): StoredLink => ({
        localId: row.localId,
        remoteId: row.remoteId,
        localHash: row.localHash,
        remoteHash: row.remoteHash,
      }),
    ),
    blockedLocal,
    blockedRemote,
    unpairableLocal: ruled('local', 'new'),
    unpairableRemote: ruled('remote', 'new'),
  }
}

export async function saveLink(executor: Executor, kind: string, link: StoredLink) {
  const values = { ...link, syncedAt: new Date() }
  await executor
    .insert(syncLinks)
    .values({ integrationKey: INTEGRATION_KEY, kind, ...values })
    .onConflictDoUpdate({
      target: [syncLinks.integrationKey, syncLinks.kind, syncLinks.localId],
      set: values,
    })
}

export async function deleteLink(executor: Executor, kind: string, localId: string) {
  await executor
    .delete(syncLinks)
    .where(
      and(
        eq(syncLinks.integrationKey, INTEGRATION_KEY),
        eq(syncLinks.kind, kind),
        eq(syncLinks.localId, localId),
      ),
    )
}

export async function addReviewItem(
  executor: Executor,
  item: Omit<typeof syncReviewItems.$inferInsert, 'integrationKey' | 'id' | 'createdAt'>,
) {
  await executor
    .insert(syncReviewItems)
    .values({ integrationKey: INTEGRATION_KEY, ...item })
}

export async function addRule(
  executor: Executor,
  kind: string,
  side: 'local' | 'remote',
  recordId: string,
  rule: 'ignore' | 'new',
) {
  await executor
    .insert(syncRecordRules)
    .values({ integrationKey: INTEGRATION_KEY, kind, side, recordId, rule })
    .onConflictDoUpdate({
      target: [
        syncRecordRules.integrationKey,
        syncRecordRules.kind,
        syncRecordRules.side,
        syncRecordRules.recordId,
      ],
      set: { rule },
    })
}
