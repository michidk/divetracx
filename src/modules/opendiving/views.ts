/**
 * Shared views: each record kind as the values both Divetracx and OpenDiving
 * can store, in one vocabulary and one rounding, so equal records hash equally
 * on both sides. A value one side cannot represent is null in the view and is
 * never written over the other side's value.
 *
 * References to other records are remote ids, so they read the same on both
 * sides once the referenced records are linked.
 */

export type WaterType = 'salt' | 'fresh'
export type EntryType = 'shore' | 'boat'
export type PersonRole = 'buddy' | 'guide' | 'instructor'
export type TankRole = 'bottom' | 'deco'

export interface SiteView {
  name: string
  latitude: number | null
  longitude: number | null
  maximumDepth: number | null
  altitude: number | null
  waterType: WaterType | null
  notes: string | null
}

export interface PersonView {
  name: string
  email: string | null
  phone: string | null
  notes: string | null
}

export interface GearView {
  name: string
  brand: string | null
  type: string | null
  notes: string | null
  archived: boolean
}

export interface GearSetView {
  name: string
  members: string[]
}

export interface CertificationView {
  agency: string
  agencyOther: string | null
  name: string
  number: string | null
  certifiedOn: string | null
  instructor: string | null
}

export interface TankView {
  volume: number | null
  startPressure: number | null
  endPressure: number | null
  oxygen: number | null
  helium: number | null
  role: TankRole | null
}

export interface DiveView {
  /** Local wall-clock start, `YYYY-MM-DDTHH:MM:SS`. */
  start: string
  offsetMinutes: number
  durationSeconds: number
  number: number | null
  maximumDepth: number | null
  averageDepth: number | null
  waterTemperature: number | null
  airTemperature: number | null
  weight: number | null
  rating: number | null
  waterType: WaterType | null
  entryType: EntryType | null
  notes: string | null
  /** Absent when the owner does not synchronize that record kind. */
  site?: string | null
  people?: Array<{ ref: string; role: PersonRole }>
  gear?: string[]
  tanks: TankView[]
}

// --- normalization -------------------------------------------------------

export function round(value: unknown, digits: number) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  const factor = 10 ** digits
  return Math.round(number * factor) / factor
}

/** A positive number within `max`, else null: what OpenDiving accepts. */
export function bounded(value: unknown, digits: number, max = Number.POSITIVE_INFINITY) {
  const number = round(value, digits)
  return number !== null && number > 0 && number <= max ? number : null
}

