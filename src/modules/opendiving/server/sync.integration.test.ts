import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from 'bun:test'
import { eq } from 'drizzle-orm'
import { closeDb, getDb } from '@/db'
import {
  buddies,
  certifications,
  diveBuddies,
  diveEvents,
  diveProfileSamples,
  diveSites,
  dives,
  equipment,
  equipmentSetItems,
  equipmentSets,
  importRuns,
  integrations,
  syncLinks,
  syncRecordRules,
  syncReviewItems,
  tanks,
} from '@/db/schema'
import type { SyncDirection } from '../plan'
import {
  connectOpenDiving,
  setOpenDivingDirection,
  synchronizeOpenDiving,
} from './connector.server'
import { FakeOpenDiving } from './fake-opendiving'
import { loadOpenDivingReviewItems, resolveOpenDivingReviewItem } from './review.server'

const enabled = process.env.RUN_IMPORT_INTEGRATION_TESTS === 'true'
const realFetch = globalThis.fetch
let server: FakeOpenDiving

async function reset() {
  const db = getDb()
  await db.delete(importRuns).where(eq(importRuns.integrationKey, 'opendiving'))
  await db.delete(integrations).where(eq(integrations.key, 'opendiving'))
  await db.delete(syncLinks)
  await db.delete(syncReviewItems)
  await db.delete(syncRecordRules)
  await db.delete(diveProfileSamples)
  await db.delete(diveEvents)
  await db.delete(diveBuddies)
  await db.delete(tanks)
  await db.delete(dives)
  await db.delete(buddies)
  await db.delete(certifications)
  await db.delete(equipmentSets)
  await db.delete(equipment)
  await db.delete(diveSites)
}

async function sync(direction: SyncDirection) {
  await setOpenDivingDirection(direction)
  return synchronizeOpenDiving('manual')
}

