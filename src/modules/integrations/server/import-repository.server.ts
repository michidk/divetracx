import '@tanstack/react-start/server-only'

import { and, eq, inArray } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import type { DatabaseTransaction } from '@/db'
import {
  agencyMemberships,
  boats,
  buddies,
  certifications,
  diveBuddies,
  diveEquipment,
  diveEvents,
  diveProfileSamples,
  divers,
  diveSignatures,
  diveSites,
  dives,
  diveTypes,
  equipment,
  equipmentSetItems,
  equipmentSets,
  externalRecordLinks,
  externalRecords,
  integrationState,
  pictures,
  shops,
  tanks,
} from '@/db/schema'
import {
  classifyExternalRecords,
  validateExternalRecordInputs,
} from '../record-classification'
import {
  type CanonicalRecordLink,
  type ExternalRecordInput,
  MATCHED_LINK_ROLE,
  type ObservedExternalRecord,
} from '../types'
import { hashExternalRecord } from './record-hash.server'

const CANONICAL_DELETE_ORDER = [
  'picture',
  'signature',
  'certification',
  'dive_event',
  'profile_sample',
  'tank',
  'dive_buddy',
  'dive_equipment',
  'dive',
  'boat',
  'equipment_set',
  'equipment',
  'buddy',
  'shop',
  'dive_type',
  'dive_site',
  'diver',
] as const

type CanonicalEntityType = (typeof CANONICAL_DELETE_ORDER)[number]

function isCanonicalEntityType(value: string): value is CanonicalEntityType {
  return CANONICAL_DELETE_ORDER.some((candidate) => candidate === value)
}

async function deleteCanonicalRows(
  transaction: DatabaseTransaction,
  entityType: CanonicalEntityType,
  ids: string[],
) {
  if (ids.length === 0) return
  switch (entityType) {
    case 'picture':
      await transaction.delete(pictures).where(inArray(pictures.id, ids))
      return
    case 'signature':
      await transaction.delete(diveSignatures).where(inArray(diveSignatures.id, ids))
      return
    case 'certification':
      await transaction.delete(certifications).where(inArray(certifications.id, ids))
      return
    case 'dive_event':
      await transaction.delete(diveEvents).where(inArray(diveEvents.id, ids))
      return
    case 'profile_sample':
      await transaction
        .delete(diveProfileSamples)
        .where(inArray(diveProfileSamples.id, ids))
      return
    case 'tank':
      await transaction.delete(tanks).where(inArray(tanks.id, ids))
      return
    case 'dive_buddy':
      await transaction.delete(diveBuddies).where(inArray(diveBuddies.id, ids))
      return
    case 'dive_equipment':
      await transaction.delete(diveEquipment).where(inArray(diveEquipment.id, ids))
      return
    case 'dive':
      await transaction.delete(dives).where(inArray(dives.id, ids))
      return
    case 'boat':
      await transaction.delete(boats).where(inArray(boats.id, ids))
      return
    case 'equipment_set':
      await transaction.delete(equipmentSets).where(inArray(equipmentSets.id, ids))
      return
    case 'equipment':
      await transaction.delete(equipment).where(inArray(equipment.id, ids))
      return
    case 'buddy':
      await transaction.delete(buddies).where(inArray(buddies.id, ids))
      return
    case 'shop':
      await transaction.delete(shops).where(inArray(shops.id, ids))
      return
    case 'dive_type':
      await transaction.delete(diveTypes).where(inArray(diveTypes.id, ids))
      return
    case 'dive_site':
      await transaction.delete(diveSites).where(inArray(diveSites.id, ids))
      return
    case 'diver':
      await transaction.delete(divers).where(inArray(divers.id, ids))
      return
  }
}

/**
 * Reference rows that records outside a replacement may still point at. Their
 * foreign keys are `set null` or `cascade`, so deleting one that is in use
 * would silently strip it from a dive the replacement was meant to leave alone.
 */
