import '@tanstack/react-start/server-only'

import { asc, eq, inArray } from 'drizzle-orm'
import { type DatabaseTransaction, getDb } from '@/db'
import {
  agencies,
  buddies,
  certifications,
  diveBuddies,
  diveEquipment,
  divers,
  diveSites,
  dives,
  equipment,
  equipmentSetItems,
  equipmentSets,
  tanks,
} from '@/db/schema'
import type { DiveBuddyRole } from '@/modules/dives/buddy-role'
import { recordOwnerEdits } from '@/modules/integrations/server/owner-edits.server'
import {
  type CertificationView,
  type DiveView,
  type DiveViewOptions,
  entryTypeFromCode,
  entryTypeToCode,
  type GearSetView,
  type GearView,
  gearTypeFromCategory,
  gearTypeLabel,
  normalizedName,
  OPENDIVING_AGENCIES,
  type PersonView,
  personName,
  personRoleFromLocal,
  round,
  type SiteView,
  sortPeople,
  splitPersonName,
  type TankView,
  tankRole,
  text,
  waterTypeFromCode,
  waterTypeToCode,
} from '../views'
import type { RefIndex } from './engine.server'

type Executor = ReturnType<typeof getDb> | DatabaseTransaction
type Changes = Record<string, unknown>

const numeric = (value: number | null) => (value === null ? null : String(value))

/** The fields of `next` that differ from `current`, as column values. */
function differing<TView extends object>(
  next: TView,
  current: TView,
  columns: Partial<Record<keyof TView, (value: never) => Changes>>,
) {
  const changes: Changes = {}
  for (const [field, write] of Object.entries(columns) as Array<
    [keyof TView, (value: unknown) => Changes]
  >) {
    if (JSON.stringify(next[field]) === JSON.stringify(current[field])) continue
    Object.assign(changes, write(next[field]))
  }
  return changes
}

async function primaryDiver(executor: Executor) {
  const [diver] = await executor
    .select({ id: divers.id })
    .from(divers)
    .orderBy(asc(divers.createdAt))
    .limit(1)
  return diver?.id ?? null
}

// --- dive sites ----------------------------------------------------------

function siteView(row: typeof diveSites.$inferSelect): SiteView {
  return {
    name: row.name.trim(),
    latitude: round(row.latitude, 6),
    longitude: round(row.longitude, 6),
    maximumDepth: round(row.maximumDepthMeters, 2),
    altitude: row.altitudeMeters,
    waterType: waterTypeFromCode(row.waterType),
    notes: text(row.notes),
  }
}

function siteColumns(view: SiteView) {
  return {
    name: () => ({ name: view.name }),
    latitude: () => ({ latitude: numeric(view.latitude) }),
    longitude: () => ({ longitude: numeric(view.longitude) }),
    maximumDepth: () => ({ maximumDepthMeters: numeric(view.maximumDepth) }),
    altitude: () => ({ altitudeMeters: view.altitude }),
    waterType: () =>
      view.waterType === null ? {} : { waterType: waterTypeToCode(view.waterType) },
    notes: () => ({ notes: view.notes }),
  }
}

export const localSites = {
  async load(executor: Executor = getDb(), ids?: string[]) {
    const rows = await executor
      .select()
      .from(diveSites)
      .where(ids ? inArray(diveSites.id, ids) : undefined)
    return rows.map((row) => ({ id: row.id, view: siteView(row) }))
  },
  async create(transaction: DatabaseTransaction, view: SiteView) {
    const values = Object.assign(
      {},
      ...Object.values(siteColumns(view)).map((write) => write()),
    )
    const [row] = await transaction
      .insert(diveSites)
      .values({ ...values, name: view.name })
      .returning({ id: diveSites.id })
    if (!row) throw new Error('The dive site could not be created')
    return row.id
  },
  async update(transaction: DatabaseTransaction, id: string, view: SiteView) {
    const [current] = await localSites.load(transaction, [id])
    if (!current) throw new Error('The dive site was removed during the run')
    const changes = differing(view, current.view, siteColumns(view))
    if (Object.keys(changes).length === 0) return
    await recordOwnerEdits(transaction, 'dive_site', id, changes)
    await transaction
      .update(diveSites)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(diveSites.id, id))
  },
}

