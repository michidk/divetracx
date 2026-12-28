import '@tanstack/react-start/server-only'

import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { DatabaseTransaction } from '@/db'
import { certifications, diveEvents, diveProfileSamples } from '@/db/schema'
import { createThumbnail, thumbnailPathFor } from '@/lib/server/thumbnail.server'
import { getStorage } from '@/lib/storage'
import { profileFromRemote, type RemoteProfile } from '../profile'
import {
  type CertificationView,
  certificationPayload,
  type DiveView,
  type DiveViewOptions,
  divePayload,
  type GearSetView,
  type GearView,
  gearPayload,
  gearSetPayload,
  type PersonView,
  personPayload,
  type RefLookup,
  remoteCertificationView,
  remoteDiveView,
  remoteGearSetView,
  remoteGearView,
  remotePersonView,
  remoteSiteView,
  type SiteView,
  sameCertification,
  sameDive,
  sameName,
  sitePayload,
} from '../views'
import { type OpenDivingClient, OpenDivingError } from './client.server'
import {
  isUnlinked,
  type KindAdapter,
  type LoadedRecord,
  type SyncContext,
} from './engine.server'
import {
  certificationToken,
  localCertifications,
  localDives,
  localGear,
  localGearSets,
  localPeople,
  localSites,
} from './local.server'

type Json = Record<string, unknown>

/** Saved OpenDiving Commons sites accept only notes from their owner. */
const COMMONS_OWNER = 'opendivingcommons'

function refLookup(context: SyncContext): RefLookup {
  return {
    isRemote: (ref) => !isUnlinked(ref),
    known: (kind, remoteId) => context.refs.toLocal(kind, remoteId) !== null,
  }
}

/**
 * Remote records loaded in this run, so writes can compare against the
 * current version and keep what Divetracx does not model.
 */
class RemoteCache {
  private records = new Map<string, Json>()
  set(raw: Json) {
    this.records.set(String(raw.uuid), raw)
    return raw
  }
  get(id: string) {
    return this.records.get(id) ?? null
  }
}

interface Definition<TView> {
  kind: string
  label: string
  path: string
  listPath: string
  listQuery?: Record<string, string>
  /** Fetches each record after listing, where the list leaves details out. */
  detailed?: boolean
  view(raw: Json, context: SyncContext): TView
  token?(raw: Json): string
  payload(
    next: TView,
    current: TView | null,
    raw: Json | null,
    context: SyncContext,
  ): Json
  matches(local: TView, remote: TView): boolean
  /** Runs after a remote create or update, before the record is read back. */
  afterRemoteWrite?(
    remoteId: string,
    view: TView,
    localId: string,
    created: boolean,
  ): Promise<void>
  local: {
    load(
      context: SyncContext,
      transaction?: DatabaseTransaction,
      ids?: string[],
    ): Promise<LoadedRecord<TView>[]>
    create(
      context: SyncContext,
      transaction: DatabaseTransaction,
      view: TView,
      remoteId: string,
    ): Promise<string>
    update(
      context: SyncContext,
      transaction: DatabaseTransaction,
      id: string,
      view: TView,
      remoteId: string,
    ): Promise<void>
  }
  summary?(view: TView): Record<string, unknown>
}