export function text(value: unknown) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function normalizedName(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function personName(firstName: string | null, lastName: string | null) {
  return [text(firstName), text(lastName)].filter(Boolean).join(' ')
}

/** "Jane van Dyke" → first "Jane van", last "Dyke"; one word stays the first name. */
export function splitPersonName(name: string) {
  const words = name.trim().split(/\s+/)
  if (words.length < 2) return { firstName: words[0] || null, lastName: null }
  return { firstName: words.slice(0, -1).join(' '), lastName: words.at(-1) ?? null }
}

// --- vocabularies --------------------------------------------------------

/** Divetracx water codes (DiveMate's): 1 salt, 2 fresh. */
export function waterTypeFromCode(code: number | null): WaterType | null {
  return code === 1 ? 'salt' : code === 2 ? 'fresh' : null
}

export function waterTypeToCode(type: WaterType | null) {
  return type === 'salt' ? 1 : type === 'fresh' ? 2 : null
}

export function entryTypeFromCode(code: number | null): EntryType | null {
  return code === 1 ? 'shore' : code === 2 ? 'boat' : null
}

export function entryTypeToCode(type: EntryType | null) {
  return type === 'shore' ? 1 : type === 'boat' ? 2 : null
}

export function remoteWaterType(value: unknown): WaterType | null {
  return value === 'salt' || value === 'fresh' ? value : null
}

export function remoteEntryType(value: unknown): EntryType | null {
  return value === 'shore' || value === 'boat' ? value : null
}

/** OpenDiving has no divemaster; a guide is the nearest role. */
export function personRoleFromLocal(role: string): PersonRole {
  if (role === 'instructor') return 'instructor'
  if (role === 'guide' || role === 'divemaster') return 'guide'
  return 'buddy'
}

export function personRoleFromRemote(role: unknown): PersonRole {
  return role === 'instructor' || role === 'guide' ? role : 'buddy'
}

export function tankRole(value: unknown): TankRole | null {
  return value === 'bottom' || value === 'deco' ? value : null
}

export const OPENDIVING_AGENCIES = new Set(
  'padi ssi naui sdi tdi cmas raid bsac gue iantd psai dan andi snsi acuc pss ida ndl utd scotsac iac protec pdic nase sei ymca erdi aida molchanovs pfi apnea_academy fii nss_cds nacd idea diwa cdaa isc ise'.split(
    ' ',
  ),
)

const GEAR_TYPES = new Set(
  'fins mask snorkel wetsuit drysuit vest undergarment hood gloves boots tech_shorts bcd backplate wing regulator rebreather computer transmitter cylinder light scooter smb mirror whistle reel knife line_cutter shears compass slate camera'.split(
    ' ',
  ),
)

const GEAR_SYNONYMS: Record<string, string> = {
  bc: 'bcd',
  jacket: 'bcd',
  'dive computer': 'computer',
  tank: 'cylinder',
  torch: 'light',
  suit: 'wetsuit',
  'dry suit': 'drysuit',
  'wet suit': 'wetsuit',
  dpv: 'scooter',
  buoy: 'smb',
}

/** Maps a free-text Divetracx category to an OpenDiving gear type. */
export function gearTypeFromCategory(category: string | null) {
  const key = category ? normalizedName(category) : null
  if (!key) return null
  const type = GEAR_SYNONYMS[key] ?? key.replaceAll(' ', '_')
  return GEAR_TYPES.has(type) ? type : null
}

export function remoteGearType(value: unknown) {
  return typeof value === 'string' && GEAR_TYPES.has(value) ? value : null
}

/** "line_cutter" → "Line cutter", the category written for a new type. */
export function gearTypeLabel(type: string) {
  const words = type.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// --- dive time -----------------------------------------------------------

const DATE_TIME =
  /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/

/** OpenDiving's start: an offset time, a naive time, or a bare date. */
export function parseRemoteStart(value: unknown) {
  const match = typeof value === 'string' ? DATE_TIME.exec(value) : null
  if (!match) return null
  const [, date, hours = '00', minutes = '00', seconds = '00', zone] = match
  let offsetMinutes = 0
  if (zone && zone !== 'Z') {
    const sign = zone.startsWith('-') ? -1 : 1
    const digits = zone.slice(1).replace(':', '')
    offsetMinutes = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4)))
  }
  return { start: `${date}T${hours}:${minutes}:${seconds}`, offsetMinutes }
}

export function formatRemoteStart(start: string, offsetMinutes: number) {
  const sign = offsetMinutes < 0 ? '-' : '+'
  const absolute = Math.abs(offsetMinutes)
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0')
  const minutes = String(absolute % 60).padStart(2, '0')
  return `${start}${sign}${hours}:${minutes}`
}

/** Milliseconds since the epoch of a wall-clock start at its offset. */
export function startInstant(start: string, offsetMinutes: number) {
  return Date.parse(`${start}Z`) - offsetMinutes * 60_000
}

// --- matching ------------------------------------------------------------

const DIVE_START_TOLERANCE_MS = 120_000

export function sameDive(left: DiveView, right: DiveView) {
  const apart = Math.abs(
    startInstant(left.start, left.offsetMinutes) -
      startInstant(right.start, right.offsetMinutes),
  )
  if (apart > DIVE_START_TOLERANCE_MS) return false
  if (left.maximumDepth === null || right.maximumDepth === null) return true
  const difference = Math.abs(left.maximumDepth - right.maximumDepth)
  return difference <= Math.max(1, left.maximumDepth * 0.1)
}