// --- buddies ↔ people ----------------------------------------------------

function personView(row: typeof buddies.$inferSelect): PersonView {
  return {
    name: personName(row.firstName, row.lastName),
    email: text(row.email),
    phone: text(row.phone),
    notes: text(row.notes),
  }
}

function personColumns(view: PersonView) {
  return {
    name: () => splitPersonName(view.name),
    email: () => ({ email: view.email }),
    phone: () => ({ phone: view.phone }),
    notes: () => ({ notes: view.notes }),
  }
}

export const localPeople = {
  async load(executor: Executor = getDb(), ids?: string[]) {
    const rows = await executor
      .select()
      .from(buddies)
      .where(ids ? inArray(buddies.id, ids) : undefined)
    // OpenDiving requires a name; nameless buddies stay local.
    return rows
      .map((row) => ({ id: row.id, view: personView(row) }))
      .filter((record) => record.view.name !== '')
  },
  async create(transaction: DatabaseTransaction, view: PersonView) {
    const values = Object.assign(
      {},
      ...Object.values(personColumns(view)).map((write) => write()),
    )
    const [row] = await transaction
      .insert(buddies)
      .values(values)
      .returning({ id: buddies.id })
    if (!row) throw new Error('The buddy could not be created')
    return row.id
  },
  async update(transaction: DatabaseTransaction, id: string, view: PersonView) {
    const [current] = await localPeople.load(transaction, [id])
    if (!current) throw new Error('The buddy was removed during the run')
    const changes = differing(view, current.view, personColumns(view))
    if (Object.keys(changes).length === 0) return
    await recordOwnerEdits(transaction, 'buddy', id, changes)
    await transaction
      .update(buddies)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(buddies.id, id))
  },
}

// --- equipment ↔ gear items ----------------------------------------------

function gearView(row: typeof equipment.$inferSelect): GearView {
  return {
    name: row.name.trim(),
    brand: text(row.manufacturer),
    type: gearTypeFromCategory(row.category),
    notes: text(row.notes),
    archived: row.inactive,
  }
}

function gearColumns(view: GearView, currentCategory: string | null) {
  return {
    name: () => ({ name: view.name }),
    brand: () => ({ manufacturer: view.brand }),
    type: () =>
      view.type === null || gearTypeFromCategory(currentCategory) === view.type
        ? {}
        : { category: gearTypeLabel(view.type) },
    notes: () => ({ notes: view.notes }),
    archived: () => ({ inactive: view.archived }),
  }
}

export const localGear = {
  async rows(executor: Executor, ids?: string[]) {
    return executor
      .select()
      .from(equipment)
      .where(ids ? inArray(equipment.id, ids) : undefined)
  },
  async load(executor: Executor = getDb(), ids?: string[]) {
    return (await localGear.rows(executor, ids)).map((row) => ({
      id: row.id,
      view: gearView(row),
    }))
  },
  async create(transaction: DatabaseTransaction, view: GearView) {
    const values = Object.assign(
      {},
      ...Object.values(gearColumns(view, null)).map((write) => write()),
    )
    const [row] = await transaction
      .insert(equipment)
      .values({ ...values, name: view.name, diverId: await primaryDiver(transaction) })
      .returning({ id: equipment.id })
    if (!row) throw new Error('The equipment could not be created')
    return row.id
  },
  async update(transaction: DatabaseTransaction, id: string, view: GearView) {
    const [row] = await localGear.rows(transaction, [id])
    if (!row) throw new Error('The equipment was removed during the run')
    const changes = differing(view, gearView(row), gearColumns(view, row.category))
    if (Object.keys(changes).length === 0) return
    await recordOwnerEdits(transaction, 'equipment', id, changes)
    await transaction
      .update(equipment)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(equipment.id, id))
  },
}

// --- equipment sets ↔ gear sets ------------------------------------------

