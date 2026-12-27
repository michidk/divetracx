import '@tanstack/react-start/server-only'

import { and, eq, getTableColumns, inArray } from 'drizzle-orm'
import type { AnyPgColumn, AnyPgTable } from 'drizzle-orm/pg-core'
import { type Database, type DatabaseTransaction, getDb } from '@/db'
import {
  buddies,
  certifications,
  divers,
  diveSites,
  dives,
  equipment,
  externalRecordLinks,
  integrations,
  ownerEdits,
  syncDecisions,
} from '@/db/schema'

// shortcut: only the scalar values of these records are protected; a dive's
// tanks, buddies, gear, and profile are not. Extend when imports must keep
// owner changes to those lists too.
const EDITABLE = {
  dive: dives,
  dive_site: diveSites,
  buddy: buddies,
  equipment,
  certification: certifications,
  diver: divers,
} as const

export type EditableEntity = keyof typeof EDITABLE
type Executor = Database | DatabaseTransaction
type Row = Record<string, unknown>

function isEditable(entityType: string): entityType is EditableEntity {
  return entityType in EDITABLE
}

function tableOf(entityType: EditableEntity) {
  const table: AnyPgTable = EDITABLE[entityType]
  const columns = getTableColumns(table) as Record<string, AnyPgColumn>
  const id = columns.id
  if (!id) throw new Error(`${entityType} has no id column`)
  return { table, columns, id }
}

function comparable(value: unknown, column: AnyPgColumn) {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value.toISOString()
  // Numerics arrive as '18', 18, or '18.00' depending on who wrote them.
  if (column.columnType === 'PgNumeric') return Number(value)
  return value
}

function same(left: unknown, right: unknown, column: AnyPgColumn) {
  return (
    JSON.stringify(comparable(left, column)) === JSON.stringify(comparable(right, column))
  )
}

function toJson(value: unknown): unknown {
  return value === undefined ? null : JSON.parse(JSON.stringify(value))
}

function fromJson(value: unknown, column: AnyPgColumn) {
  return column.dataType === 'date' && typeof value === 'string' ? new Date(value) : value
}

async function loadRows(executor: Executor, entityType: EditableEntity, ids: string[]) {
  const { table, id } = tableOf(entityType)
  const rows: Row[] =
    ids.length === 0 ? [] : await executor.select().from(table).where(inArray(id, ids))
  return new Map(rows.map((row) => [String(row.id), row]))
}

function forget(
  executor: Executor,
  entityType: string,
  entityId: string,
  field?: string,
) {
  const edit = and(
    eq(ownerEdits.entityType, entityType),
    eq(ownerEdits.entityId, entityId),
    field ? eq(ownerEdits.field, field) : undefined,
  )
  const decision = and(
    eq(syncDecisions.entityType, entityType),
    eq(syncDecisions.entityId, entityId),
    field ? eq(syncDecisions.field, field) : undefined,
  )
  return Promise.all([
    executor.delete(ownerEdits).where(edit),
    executor.delete(syncDecisions).where(decision),
  ])
}

/**
 * Call before saving the owner's changes to a record. Remembers which values
 * the owner changed on a record that an integration is linked to, so later
 * imports keep them.
 */
export async function recordOwnerEdits(
  executor: Executor,
  entityType: EditableEntity,
  entityId: string,
  values: Row,
) {
  const [linked] = await executor
    .select({ id: externalRecordLinks.externalRecordId })
    .from(externalRecordLinks)
    .where(
      and(
        eq(externalRecordLinks.canonicalEntityType, entityType),
        eq(externalRecordLinks.canonicalEntityId, entityId),
      ),
    )
    .limit(1)
  if (!linked) return
  const { columns } = tableOf(entityType)
  const row = (await loadRows(executor, entityType, [entityId])).get(entityId)
  if (!row) return
  const known = await executor
    .select()
    .from(ownerEdits)
    .where(and(eq(ownerEdits.entityType, entityType), eq(ownerEdits.entityId, entityId)))

  for (const [field, next] of Object.entries(values)) {
    const column = columns[field]
    if (!column || next === undefined) continue
    if (field === 'id' || field === 'createdAt' || field === 'updatedAt') continue
    if (same(row[field], next, column)) continue
    const edit = known.find((candidate) => candidate.field === field)
    if (!edit) {
      await executor
        .insert(ownerEdits)
        .values({ entityType, entityId, field, sourceValue: toJson(row[field]) })
    } else if (same(edit.sourceValue, next, column)) {
      // Back to what the source says: nothing left to protect.
      await forget(executor, entityType, entityId, field)
    } else {
      await executor
        .update(ownerEdits)
        .set({ editedAt: new Date() })
        .where(
          and(
            eq(ownerEdits.entityType, entityType),
            eq(ownerEdits.entityId, entityId),
            eq(ownerEdits.field, field),
          ),
        )
    }
  }
}