export const sameName = (left: { name: string }, right: { name: string }) =>
  normalizedName(left.name) === normalizedName(right.name)

export function sameCertification(left: CertificationView, right: CertificationView) {
  if (left.agency !== right.agency || !sameName(left, right)) return false
  return left.number === null || right.number === null || left.number === right.number
}

// --- remote records → views ---------------------------------------------

type Json = Record<string, unknown>

const array = (value: unknown) => (Array.isArray(value) ? (value as Json[]) : [])

export function remoteSiteView(raw: Json): SiteView {
  return {
    name: text(raw.name) ?? '',
    latitude: round(raw.latitude, 6),
    longitude: round(raw.longitude, 6),
    maximumDepth: round(raw.depth_to, 2),
    altitude: round(raw.altitude, 0),
    waterType: remoteWaterType(raw.water_type),
    notes: text(raw.notes),
  }
}

export function remotePersonView(raw: Json): PersonView {
  return {
    name: text(raw.name) ?? '',
    email: text(raw.email),
    phone: text(raw.phone),
    notes: text(raw.notes),
  }
}

export function remoteGearView(raw: Json): GearView {
  return {
    name: text(raw.name) ?? '',
    brand: text(raw.brand),
    type: remoteGearType(raw.type),
    notes: text(raw.notes),
    archived: raw.is_archived === true,
  }
}

export function remoteGearSetView(raw: Json): GearSetView {
  return {
    name: text(raw.name) ?? '',
    members: array(raw.gear_items).map((item) => String(item.uuid)),
  }
}

export function remoteCertificationView(raw: Json): CertificationView {
  return {
    agency: typeof raw.agency === 'string' ? raw.agency : 'other',
    agencyOther: text(raw.agency_other),
    name: text(raw.name) ?? '',
    number: text(raw.certification_number),
    certifiedOn: text(raw.certified_on),
    instructor: text(raw.instructor_uuid),
  }
}

export function remoteTankView(raw: Json): TankView {
  return {
    volume: bounded(raw.volume, 1),
    startPressure: bounded(raw.start_pressure, 0, 350),
    endPressure: round(raw.end_pressure, 0),
    oxygen: round(raw.oxygen, 1),
    helium: round(raw.helium, 1),
    role: tankRole(raw.role),
  }
}

export interface DiveViewOptions {
  sites: boolean
  people: boolean
  gear: boolean
}

export function remoteDiveView(raw: Json, options: DiveViewOptions): DiveView {
  const start = parseRemoteStart(raw.start_time) ?? {
    start: '1970-01-01T00:00:00',
    offsetMinutes: 0,
  }
  const rating = round(raw.rating, 0)
  const view: DiveView = {
    ...start,
    durationSeconds: round(raw.submerged_time, 0) ?? 0,
    number: round(raw.dive_number, 0),
    maximumDepth: round(raw.max_depth, 2),
    averageDepth: round(raw.avg_depth, 2),
    waterTemperature: round(raw.bottom_temperature, 1),
    airTemperature: round(raw.air_temperature, 1),
    weight: round(raw.weight, 1),
    rating: rating !== null && rating >= 1 && rating <= 5 ? rating : null,
    waterType: remoteWaterType(raw.water_type),
    entryType: remoteEntryType(raw.entry_type),
    notes: text(raw.notes),
    tanks: array(raw.mixtures).map(remoteTankView),
  }
  if (options.sites) {
    const [primary] = array(raw.dive_sites)
    view.site = primary ? String(primary.uuid) : null
  }
  if (options.people) {
    view.people = sortPeople(
      array(raw.people).map((entry) => ({
        ref: String(entry.person_uuid),
        role: personRoleFromRemote(entry.role),
      })),
    )
  }
  if (options.gear) {
    view.gear = array(raw.gear_items)
      .map((item) => String(item.uuid))
      .sort()
  }
  return view
}

export function sortPeople(people: Array<{ ref: string; role: PersonRole }>) {
  return [...people].sort((left, right) => left.ref.localeCompare(right.ref))
}