export const localGearSets = {
  async load(refs: RefIndex, executor: Executor = getDb(), ids?: string[]) {
    const sets = await executor
      .select()
      .from(equipmentSets)
      .where(ids ? inArray(equipmentSets.id, ids) : undefined)
    const items =
      sets.length === 0
        ? []
        : await executor
            .select()
            .from(equipmentSetItems)
            .where(
              inArray(
                equipmentSetItems.equipmentSetId,
                sets.map((set) => set.id),
              ),
            )
            .orderBy(asc(equipmentSetItems.sortOrder))
    return sets.map((set) => ({
      id: set.id,
      view: {
        name: set.name.trim(),
        members: items
          .filter((item) => item.equipmentSetId === set.id)
          .map((item) => refs.toRemote('equipment', item.equipmentId) ?? ''),
      } satisfies GearSetView,
    }))
  },
  /** Members whose equipment is not linked locally keep their place. */
  async writeMembers(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    setId: string,
    members: string[],
  ) {
    const wanted = members
      .map((ref) => refs.toLocal('equipment', ref))
      .filter((id): id is string => id !== null)
    const current = await transaction
      .select()
      .from(equipmentSetItems)
      .where(eq(equipmentSetItems.equipmentSetId, setId))
    const localOnly = current
      .filter((item) =>
        refs.toRemote('equipment', item.equipmentId)?.startsWith('unlinked:'),
      )
      .map((item) => item.equipmentId)
    const ids = [...new Set([...wanted, ...localOnly])]
    await transaction
      .delete(equipmentSetItems)
      .where(eq(equipmentSetItems.equipmentSetId, setId))
    if (ids.length > 0) {
      await transaction.insert(equipmentSetItems).values(
        ids.map((equipmentId, sortOrder) => ({
          equipmentSetId: setId,
          equipmentId,
          sortOrder,
        })),
      )
    }
  },
  async create(transaction: DatabaseTransaction, refs: RefIndex, view: GearSetView) {
    const [row] = await transaction
      .insert(equipmentSets)
      .values({ name: view.name })
      .returning({ id: equipmentSets.id })
    if (!row) throw new Error('The equipment set could not be created')
    await localGearSets.writeMembers(transaction, refs, row.id, view.members)
    return row.id
  },
  async update(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    id: string,
    view: GearSetView,
  ) {
    const [current] = await localGearSets.load(refs, transaction, [id])
    if (!current) throw new Error('The equipment set was removed during the run')
    if (current.view.name !== view.name) {
      await transaction
        .update(equipmentSets)
        .set({ name: view.name, updatedAt: new Date() })
        .where(eq(equipmentSets.id, id))
    }
    if (JSON.stringify(current.view.members) !== JSON.stringify(view.members)) {
      await localGearSets.writeMembers(transaction, refs, id, view.members)
    }
  },
}

// --- certifications ------------------------------------------------------

type CertificationRow = typeof certifications.$inferSelect & {
  agencyCode: string | null
  agencyName: string | null
}

function agencyOf(row: CertificationRow) {
  const candidates = [row.agencyCode, row.agencyName, row.organization]
    .map((value) => (value ? normalizedName(value).replaceAll(' ', '_') : null))
    .filter((value): value is string => value !== null)
  const code = candidates.find((value) => OPENDIVING_AGENCIES.has(value))
  return code
    ? { agency: code, agencyOther: null }
    : { agency: 'other', agencyOther: text(row.agencyName) ?? text(row.organization) }
}

function certificationView(row: CertificationRow, refs: RefIndex): CertificationView {
  return {
    ...agencyOf(row),
    name: row.name.trim(),
    number: text(row.certificationNumber),
    certifiedOn: row.certifiedAt,
    instructor: refs.toRemote('buddy', row.instructorBuddyId),
  }
}

/** Card scans change only through a new storage path. */
export function certificationToken(row: {
  scan1StoragePath: string | null
  scan2StoragePath: string | null
}) {
  return `${row.scan1StoragePath ?? ''}|${row.scan2StoragePath ?? ''}`
}