async function canonicalIdsInUse(
  transaction: DatabaseTransaction,
  entityType: CanonicalEntityType,
  ids: string[],
): Promise<Set<string>> {
  const used = new Set<string>()
  if (ids.length === 0) return used
  const collect = async (column: AnyPgColumn) => {
    const rows = await transaction
      .selectDistinct({ id: column })
      .from(column.table)
      .where(inArray(column, ids))
    for (const row of rows) if (typeof row.id === 'string') used.add(row.id)
  }
  const referencing: Partial<Record<CanonicalEntityType, AnyPgColumn[]>> = {
    boat: [dives.boatId],
    equipment: [
      diveEquipment.equipmentId,
      equipmentSetItems.equipmentId,
      pictures.equipmentId,
    ],
    buddy: [
      diveBuddies.buddyId,
      certifications.instructorBuddyId,
      pictures.buddyId,
      diveSignatures.buddyId,
    ],
    shop: [dives.shopId],
    dive_type: [dives.diveTypeId],
    dive_site: [dives.siteId, pictures.siteId],
    diver: [
      dives.diverId,
      equipment.diverId,
      certifications.diverId,
      agencyMemberships.diverId,
      pictures.diverId,
    ],
  }
  for (const column of referencing[entityType] ?? []) await collect(column)
  return used
}

/**
 * Removes what one integration produced so a full import can rebuild it.
 * Records another integration also produced, records that were only matched,
 * and reference rows still used by a surviving record all stay, as do every
 * other integration's source records and progress.
 */
export async function replaceImportedCanonicalDataset(
  transaction: DatabaseTransaction,
  integrationKey: string,
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  const allLinks = await transaction
    .select({
      integrationKey: externalRecords.integrationKey,
      canonicalEntityType: externalRecordLinks.canonicalEntityType,
      canonicalEntityId: externalRecordLinks.canonicalEntityId,
      role: externalRecordLinks.role,
    })
    .from(externalRecordLinks)
    .innerJoin(
      externalRecords,
      eq(externalRecordLinks.externalRecordId, externalRecords.id),
    )
  // Matched records existed before any import and were only enriched;
  // replacing the imported dataset must leave them in place.
  const produced = allLinks.filter((link) => link.role !== MATCHED_LINK_ROLE)
  const canonicalKey = (link: {
    canonicalEntityType: string
    canonicalEntityId: string
  }) => `${link.canonicalEntityType}:${link.canonicalEntityId}`
  const producedElsewhere = new Set(
    produced.filter((link) => link.integrationKey !== integrationKey).map(canonicalKey),
  )
  const links = produced.filter(
    (link) =>
      link.integrationKey === integrationKey &&
      !producedElsewhere.has(canonicalKey(link)),
  )

  const unknownTypes = [
    ...new Set(
      links
        .map((link) => link.canonicalEntityType)
        .filter((entityType) => !isCanonicalEntityType(entityType)),
    ),
  ]
  if (unknownTypes.length > 0) {
    throw new Error(
      `Full import cannot safely replace unknown canonical provenance types: ${unknownTypes.join(', ')}`,
    )
  }

  const idsByType = new Map<CanonicalEntityType, Set<string>>()
  for (const link of links) {
    if (!isCanonicalEntityType(link.canonicalEntityType)) continue
    const ids = idsByType.get(link.canonicalEntityType) ?? new Set<string>()
    ids.add(link.canonicalEntityId)
    idsByType.set(link.canonicalEntityType, ids)
  }

  // Dependents go first, so by the time a reference row is checked only
  // records that survive the replacement can still be using it.
  for (const entityType of CANONICAL_DELETE_ORDER) {
    signal.throwIfAborted()
    const ids = [...(idsByType.get(entityType) ?? [])]
    const inUse = await canonicalIdsInUse(transaction, entityType, ids)
    await deleteCanonicalRows(
      transaction,
      entityType,
      ids.filter((id) => !inUse.has(id)),
    )
  }

  await transaction
    .delete(externalRecords)
    .where(eq(externalRecords.integrationKey, integrationKey))
  await transaction
    .update(integrationState)
    .set({ state: {}, lastSuccessfulRunId: null, updatedAt: new Date() })
    .where(eq(integrationState.integrationKey, integrationKey))
}