async function seedLocal() {
  const db = getDb()
  const [site] = await db
    .insert(diveSites)
    .values({ name: 'Blue Hole', waterType: 1, latitude: '17.316', longitude: '-87.535' })
    .returning()
  const [buddy] = await db
    .insert(buddies)
    .values({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test' })
    .returning()
  const [dive] = await db
    .insert(dives)
    .values({
      number: 1,
      diveDate: '2026-03-01',
      entryTime: '09:30:00',
      utcOffsetMinutes: 60,
      durationSeconds: 2700,
      maximumDepthMeters: '32.50',
      siteId: site?.id,
      notes: 'Wall dive',
    })
    .returning()
  if (!site || !buddy || !dive) throw new Error('seed failed')
  await db
    .insert(diveBuddies)
    .values({ diveId: dive.id, buddyId: buddy.id, role: 'buddy' })
  return { site, buddy, dive }
}

describe.skipIf(!enabled)('OpenDiving synchronization', () => {
  beforeAll(reset)
  beforeEach(async () => {
    await reset()
    server = new FakeOpenDiving()
    globalThis.fetch = server.fetch as typeof fetch
    await connectOpenDiving(server.origin, server.apiKey)
  })
  afterEach(() => {
    globalThis.fetch = realFetch
  })
  afterAll(async () => {
    await reset()
    await closeDb()
  })

  test('push creates every record once and a repeat run changes nothing', async () => {
    const { dive } = await seedLocal()
    const first = await sync('push')
    expect(first.errors).toEqual([])
    expect(first.totals.sent).toBe(3)

    const [remoteDive] = server.all('/dive')
    const [remoteSite] = server.all('/dive-site')
    const [remotePerson] = server.all('/person')
    expect(remoteSite?.name).toBe('Blue Hole')
    expect(remotePerson?.name).toBe('Ada Lovelace')
    expect(remoteDive?.start_time).toBe('2026-03-01T09:30:00+01:00')
    expect(remoteDive?.dive_site_uuids).toEqual([remoteSite?.uuid])
    expect(remoteDive?.people).toEqual([
      expect.objectContaining({ person_uuid: remotePerson?.uuid, role: 'buddy' }),
    ])

    const writes = () =>
      server.requests.filter((request) => !request.startsWith('GET')).length
    const writesAfterFirst = writes()
    const second = await sync('push')
    expect(second.errors).toEqual([])
    expect(second.totals.sent).toBe(0)
    expect(writes()).toBe(writesAfterFirst)

    // A local edit is sent as a partial update.
    await getDb()
      .update(dives)
      .set({ notes: 'Wall dive, sharks' })
      .where(eq(dives.id, dive.id))
    const writesBefore = server.requests.filter((request) =>
      request.startsWith('PATCH'),
    ).length
    const third = await sync('push')
    expect(third.totals.sent).toBe(1)
    expect(server.requests.filter((request) => request.startsWith('PATCH')).length).toBe(
      writesBefore + 1,
    )
    expect(server.all('/dive')[0]?.notes).toBe('Wall dive, sharks')
  })

  test('gear, sets and certifications round-trip without repeated writes', async () => {
    const db = getDb()
    const [regulator, computer] = await db
      .insert(equipment)
      .values([
        { name: 'Atomic B2', category: 'Regulator', manufacturer: 'Atomic Aquatics' },
        { name: 'Old Perdix', category: 'Dive computer', inactive: true },
      ])
      .returning()
    const [set] = await db
      .insert(equipmentSets)
      .values({ name: 'Cold water' })
      .returning()
    if (!regulator || !computer || !set) throw new Error('seed failed')
    await db.insert(equipmentSetItems).values([
      { equipmentSetId: set.id, equipmentId: regulator.id, sortOrder: 0 },
      { equipmentSetId: set.id, equipmentId: computer.id, sortOrder: 1 },
    ])
    await db
      .insert(certifications)
      .values({ name: 'Trimix', organization: 'Some club', certificationNumber: 'T-1' })

    const first = await sync('push')
    expect(first.errors).toEqual([])
    const items = server.all('/gear-item')
    expect(items).toHaveLength(2)
    expect(items.find((item) => item.name === 'Old Perdix')?.is_archived).toBe(true)
    const [remoteSet] = server.all('/gear-set')
    expect(remoteSet?.gear_item_uuids).toHaveLength(2)
    const [remoteCertification] = server.all('/certification')
    expect(remoteCertification).toEqual(
      expect.objectContaining({
        name: 'Trimix',
        agency: 'other',
        agency_other: 'Some club',
      }),
    )

    const second = await sync('both')
    expect(second.errors).toEqual([])
    expect(second.totals.sent + second.totals.received + second.totals.review).toBe(0)
  })

  test('pull creates local records with the recorded profile', async () => {
    const site = server.insert('/dive-site', { name: 'Thistlegorm', water_type: 'salt' })
    const person = server.insert('/person', { name: 'Grace Hopper' })
    const remote = server.insert('/dive', {
      dive_number: 7,
      start_time: '2026-04-02T08:00:00+02:00',
      submerged_time: 3000,
      max_depth: 30,
      dive_site_uuids: [site.uuid],
      people: [{ person_uuid: person.uuid, role: 'guide' }],
      mixtures: [
        { oxygen: 32, volume: 12, start_pressure: 200, end_pressure: 60, gas_number: 0 },
      ],
      recordings: [{ uuid: 'rec-1', ordinal: 0 }],
    })
    server.profiles.set(`${remote.uuid}/rec-1`, {
      depth: { times: [0, 60_000, 120_000], values: [0, 1500, 3000] },
      temperature: { times: [0, 60_000], values: [2400, 2300] },
    })

    const result = await sync('pull')
    expect(result.errors).toEqual([])
    const [dive] = await getDb().select().from(dives)
    expect(dive?.number).toBe(7)
    expect(dive?.diveDate).toBe('2026-04-02')
    expect(dive?.utcOffsetMinutes).toBe(120)
    const [localSite] = await getDb().select().from(diveSites)
    expect(dive?.siteId).toBe(localSite?.id ?? 'missing')
    const people = await getDb().select().from(diveBuddies)
    expect(people).toHaveLength(1)
    const samples = await getDb().select().from(diveProfileSamples)
    expect(samples.length).toBeGreaterThan(0)
    expect(await getDb().select().from(tanks)).toHaveLength(1)

    const again = await sync('pull')
    expect(again.totals.received).toBe(0)
  })

  test('pull keeps a dive whose recording has no profile', async () => {
    server.insert('/dive', {
      start_time: '2026-04-03T08:00:00+02:00',
      max_depth: 12,
      recordings: [{ uuid: 'rec-empty', ordinal: 0 }],
    })

    const result = await sync('pull')
    expect(result.errors).toEqual([])
    expect(await getDb().select().from(dives)).toHaveLength(1)
    expect(await getDb().select().from(diveProfileSamples)).toHaveLength(0)
  })

  test('two-way sync moves one-sided edits and asks about edits on both sides', async () => {
    const { site, buddy } = await seedLocal()
    await sync('both')
    const remoteSite = server.all('/dive-site')[0]
    const remotePerson = server.all('/person')[0]
    if (!remoteSite || !remotePerson) throw new Error('not pushed')

    // One-sided: the site changes here, the person there.
    await getDb()
      .update(diveSites)
      .set({ notes: 'Strong current' })
      .where(eq(diveSites.id, site.id))
    remotePerson.phone = '+49 1234'
    const oneSided = await sync('both')
    expect(oneSided.errors).toEqual([])
    expect(remoteSite.notes).toBe('Strong current')
    const [localBuddy] = await getDb()
      .select()
      .from(buddies)
      .where(eq(buddies.id, buddy.id))
    expect(localBuddy?.phone).toBe('+49 1234')

    // Both sides: a conflict waits for the owner and touches nothing.
    await getDb()
      .update(diveSites)
      .set({ notes: 'Local note' })
      .where(eq(diveSites.id, site.id))
    remoteSite.notes = 'Remote note'
    const conflicted = await sync('both')
    expect(conflicted.totals.review).toBe(1)
    const [item] = await loadOpenDivingReviewItems()
    expect(item?.reason).toBe('conflict')
    expect(remoteSite.notes).toBe('Remote note')

    if (!item) throw new Error('no review item')
    await resolveOpenDivingReviewItem(item.id, { type: 'keep', side: 'remote' })
    await sync('both')
    const [localSite] = await getDb()
      .select()
      .from(diveSites)
      .where(eq(diveSites.id, site.id))
    expect(localSite?.notes).toBe('Remote note')
    expect(await loadOpenDivingReviewItems()).toHaveLength(0)
  })

  test('two records that match the same counterpart wait for the owner', async () => {
    await getDb()
      .insert(diveSites)
      .values([{ name: 'Reef' }, { name: 'reef ' }])
    server.insert('/dive-site', { name: 'Reef' })
    const result = await sync('both')
    expect(result.totals.review).toBeGreaterThan(0)
    const items = await loadOpenDivingReviewItems()
    expect(items.every((item) => item.reason === 'uncertain_pair')).toBe(true)
    expect(server.all('/dive-site')).toHaveLength(1)
  })

  test('a record deleted on one side is not deleted on the other', async () => {
    const { site } = await seedLocal()
    await sync('both')
    const remoteSite = server.all('/dive-site')[0]
    if (!remoteSite) throw new Error('not pushed')
    server.collection('/dive-site').delete(String(remoteSite.uuid))
    const result = await sync('both')
    expect(result.totals.review).toBeGreaterThan(0)
    const [item] = (await loadOpenDivingReviewItems()).filter(
      (entry) => entry.kind === 'dive_site',
    )
    expect(item?.reason).toBe('missing_remote')
    expect(
      await getDb().select().from(diveSites).where(eq(diveSites.id, site.id)),
    ).toHaveLength(1)
  })

  test('a rejected key marks the run failed and changes nothing', async () => {
    await seedLocal()
    server.apiKey = 'odk_rotated'
    await expect(sync('push')).rejects.toThrow('rejected the access key')
    expect(server.all('/dive')).toHaveLength(0)
    const [run] = await getDb()
      .select()
      .from(importRuns)
      .where(eq(importRuns.integrationKey, 'opendiving'))
    expect(run?.status).toBe('failed')
  })
})