export const localCertifications = {
  async rows(executor: Executor, ids?: string[]): Promise<CertificationRow[]> {
    const rows = await executor
      .select({
        certification: certifications,
        agencyCode: agencies.code,
        agencyName: agencies.name,
      })
      .from(certifications)
      .leftJoin(agencies, eq(certifications.agencyId, agencies.id))
      .where(ids ? inArray(certifications.id, ids) : undefined)
    return rows.map((row) => ({
      ...row.certification,
      agencyCode: row.agencyCode,
      agencyName: row.agencyName,
    }))
  },
  async load(refs: RefIndex, executor: Executor = getDb(), ids?: string[]) {
    return (await localCertifications.rows(executor, ids)).map((row) => ({
      id: row.id,
      view: certificationView(row, refs),
      token: certificationToken(row),
      row,
    }))
  },
  async agencyColumns(executor: Executor, view: CertificationView) {
    if (view.agency === 'other') {
      return { agencyId: null, organization: view.agencyOther }
    }
    const [agency] = await executor
      .select({ id: agencies.id, name: agencies.name })
      .from(agencies)
      .where(eq(agencies.code, view.agency))
      .limit(1)
    return agency
      ? { agencyId: agency.id, organization: agency.name }
      : { agencyId: null, organization: view.agency.toUpperCase() }
  },
  async columns(
    executor: Executor,
    refs: RefIndex,
    view: CertificationView,
    current: CertificationView | null,
  ) {
    const agencyChanged =
      !current ||
      current.agency !== view.agency ||
      current.agencyOther !== view.agencyOther
    return {
      ...(agencyChanged ? await localCertifications.agencyColumns(executor, view) : {}),
      ...differing(view, current ?? ({} as CertificationView), {
        name: () => ({ name: view.name }),
        number: () => ({ certificationNumber: view.number }),
        certifiedOn: () => ({ certifiedAt: view.certifiedOn }),
        instructor: () =>
          view.instructor === null
            ? { instructorBuddyId: null }
            : (() => {
                const local = refs.toLocal('buddy', view.instructor)
                return local ? { instructorBuddyId: local } : {}
              })(),
      }),
    }
  },
  async create(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    view: CertificationView,
  ) {
    const values = await localCertifications.columns(transaction, refs, view, null)
    const [row] = await transaction
      .insert(certifications)
      .values({ ...values, name: view.name, diverId: await primaryDiver(transaction) })
      .returning({ id: certifications.id })
    if (!row) throw new Error('The certification could not be created')
    return row.id
  },
  async update(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    id: string,
    view: CertificationView,
  ) {
    const [current] = await localCertifications.load(refs, transaction, [id])
    if (!current) throw new Error('The certification was removed during the run')
    const changes = await localCertifications.columns(
      transaction,
      refs,
      view,
      current.view,
    )
    if (Object.keys(changes).length === 0) return
    await recordOwnerEdits(transaction, 'certification', id, changes)
    await transaction
      .update(certifications)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(certifications.id, id))
  },
}

// --- dives ---------------------------------------------------------------

function tankView(row: typeof tanks.$inferSelect): TankView {
  const start = round(row.startPressureBar, 0)
  return {
    volume: round(row.volumeLiters, 1) || null,
    startPressure: start !== null && start > 0 && start <= 350 ? start : null,
    endPressure: round(row.endPressureBar, 0),
    oxygen: round(row.oxygenPercent, 1),
    helium: round(row.heliumPercent, 1),
    role: tankRole(row.gasRole),
  }
}