async function loadEditedRows(
  transaction: DatabaseTransaction,
  edits: Array<typeof ownerEdits.$inferSelect>,
) {
  const rows = new Map<string, Row>()
  const idsByType = new Map<EditableEntity, Set<string>>()
  for (const edit of edits) {
    if (!isEditable(edit.entityType)) continue
    const ids = idsByType.get(edit.entityType) ?? new Set<string>()
    ids.add(edit.entityId)
    idsByType.set(edit.entityType, ids)
  }
  for (const [entityType, ids] of idsByType) {
    for (const [id, row] of await loadRows(transaction, entityType, [...ids])) {
      rows.set(`${entityType}:${id}`, row)
    }
  }
  return rows
}

/** The owner's edited values as they are before an import writes anything. */
export async function snapshotOwnerEdits(transaction: DatabaseTransaction) {
  const edits = await transaction.select().from(ownerEdits)
  return { edits, rows: await loadEditedRows(transaction, edits) }
}

/**
 * Puts back every owner-edited value the import overwrote. When the source
 * itself changed that value, the difference is listed for the owner to decide.
 */
export async function settleOwnerEdits(
  transaction: DatabaseTransaction,
  snapshot: Awaited<ReturnType<typeof snapshotOwnerEdits>>,
  integrationKey: string,
) {
  const current = await loadEditedRows(transaction, snapshot.edits)
  let kept = 0
  let listed = 0
  for (const edit of snapshot.edits) {
    if (!isEditable(edit.entityType)) continue
    const key = `${edit.entityType}:${edit.entityId}`
    const before = snapshot.rows.get(key)
    const after = current.get(key)
    if (!before || !after) {
      // The record is gone, so there is nothing left to protect.
      await forget(transaction, edit.entityType, edit.entityId)
      continue
    }
    const { table, columns, id } = tableOf(edit.entityType)
    const column = columns[edit.field]
    if (!column || same(before[edit.field], after[edit.field], column)) continue

    await transaction
      .update(table)
      .set({ [edit.field]: before[edit.field] })
      .where(eq(id, edit.entityId))
    kept += 1
    if (same(edit.sourceValue, after[edit.field], column)) continue

    const sourceValue = toJson(after[edit.field])
    await transaction
      .update(ownerEdits)
      .set({ sourceValue })
      .where(
        and(
          eq(ownerEdits.entityType, edit.entityType),
          eq(ownerEdits.entityId, edit.entityId),
          eq(ownerEdits.field, edit.field),
        ),
      )
    await transaction
      .insert(syncDecisions)
      .values({
        integrationKey,
        entityType: edit.entityType,
        entityId: edit.entityId,
        field: edit.field,
        sourceValue,
      })
      .onConflictDoUpdate({
        target: [syncDecisions.entityType, syncDecisions.entityId, syncDecisions.field],
        set: { integrationKey, sourceValue, createdAt: new Date() },
      })
    listed += 1
  }
  return { kept, listed }
}

function describeRecord(entityType: EditableEntity, row: Row | undefined) {
  if (!row) return 'Deleted record'
  if (entityType === 'dive') return `Dive on ${String(row.diveDate)}`
  const person = [row.firstName, row.lastName].filter(Boolean).join(' ')
  return String(row.name ?? (person || entityType))
}

function display(value: unknown) {
  if (value === null || value === undefined || value === '') return 'empty'
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export async function loadSyncDecisions() {
  const db = getDb()
  const decisions = await db
    .select({
      id: syncDecisions.id,
      entityType: syncDecisions.entityType,
      entityId: syncDecisions.entityId,
      field: syncDecisions.field,
      sourceValue: syncDecisions.sourceValue,
      integrationKey: syncDecisions.integrationKey,
      integrationName: integrations.displayName,
    })
    .from(syncDecisions)
    .leftJoin(integrations, eq(syncDecisions.integrationKey, integrations.key))
    .orderBy(syncDecisions.createdAt)
  const result = []
  for (const decision of decisions) {
    if (!isEditable(decision.entityType)) continue
    const row = (await loadRows(db, decision.entityType, [decision.entityId])).get(
      decision.entityId,
    )
    result.push({
      id: decision.id,
      integrationName: decision.integrationName ?? decision.integrationKey,
      entityType: decision.entityType,
      entityId: decision.entityId,
      record: describeRecord(decision.entityType, row),
      field: decision.field,
      ownerValue: display(toJson(row?.[decision.field])),
      sourceValue: display(decision.sourceValue),
    })
  }
  return result
}

export async function resolveSyncDecision(decisionId: string, keep: 'mine' | 'source') {
  await getDb().transaction(async (transaction) => {
    const [decision] = await transaction
      .select()
      .from(syncDecisions)
      .where(eq(syncDecisions.id, decisionId))
      .limit(1)
    if (!decision) throw new Error('This decision was already made')
    if (keep === 'mine' || !isEditable(decision.entityType)) {
      // The edit stays, and it already remembers this source value.
      await transaction.delete(syncDecisions).where(eq(syncDecisions.id, decisionId))
      return
    }
    const { table, columns, id } = tableOf(decision.entityType)
    const column = columns[decision.field]
    if (column) {
      await transaction
        .update(table)
        .set({ [decision.field]: fromJson(decision.sourceValue, column) })
        .where(eq(id, decision.entityId))
    }
    await forget(transaction, decision.entityType, decision.entityId, decision.field)
  })
}