function adapter<TView>(
  client: OpenDivingClient,
  definition: Definition<TView>,
): KindAdapter<TView> {
  const cache = new RemoteCache()
  const loaded = (raw: Json, context: SyncContext): LoadedRecord<TView> => ({
    id: String(raw.uuid),
    view: definition.view(raw, context),
    ...(definition.token ? { token: definition.token(raw) } : {}),
  })
  const fetchOne = async (context: SyncContext, id: string) =>
    loaded(cache.set(await client.get<Json>(`${definition.path}/${id}`)), context)

  return {
    kind: definition.kind,
    label: definition.label,
    loadLocal: (context) => definition.local.load(context),
    async loadRemote(context) {
      const listed = await client.list<Json>(definition.listPath, definition.listQuery)
      const raws = definition.detailed
        ? await client.each(listed, (item) =>
            client.get<Json>(`${definition.path}/${String(item.uuid)}`),
          )
        : listed
      return raws.map((raw) => loaded(cache.set(raw), context))
    },
    matches: definition.matches,
    async createRemote(context, view, localId) {
      const body = definition.payload(view, null, null, context)
      const created = await client.post<Json>(definition.path, body)
      const id = String(created.uuid)
      await definition.afterRemoteWrite?.(id, view, localId, true)
      return fetchOne(context, id)
    },
    async updateRemote(context, remoteId, view, localId) {
      const raw = cache.get(remoteId)
      const current = raw ? definition.view(raw, context) : null
      const body = definition.payload(view, current, raw, context)
      if (Object.keys(body).length > 0)
        await client.patch(`${definition.path}/${remoteId}`, body)
      await definition.afterRemoteWrite?.(remoteId, view, localId, false)
      return fetchOne(context, remoteId)
    },
    createLocal: (context, transaction, view, remoteId) =>
      definition.local.create(context, transaction, view, remoteId),
    updateLocal: (context, transaction, localId, view, remoteId) =>
      definition.local.update(context, transaction, localId, view, remoteId),
    async reloadLocal(context, transaction, localId) {
      const [record] = await definition.local.load(context, transaction, [localId])
      if (!record)
        throw new Error(`${definition.label} ${localId} disappeared after writing`)
      return record
    },
    summary: (view) => definition.summary?.(view) ?? (view as Record<string, unknown>),
  }
}

// --- certification card files ---------------------------------------------

const SIDES = [
  { side: 'front', column: 'scan1' },
  { side: 'back', column: 'scan2' },
] as const

function fileToken(raw: Json) {
  const files = Array.isArray(raw.files) ? (raw.files as Json[]) : []
  return SIDES.map(({ side }) => {
    const file = files.find((candidate) => candidate.side === side)
    return file ? `${String(file.uuid)}@${String(file.updated_at ?? '')}` : ''
  }).join('|')
}

async function storeScan(localId: string, blob: Blob) {
  const storage = getStorage()
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const mimeType = blob.type.split(';')[0] || 'application/octet-stream'
  const fingerprint = createHash('sha256').update(bytes).digest('hex')
  const extension = mimeType === 'image/jpeg' ? 'jpg' : (mimeType.split('/')[1] ?? 'bin')
  const storagePath = `opendiving/certifications/${localId}/${fingerprint}.${extension}`
  if (!(await storage.exists(storagePath))) await storage.upload(blob, storagePath)
  let thumbnailStoragePath: string | null = null
  if (mimeType.startsWith('image/')) {
    thumbnailStoragePath = thumbnailPathFor(storagePath)
    if (!(await storage.exists(thumbnailStoragePath))) {
      const thumbnail = await createThumbnail(bytes, 'certification')
      await storage.upload(
        new Blob([Uint8Array.from(thumbnail)], { type: 'image/webp' }),
        thumbnailStoragePath,
      )
    }
  }
  return { storagePath, thumbnailStoragePath, mimeType, byteSize: bytes.byteLength }
}

// --- adapters ------------------------------------------------------------

