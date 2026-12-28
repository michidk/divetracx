/**
 * An in-memory OpenDiving API for tests, following the reviewed behavior:
 * `{ data, has_more }` pages, PATCH answering a message, lists replaced as a
 * whole, `null` clearing a field, and records read back by uuid.
 */

type Json = Record<string, unknown>

const COLLECTIONS = {
  '/dive-site': '/dive-sites',
  '/person': '/people',
  '/gear-item': '/gear-items',
  '/gear-set': '/gear-sets',
  '/certification': '/certifications',
  '/dive': '/dives',
} as const

type Single = keyof typeof COLLECTIONS

export class FakeOpenDiving {
  readonly records = new Map<Single, Map<string, Json>>(
    Object.keys(COLLECTIONS).map((path) => [path as Single, new Map()]),
  )
  readonly files = new Map<string, { blob: Blob; uuid: string; updatedAt: string }>()
  readonly profiles = new Map<string, Json>()
  apiKey = 'odk_test'
  requests: string[] = []
  private sequence = 0

  constructor(readonly origin = 'https://opendiving.test') {}

  private id() {
    this.sequence++
    return `00000000-0000-7000-8000-${String(this.sequence).padStart(12, '0')}`
  }

  collection(path: Single) {
    const map = this.records.get(path)
    if (!map) throw new Error(`Unknown collection ${path}`)
    return map
  }

  all(path: Single) {
    return [...this.collection(path).values()]
  }

  /** Adds a record as if the owner created it in OpenDiving. */
  insert(path: Single, record: Json) {
    const uuid = this.id()
    const stored = { ...record, uuid, created_at: new Date().toISOString() }
    this.collection(path).set(uuid, stored)
    return stored
  }

  /** The read shape: references expanded the way the API returns them. */
  private read(path: Single, record: Json): Json {
    if (path === '/dive') {
      const ids = (key: string) =>
        Array.isArray(record[key]) ? (record[key] as string[]) : []
      return {
        ...record,
        dive_site_uuids: undefined,
        gear_item_uuids: undefined,
        dive_sites: ids('dive_site_uuids').map((uuid) => ({ uuid })),
        gear_items: ids('gear_item_uuids').map((uuid) => ({ uuid })),
        people: record.people ?? [],
        mixtures: record.mixtures ?? [],
        recordings: record.recordings ?? [],
      }
    }
    if (path === '/gear-set') {
      const ids = Array.isArray(record.gear_item_uuids)
        ? (record.gear_item_uuids as string[])
        : []
      return {
        ...record,
        gear_item_uuids: undefined,
        gear_items: ids.map((uuid) => ({ uuid })),
      }
    }
    if (path === '/certification') {
      return {
        ...record,
        files: ['front', 'back'].flatMap((side) => {
          const file = this.files.get(`${record.uuid}/${side}`)
          return file ? [{ uuid: file.uuid, side, updated_at: file.updatedAt }] : []
        }),
      }
    }
    return record
  }

  private json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  readonly fetch = async (input: string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(input)
    const method = init.method ?? 'GET'
    this.requests.push(`${method} ${url.pathname}`)
    const authorization = new Headers(init.headers).get('Authorization')
    if (authorization !== `Bearer ${this.apiKey}`) {
      return this.json({ detail: 'Invalid API key' }, 401)
    }
    const path = url.pathname.replace(/^\/api\/v1/, '')
    if (path === '/user') return this.json({ username: 'diver', name: 'Test Diver' })

    const list = Object.entries(COLLECTIONS).find(([, plural]) => plural === path)
    if (list && method === 'GET') {
      const page = Number(url.searchParams.get('page') ?? 1)
      const size = Number(url.searchParams.get('items_per_page') ?? 10)
      let records = this.all(list[0] as Single)
      if (
        list[0] === '/gear-item' &&
        url.searchParams.get('include_archived') !== 'true'
      ) {
        records = records.filter((record) => record.is_archived !== true)
      }
      const data = records.slice((page - 1) * size, page * size)
      return this.json({
        data: data.map((record) => this.read(list[0] as Single, record)),
        has_more: page * size < records.length,
      })
    }

    const file = /^\/certification\/([^/]+)\/file\/(front|back)$/.exec(path)
    if (file) {
      const key = `${file[1]}/${file[2]}`
      if (method === 'PUT') {
        const form = init.body as FormData
        const blob = form.get('file') as Blob
        this.files.set(key, {
          blob,
          uuid: this.id(),
          updatedAt: new Date().toISOString(),
        })
        return this.json({ message: 'stored' })
      }
      if (method === 'DELETE') {
        if (!this.files.delete(key)) return this.json({ detail: 'Not found' }, 404)
        return this.json({ message: 'deleted' })
      }
      const stored = this.files.get(key)
      return stored ? new Response(stored.blob) : this.json({ detail: 'Not found' }, 404)
    }

    const profile = /^\/dive\/([^/]+)\/recording\/([^/]+)\/profile$/.exec(path)
    if (profile) {
      const stored = this.profiles.get(`${profile[1]}/${profile[2]}`)
      return stored ? this.json(stored) : this.json({ detail: 'Not found' }, 404)
    }

    const single = (Object.keys(COLLECTIONS) as Single[]).find(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
    if (!single) return this.json({ detail: 'Not found' }, 404)
    const id = path.slice(single.length + 1)
    const body = init.body ? (JSON.parse(String(init.body)) as Json) : {}

    if (method === 'POST' && id === '') {
      if (
        typeof body.name === 'string' &&
        single !== '/dive' &&
        single !== '/certification'
      ) {
        const duplicate = this.all(single).some(
          (record) =>
            String(record.name).toLowerCase() === String(body.name).toLowerCase(),
        )
        if (duplicate) return this.json({ detail: 'Name already exists' }, 422)
      }
      const created = this.insert(single, body)
      return this.json(this.read(single, created), 201)
    }
    const record = this.collection(single).get(id)
    if (!record) return this.json({ detail: 'Not found' }, 404)
    if (method === 'GET') return this.json(this.read(single, record))
    if (method === 'PATCH') {
      for (const [key, value] of Object.entries(body)) {
        if (value === null) delete record[key]
        else record[key] = value
      }
      return this.json({ message: 'updated' })
    }
    if (method === 'DELETE') {
      this.collection(single).delete(id)
      return this.json({ message: 'deleted' })
    }
    return this.json({ detail: 'Method not allowed' }, 405)
  }
}