export const localDives = {
  async load(
    refs: RefIndex,
    options: DiveViewOptions,
    executor: Executor = getDb(),
    ids?: string[],
  ) {
    const rows = await executor
      .select()
      .from(dives)
      .where(ids ? inArray(dives.id, ids) : undefined)
    const diveIds = rows.map((row) => row.id)
    const [tankRows, buddyRows, gearRows] =
      diveIds.length === 0
        ? [[], [], []]
        : await Promise.all([
            executor
              .select()
              .from(tanks)
              .where(inArray(tanks.diveId, diveIds))
              .orderBy(asc(tanks.sortOrder), asc(tanks.createdAt)),
            options.people
              ? executor
                  .select()
                  .from(diveBuddies)
                  .where(inArray(diveBuddies.diveId, diveIds))
              : [],
            options.gear
              ? executor
                  .select()
                  .from(diveEquipment)
                  .where(inArray(diveEquipment.diveId, diveIds))
              : [],
          ])
    return rows.map((row) => {
      const view: DiveView = {
        start: `${row.diveDate}T${(row.entryTime ?? '00:00:00').slice(0, 8)}`,
        offsetMinutes: row.utcOffsetMinutes ?? 0,
        durationSeconds: row.durationSeconds,
        number: row.number,
        maximumDepth: round(row.maximumDepthMeters, 2),
        averageDepth: round(row.averageDepthMeters, 2),
        waterTemperature: round(row.waterTemperatureCelsius, 1),
        airTemperature: round(row.airTemperatureCelsius, 1),
        weight: round(row.weightKg, 1),
        rating:
          row.rating !== null && row.rating >= 1 && row.rating <= 5 ? row.rating : null,
        waterType: waterTypeFromCode(row.waterType),
        entryType: entryTypeFromCode(row.entryType),
        notes: text(row.notes),
        tanks: tankRows.filter((tank) => tank.diveId === row.id).map(tankView),
      }
      if (options.sites) view.site = refs.toRemote('dive_site', row.siteId)
      if (options.people) {
        view.people = sortPeople(
          buddyRows
            .filter((entry) => entry.diveId === row.id)
            .map((entry) => ({
              ref: refs.toRemote('buddy', entry.buddyId) ?? '',
              role: personRoleFromLocal(entry.role),
            })),
        )
      }
      if (options.gear) {
        view.gear = gearRows
          .filter((entry) => entry.diveId === row.id)
          .map((entry) => refs.toRemote('equipment', entry.equipmentId) ?? '')
          .sort()
      }
      return { id: row.id, view }
    })
  },

  columns(view: DiveView, current: DiveView | null) {
    const [date, time] = view.start.split('T')
    return differing(view, current ?? ({} as DiveView), {
      start: () => ({ diveDate: date, entryTime: time }),
      offsetMinutes: () => ({ utcOffsetMinutes: view.offsetMinutes }),
      durationSeconds: () => ({ durationSeconds: view.durationSeconds }),
      number: () => ({ number: view.number }),
      maximumDepth: () => ({ maximumDepthMeters: numeric(view.maximumDepth) }),
      averageDepth: () => ({ averageDepthMeters: numeric(view.averageDepth) }),
      waterTemperature: () => ({
        waterTemperatureCelsius: numeric(view.waterTemperature),
      }),
      airTemperature: () => ({ airTemperatureCelsius: numeric(view.airTemperature) }),
      weight: () => ({ weightKg: numeric(view.weight) }),
      rating: () => ({ rating: view.rating }),
      waterType: () =>
        view.waterType === null ? {} : { waterType: waterTypeToCode(view.waterType) },
      entryType: () =>
        view.entryType === null ? {} : { entryType: entryTypeToCode(view.entryType) },
      notes: () => ({ notes: view.notes }),
    })
  },

  /** Tanks are matched by position; details only Divetracx has stay. */
  async writeTanks(transaction: DatabaseTransaction, diveId: string, next: TankView[]) {
    const current = await transaction
      .select()
      .from(tanks)
      .where(eq(tanks.diveId, diveId))
      .orderBy(asc(tanks.sortOrder), asc(tanks.createdAt))
    for (const [index, tank] of next.entries()) {
      const values = {
        volumeLiters: numeric(tank.volume),
        startPressureBar: numeric(tank.startPressure),
        endPressureBar: numeric(tank.endPressure),
        oxygenPercent: numeric(tank.oxygen),
        heliumPercent: numeric(tank.helium),
        sortOrder: index,
      }
      const existing = current[index]
      if (existing) {
        const role =
          tank.role === null || tankRole(existing.gasRole) === tank.role
            ? {}
            : { gasRole: tank.role }
        await transaction
          .update(tanks)
          .set({ ...values, ...role, updatedAt: new Date() })
          .where(eq(tanks.id, existing.id))
      } else {
        await transaction.insert(tanks).values({ ...values, diveId, gasRole: tank.role })
      }
    }
    const surplus = current.slice(next.length).map((tank) => tank.id)
    if (surplus.length > 0)
      await transaction.delete(tanks).where(inArray(tanks.id, surplus))
  },

  async writePeople(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    diveId: string,
    people: NonNullable<DiveView['people']>,
  ) {
    const current = await transaction
      .select()
      .from(diveBuddies)
      .where(eq(diveBuddies.diveId, diveId))
    const wanted = new Map<string, DiveBuddyRole>()
    for (const entry of people) {
      const buddyId = refs.toLocal('buddy', entry.ref)
      if (!buddyId) continue
      const previous = current.find((row) => row.buddyId === buddyId)
      // A divemaster read back as a guide stays a divemaster.
      wanted.set(
        buddyId,
        previous && personRoleFromLocal(previous.role) === entry.role
          ? previous.role
          : entry.role,
      )
    }
    for (const row of current) {
      if (refs.toRemote('buddy', row.buddyId)?.startsWith('unlinked:')) {
        wanted.set(row.buddyId, row.role)
      }
    }
    await transaction.delete(diveBuddies).where(eq(diveBuddies.diveId, diveId))
    if (wanted.size > 0) {
      await transaction
        .insert(diveBuddies)
        .values([...wanted].map(([buddyId, role]) => ({ diveId, buddyId, role })))
    }
  },

  async writeGear(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    diveId: string,
    gear: string[],
  ) {
    const current = await transaction
      .select()
      .from(diveEquipment)
      .where(eq(diveEquipment.diveId, diveId))
    const ids = new Set(
      gear
        .map((ref) => refs.toLocal('equipment', ref))
        .filter((id): id is string => !!id),
    )
    for (const row of current) {
      if (refs.toRemote('equipment', row.equipmentId)?.startsWith('unlinked:')) {
        ids.add(row.equipmentId)
      }
    }
    await transaction.delete(diveEquipment).where(eq(diveEquipment.diveId, diveId))
    if (ids.size > 0) {
      await transaction
        .insert(diveEquipment)
        .values([...ids].map((equipmentId) => ({ diveId, equipmentId })))
    }
  },

  async writeRelations(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    id: string,
    view: DiveView,
    current: DiveView | null,
  ) {
    const same = (left: unknown, right: unknown) =>
      JSON.stringify(left) === JSON.stringify(right)
    if (view.site !== undefined && (!current || !same(view.site, current.site))) {
      const siteId = refs.toLocal('dive_site', view.site ?? null)
      if (siteId || view.site === null) {
        await transaction.update(dives).set({ siteId }).where(eq(dives.id, id))
      }
    }
    if (view.people && (!current || !same(view.people, current.people))) {
      await localDives.writePeople(transaction, refs, id, view.people)
    }
    if (view.gear && (!current || !same(view.gear, current.gear))) {
      await localDives.writeGear(transaction, refs, id, view.gear)
    }
    if (!current || !same(view.tanks, current.tanks)) {
      await localDives.writeTanks(transaction, id, view.tanks)
    }
  },

  async create(transaction: DatabaseTransaction, refs: RefIndex, view: DiveView) {
    const values = localDives.columns(view, null)
    const [row] = await transaction
      .insert(dives)
      .values({
        ...values,
        diveDate: view.start.slice(0, 10),
        captureSource: 'manual',
        diverId: await primaryDiver(transaction),
      })
      .returning({ id: dives.id })
    if (!row) throw new Error('The dive could not be created')
    await localDives.writeRelations(transaction, refs, row.id, view, null)
    return row.id
  },

  async update(
    transaction: DatabaseTransaction,
    refs: RefIndex,
    options: DiveViewOptions,
    id: string,
    view: DiveView,
  ) {
    const [current] = await localDives.load(refs, options, transaction, [id])
    if (!current) throw new Error('The dive was removed during the run')
    const changes = localDives.columns(view, current.view)
    if (Object.keys(changes).length > 0) {
      await recordOwnerEdits(transaction, 'dive', id, changes)
      await transaction
        .update(dives)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(dives.id, id))
    }
    await localDives.writeRelations(transaction, refs, id, view, current.view)
  },
}