// --- views → remote writes ----------------------------------------------

/** How a write sees references, through the links of this run. */
export interface RefLookup {
  /** A real remote id, not a placeholder for an unlinked local record. */
  isRemote(ref: string): boolean
  /** Whether Divetracx has a counterpart for this remote record. */
  known(kind: string, remoteId: string): boolean
}

/**
 * List entries the other side cannot know about survive a write: an entry is
 * dropped only when its record is linked, which means the owner removed it.
 */
function mergedRefs(sent: string[], current: string[], kind: string, refs: RefLookup) {
  return [
    ...sent.filter((ref) => refs.isRemote(ref)),
    ...current.filter((ref) => !sent.includes(ref) && !refs.known(kind, ref)),
  ]
}

const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right)

/** Fields of `next` that differ from `current`, mapped to the API's names. */
function changed<TView extends object>(
  next: TView,
  current: TView | null,
  fields: Partial<Record<keyof TView, (value: never) => Json>>,
) {
  const body: Json = {}
  for (const [field, write] of Object.entries(fields) as Array<
    [keyof TView, (value: unknown) => Json]
  >) {
    if (current && same(next[field], current[field])) continue
    Object.assign(body, write(next[field]))
  }
  return body
}

/**
 * A null view value means "not known here", so it never clears a value the
 * other side holds; a cleared text field is sent as empty where the API wants
 * a string.
 */
const optional = (name: string) => (value: unknown) =>
  value === null ? {} : { [name]: value }

export function sitePayload(next: SiteView, current: SiteView | null) {
  return changed(next, current, {
    name: (value: string) => ({ name: value }),
    latitude: () =>
      next.latitude === null || next.longitude === null
        ? {}
        : { latitude: next.latitude, longitude: next.longitude },
    longitude: () =>
      next.latitude === null || next.longitude === null
        ? {}
        : { latitude: next.latitude, longitude: next.longitude },
    maximumDepth: optional('depth_to'),
    altitude: optional('altitude'),
    waterType: optional('water_type'),
    notes: (value: string | null) => ({ notes: value ?? '' }),
  })
}

export function personPayload(next: PersonView, current: PersonView | null) {
  return changed(next, current, {
    name: (value: string) => ({ name: value }),
    email: (value: string | null) => ({ email: value }),
    phone: (value: string | null) => ({ phone: value }),
    notes: (value: string | null) => ({ notes: value ?? '' }),
  })
}

export function gearPayload(next: GearView, current: GearView | null) {
  return changed(next, current, {
    name: (value: string) => ({ name: value }),
    brand: (value: string | null) => ({ brand: value }),
    type: optional('type'),
    notes: (value: string | null) => ({ notes: value ?? '' }),
    // Only an update can archive; a new item is archived right after.
    ...(current ? { archived: (value: boolean) => ({ is_archived: value }) } : {}),
  })
}

export function gearSetPayload(
  next: GearSetView,
  current: GearSetView | null,
  refs: RefLookup,
) {
  return changed(next, current, {
    name: (value: string) => ({ name: value }),
    members: (value: string[]) => ({
      gear_item_uuids: mergedRefs(value, current?.members ?? [], 'equipment', refs),
    }),
  })
}

export function certificationPayload(
  next: CertificationView,
  current: CertificationView | null,
  refs: RefLookup,
) {
  return changed(next, current, {
    agency: () => ({
      agency: next.agency,
      agency_other: next.agency === 'other' ? (next.agencyOther ?? 'Other') : null,
    }),
    agencyOther: () => ({
      agency: next.agency,
      agency_other: next.agency === 'other' ? (next.agencyOther ?? 'Other') : null,
    }),
    name: (value: string) => ({ name: value }),
    number: (value: string | null) => ({ certification_number: value }),
    certifiedOn: (value: string | null) => ({ certified_on: value }),
    instructor: (value: string | null) =>
      value === null || refs.isRemote(value) ? { instructor_uuid: value } : {},
  })
}