export function createAdapters(client: OpenDivingClient, context: () => SyncContext) {
  const options = (): DiveViewOptions => ({
    sites: context().enabled('dive_site'),
    people: context().enabled('buddy'),
    gear: context().enabled('equipment'),
  })

  const sites = adapter<SiteView>(client, {
    kind: 'dive_site',
    label: 'Dive site',
    path: '/dive-site',
    listPath: '/dive-sites',
    view: remoteSiteView,
    payload: (next, current, raw) => {
      const body = sitePayload(next, current)
      if (raw?.owner === COMMONS_OWNER)
        return 'notes' in body ? { notes: body.notes } : {}
      return body
    },
    matches: sameName,
    local: {
      load: (_context, transaction, ids) => localSites.load(transaction, ids),
      create: (_context, transaction, view) => localSites.create(transaction, view),
      update: (_context, transaction, id, view) =>
        localSites.update(transaction, id, view),
    },
  })

  const people = adapter<PersonView>(client, {
    kind: 'buddy',
    label: 'Buddy',
    path: '/person',
    listPath: '/people',
    view: remotePersonView,
    payload: (next, current) => personPayload(next, current),
    matches: sameName,
    local: {
      load: (_context, transaction, ids) => localPeople.load(transaction, ids),
      create: (_context, transaction, view) => localPeople.create(transaction, view),
      update: (_context, transaction, id, view) =>
        localPeople.update(transaction, id, view),
    },
  })

  const gear = adapter<GearView>(client, {
    kind: 'equipment',
    label: 'Equipment',
    path: '/gear-item',
    listPath: '/gear-items',
    listQuery: { include_archived: 'true' },
    view: remoteGearView,
    payload: (next, current) => gearPayload(next, current),
    matches: sameName,
    async afterRemoteWrite(remoteId, view, _localId, created) {
      if (created && view.archived) {
        await client.patch(`/gear-item/${remoteId}`, { is_archived: true })
      }
    },
    local: {
      load: (_context, transaction, ids) => localGear.load(transaction, ids),
      create: (_context, transaction, view) => localGear.create(transaction, view),
      update: (_context, transaction, id, view) =>
        localGear.update(transaction, id, view),
    },
  })

  const gearSets = adapter<GearSetView>(client, {
    kind: 'equipment_set',
    label: 'Equipment set',
    path: '/gear-set',
    listPath: '/gear-sets',
    view: remoteGearSetView,
    payload: (next, current, _raw, sync) =>
      gearSetPayload(next, current, refLookup(sync)),
    matches: sameName,
    local: {
      load: (sync, transaction, ids) => localGearSets.load(sync.refs, transaction, ids),
      create: (sync, transaction, view) =>
        localGearSets.create(transaction, sync.refs, view),
      update: (sync, transaction, id, view) =>
        localGearSets.update(transaction, sync.refs, id, view),
    },
  })

  const certificationAdapter = adapter<CertificationView>(client, {
    kind: 'certification',
    label: 'Certification',
    path: '/certification',
    listPath: '/certifications',
    view: remoteCertificationView,
    token: fileToken,
    payload: (next, current, _raw, sync) =>
      certificationPayload(next, current, refLookup(sync)),
    matches: sameCertification,
    // Card images follow their certification: present here, present there.
    async afterRemoteWrite(remoteId, _view, localId) {
      const [record] = await localCertifications.load(context().refs, undefined, [
        localId,
      ])
      if (!record) return
      const storage = getStorage()
      for (const { side, column } of SIDES) {
        const path = record.row[`${column}StoragePath`]
        if (path) {
          const blob = await storage.download(path)
          await client.putFile(
            `/certification/${remoteId}/file/${side}`,
            blob,
            `${side}.${path.split('.').at(-1) ?? 'jpg'}`,
          )
        } else {
          await client
            .remove(`/certification/${remoteId}/file/${side}`)
            .catch(() => undefined)
        }
      }
    },
    local: {
      load: (sync, transaction, ids) =>
        localCertifications.load(sync.refs, transaction, ids),
      async create(sync, transaction, view, remoteId) {
        const id = await localCertifications.create(transaction, sync.refs, view)
        await receiveScans(transaction, id, remoteId)
        return id
      },
      async update(sync, transaction, id, view, remoteId) {
        await localCertifications.update(transaction, sync.refs, id, view)
        await receiveScans(transaction, id, remoteId)
      },
    },
  })

  async function receiveScans(
    transaction: DatabaseTransaction,
    localId: string,
    remoteId: string,
  ) {
    const raw = await client.get<Json>(`/certification/${remoteId}`)
    const files = Array.isArray(raw.files) ? (raw.files as Json[]) : []
    const values: Record<string, unknown> = {}
    for (const { side, column } of SIDES) {
      const present = files.some((file) => file.side === side)
      const stored = present
        ? await storeScan(
            localId,
            await client.getFile(`/certification/${remoteId}/file/${side}`),
          )
        : null
      values[`${column}StoragePath`] = stored?.storagePath ?? null
      values[`${column}ThumbnailStoragePath`] = stored?.thumbnailStoragePath ?? null
      values[`${column}MimeType`] = stored?.mimeType ?? null
      values[`${column}ByteSize`] = stored?.byteSize ?? null
    }
    const [current] = await transaction
      .select({
        scan1StoragePath: certifications.scan1StoragePath,
        scan2StoragePath: certifications.scan2StoragePath,
      })
      .from(certifications)
      .where(eq(certifications.id, localId))
    const next = {
      scan1StoragePath: values.scan1StoragePath as string | null,
      scan2StoragePath: values.scan2StoragePath as string | null,
    }
    if (current && certificationToken(current) === certificationToken(next)) return
    await transaction
      .update(certifications)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(certifications.id, localId))
  }

  /** A dive without samples here takes OpenDiving's primary recording. */
  async function receiveProfile(
    transaction: DatabaseTransaction,
    diveId: string,
    remoteId: string,
  ) {
    const [existing] = await transaction
      .select({ id: diveProfileSamples.diveId })
      .from(diveProfileSamples)
      .where(eq(diveProfileSamples.diveId, diveId))
      .limit(1)
    if (existing) return
    const raw = await client.get<Json>(`/dive/${remoteId}`)
    const recordings = (
      Array.isArray(raw.recordings) ? (raw.recordings as Json[]) : []
    ).sort((left, right) => Number(left.ordinal ?? 0) - Number(right.ordinal ?? 0))
    const [primary] = recordings
    if (!primary) return
    const profile = await client
      .get<RemoteProfile>(`/dive/${remoteId}/recording/${String(primary.uuid)}/profile`)
      // A recording without samples answers 404; the dive itself is still valid.
      .catch((error: unknown) => {
        if (error instanceof OpenDivingError && error.status === 404) return null
        throw error
      })
    if (!profile) return
    const mixtures = Array.isArray(raw.mixtures) ? (raw.mixtures as Json[]) : []
    const { samples, events } = profileFromRemote(
      profile,
      mixtures.map((mixture) =>
        typeof mixture.gas_number === 'number' ? mixture.gas_number : null,
      ),
    )
    if (samples.length > 0) {
      await transaction
        .insert(diveProfileSamples)
        .values(samples.map((sample) => ({ ...sample, diveId })))
    }
    if (events.length > 0) {
      await transaction
        .insert(diveEvents)
        .values(events.map((event) => ({ ...event, diveId })))
    }
  }

  const diveAdapter = adapter<DiveView>(client, {
    kind: 'dive',
    label: 'Dive',
    path: '/dive',
    listPath: '/dives',
    detailed: true,
    view: (raw) => remoteDiveView(raw, options()),
    payload: (next, current, raw, sync) =>
      divePayload(next, current, raw, refLookup(sync)),
    matches: sameDive,
    local: {
      load: (sync, transaction, ids) =>
        localDives.load(sync.refs, options(), transaction, ids),
      async create(sync, transaction, view, remoteId) {
        const id = await localDives.create(transaction, sync.refs, view)
        await receiveProfile(transaction, id, remoteId)
        return id
      },
      async update(sync, transaction, id, view, remoteId) {
        await localDives.update(transaction, sync.refs, options(), id, view)
        await receiveProfile(transaction, id, remoteId)
      },
    },
    // Profiles are long; the owner compares the dive, not every sample.
    summary: (view) => ({ ...view, tanks: view.tanks.length }),
  })

  return [
    sites,
    people,
    gear,
    gearSets,
    certificationAdapter,
    diveAdapter,
  ] as KindAdapter<unknown>[]
}