export async function observeExternalRecords(
  transaction: DatabaseTransaction,
  integrationKey: string,
  runId: string,
  inputs: ExternalRecordInput[],
  signal: AbortSignal,
): Promise<ObservedExternalRecord[]> {
  signal.throwIfAborted()
  validateExternalRecordInputs(inputs)
  const hashedInputs = inputs.map((input) => ({
    ...input,
    contentHash: input.contentHash ?? hashExternalRecord(input),
  }))
  const existing = await transaction
    .select({
      id: externalRecords.id,
      entityType: externalRecords.entityType,
      identityKey: externalRecords.identityKey,
      contentHash: externalRecords.contentHash,
    })
    .from(externalRecords)
    .where(eq(externalRecords.integrationKey, integrationKey))
  const classified = classifyExternalRecords(existing, hashedInputs)
  const observedAt = new Date()
  const observed: ObservedExternalRecord[] = []

  for (const record of classified) {
    signal.throwIfAborted()
    if (record.change === 'created') {
      const [inserted] = await transaction
        .insert(externalRecords)
        .values({
          integrationKey,
          entityType: record.input.entityType,
          identityKey: record.input.identityKey,
          externalId: record.input.externalId ?? null,
          rawPayload: record.input.rawPayload,
          fileMetadata: record.input.fileMetadata ?? null,
          contentHash: record.input.contentHash,
          externalCreatedAt: record.input.externalCreatedAt ?? null,
          externalUpdatedAt: record.input.externalUpdatedAt ?? null,
          firstSeenAt: observedAt,
          lastSeenAt: observedAt,
          firstSeenRunId: runId,
          lastSeenRunId: runId,
          mapperVersion: record.input.mapperVersion ?? 1,
        })
        .returning({ id: externalRecords.id })
      if (!inserted) throw new Error('Could not create an external record')
      observed.push({
        id: inserted.id,
        input: record.input,
        change: record.change,
        canonicalLinks: [],
      })
      continue
    }

    if (!record.existingId) throw new Error('External record classification lost its ID')
    const values =
      record.change === 'unchanged'
        ? { lastSeenAt: observedAt, lastSeenRunId: runId }
        : {
            externalId: record.input.externalId ?? null,
            rawPayload: record.input.rawPayload,
            fileMetadata: record.input.fileMetadata ?? null,
            contentHash: record.input.contentHash,
            externalCreatedAt: record.input.externalCreatedAt ?? null,
            externalUpdatedAt: record.input.externalUpdatedAt ?? null,
            lastSeenAt: observedAt,
            lastSeenRunId: runId,
            mapperVersion: record.input.mapperVersion ?? 1,
            processingError: null,
          }
    await transaction
      .update(externalRecords)
      .set(values)
      .where(eq(externalRecords.id, record.existingId))
    observed.push({
      id: record.existingId,
      input: record.input,
      change: record.change,
      canonicalLinks: [],
    })
  }

  const recordIds = observed.map((record) => record.id)
  signal.throwIfAborted()
  const links: Array<CanonicalRecordLink & { externalRecordId: string }> =
    recordIds.length === 0
      ? []
      : await transaction
          .select({
            externalRecordId: externalRecordLinks.externalRecordId,
            canonicalEntityType: externalRecordLinks.canonicalEntityType,
            canonicalEntityId: externalRecordLinks.canonicalEntityId,
            role: externalRecordLinks.role,
          })
          .from(externalRecordLinks)
          .where(inArray(externalRecordLinks.externalRecordId, recordIds))
  const observedById = new Map(observed.map((record) => [record.id, record]))
  for (const link of links) {
    observedById.get(link.externalRecordId)?.canonicalLinks.push(link)
  }
  return observed
}

/**
 * Canonical rows this integration already linked for one record type, whether
 * or not the current run observed those records. Connectors use it to keep
 * references to a switched-off entity intact instead of severing them.
 */
export async function loadLinkedCanonicalRecords(
  transaction: DatabaseTransaction,
  integrationKey: string,
  entityType: string,
  canonicalEntityType: string,
): Promise<Array<CanonicalRecordLink & { identityKey: string }>> {
  return transaction
    .select({
      identityKey: externalRecords.identityKey,
      canonicalEntityType: externalRecordLinks.canonicalEntityType,
      canonicalEntityId: externalRecordLinks.canonicalEntityId,
      role: externalRecordLinks.role,
    })
    .from(externalRecordLinks)
    .innerJoin(
      externalRecords,
      eq(externalRecordLinks.externalRecordId, externalRecords.id),
    )
    .where(
      and(
        eq(externalRecords.integrationKey, integrationKey),
        eq(externalRecords.entityType, entityType),
        eq(externalRecordLinks.canonicalEntityType, canonicalEntityType),
      ),
    )
}

export async function markExternalRecordsProcessed(
  transaction: DatabaseTransaction,
  records: ObservedExternalRecord[],
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  const processedIds = records
    .filter((record) => record.change !== 'unchanged')
    .map((record) => record.id)
  if (processedIds.length === 0) return
  await transaction
    .update(externalRecords)
    .set({ processedAt: new Date(), processingError: null })
    .where(inArray(externalRecords.id, processedIds))
}