/**
 * Cylinders are replaced as a whole list, so details OpenDiving keeps per
 * cylinder (gear link, gas number, usage) carry over by position.
 */
export function remoteMixtures(tanks: TankView[], currentRaw: Json[]) {
  return tanks.map((tank, index) => {
    const previous = currentRaw[index] ?? {}
    const carried = Object.fromEntries(
      ['gear_item_uuid', 'gas_number', 'usage', 'po2_limit']
        .filter((key) => previous[key] !== undefined && previous[key] !== null)
        .map((key) => [key, previous[key]]),
    )
    const start = tank.startPressure
    const end =
      tank.endPressure !== null &&
      tank.endPressure >= 0 &&
      tank.endPressure <= (start ?? 350)
        ? tank.endPressure
        : null
    return {
      ...carried,
      ...(tank.volume === null ? {} : { volume: tank.volume }),
      ...(start === null ? {} : { start_pressure: start }),
      ...(end === null ? {} : { end_pressure: end }),
      ...(tank.oxygen === null ? {} : { oxygen: tank.oxygen }),
      ...(tank.helium === null ? {} : { helium: tank.helium }),
      ...(tank.role === null
        ? previous.role
          ? { role: previous.role }
          : {}
        : { role: tank.role }),
    }
  })
}

export function divePayload(
  next: DiveView,
  current: DiveView | null,
  currentRaw: Json | null,
  refs: RefLookup,
) {
  const rawPeople = array(currentRaw?.people)
  const rawSites = array(currentRaw?.dive_sites).map((site) => String(site.uuid))
  const rawGear = array(currentRaw?.gear_items).map((item) => String(item.uuid))
  const roleOf = (ref: string, role: PersonRole) => {
    const previous = rawPeople.find((raw) => raw.person_uuid === ref)
    // Keep a finer OpenDiving role, such as student, that maps to the same one.
    return previous && personRoleFromRemote(previous.role) === role ? previous.role : role
  }
  const start = () => ({ start_time: formatRemoteStart(next.start, next.offsetMinutes) })
  return changed(next, current, {
    start,
    offsetMinutes: start,
    durationSeconds: (value: number) => ({ submerged_time: Math.max(1, value) }),
    number: (value: number | null) => ({ dive_number: value ?? 0 }),
    maximumDepth: optional('max_depth'),
    averageDepth: optional('avg_depth'),
    waterTemperature: optional('bottom_temperature'),
    airTemperature: optional('air_temperature'),
    weight: optional('weight'),
    rating: optional('rating'),
    waterType: optional('water_type'),
    entryType: optional('entry_type'),
    notes: (value: string | null) => ({ notes: value ?? '' }),
    ...(next.site === undefined
      ? {}
      : {
          // Only the primary site is shared; further OpenDiving sites stay.
          site: (value: string | null) =>
            value !== null && refs.isRemote(value)
              ? { dive_site_uuids: [value, ...rawSites.filter((uuid) => uuid !== value)] }
              : {},
        }),
    ...(next.people === undefined
      ? {}
      : {
          people: (value: Array<{ ref: string; role: PersonRole }>) => {
            const kept = mergedRefs(
              value.map((entry) => entry.ref),
              rawPeople.map((raw) => String(raw.person_uuid)),
              'buddy',
              refs,
            )
            return {
              people: kept.map((ref) => {
                const entry = value.find((candidate) => candidate.ref === ref)
                const raw = rawPeople.find((candidate) => candidate.person_uuid === ref)
                return {
                  person_uuid: ref,
                  role: entry ? roleOf(ref, entry.role) : (raw?.role ?? 'buddy'),
                }
              }),
            }
          },
        }),
    ...(next.gear === undefined
      ? {}
      : {
          gear: (value: string[]) => ({
            gear_item_uuids: mergedRefs(value, rawGear, 'equipment', refs),
          }),
        }),
    tanks: (value: TankView[]) => ({
      mixtures: remoteMixtures(value, array(currentRaw?.mixtures)),
    }),
  })
}
