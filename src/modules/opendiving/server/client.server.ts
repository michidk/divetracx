import '@tanstack/react-start/server-only'

const PAGE_SIZE = 100
const REQUEST_TIMEOUT_MS = 30_000
/** Parallel requests per run; OpenDiving rate-limits only file uploads. */
const CONCURRENCY = 6

export class OpenDivingError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'OpenDivingError'
  }
}

type Json = Record<string, unknown>
type Fetch = (input: string, init?: RequestInit) => Promise<Response>

/** The API's `detail`, as a string or FastAPI's list of field errors. */
function describe(status: number, body: unknown) {
  const detail = body && typeof body === 'object' ? (body as Json).detail : null
  const text =
    typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail
            .map((item) => {
              const entry = item as { loc?: unknown[]; msg?: string }
              return `${(entry.loc ?? []).slice(1).join('.')}: ${entry.msg ?? 'invalid'}`
            })
            .join('; ')
        : null
  if (status === 401) return 'OpenDiving rejected the access key'
  if (status === 403) return `OpenDiving refused the request${text ? `: ${text}` : ''}`
  return `OpenDiving answered ${status}${text ? `: ${text}` : ''}`
}

export function normalizeAddress(address: string) {
  const url = new URL(address.trim())
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The OpenDiving address must start with https://')
  }
  return url.origin
}

export interface OpenDivingClient {
  readonly address: string
  get<T = Json>(path: string): Promise<T>
  list<T = Json>(path: string, query?: Record<string, string>): Promise<T[]>
  post<T = Json>(path: string, body: Json): Promise<T>
  patch(path: string, body: Json): Promise<void>
  remove(path: string): Promise<void>
  putFile(path: string, file: Blob, fileName: string): Promise<void>
  getFile(path: string): Promise<Blob>
  /** Runs `work` over `items` with the client's request concurrency. */
  each<T, R>(items: readonly T[], work: (item: T) => Promise<R>): Promise<R[]>
}

export function createOpenDivingClient(
  address: string,
  apiKey: string,
  fetchImpl: Fetch = fetch,
): OpenDivingClient {
  const origin = normalizeAddress(address)

  async function request(path: string, init: RequestInit = {}) {
    const response = await fetchImpl(`${origin}/api/v1${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...init.headers,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new OpenDivingError(response.status, describe(response.status, body))
    }
    return response
  }

  const json = (path: string, method: string, body: Json) =>
    request(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

  return {
    address: origin,
    async get<T>(path: string) {
      return (await (await request(path)).json()) as T
    },
    async list<T>(path: string, query: Record<string, string> = {}) {
      const items: T[] = []
      for (let page = 1; ; page++) {
        const search = new URLSearchParams({
          ...query,
          page: String(page),
          items_per_page: String(PAGE_SIZE),
        })
        const body = (await (await request(`${path}?${search}`)).json()) as {
          data?: T[]
          has_more?: boolean
        }
        const data = body.data ?? []
        items.push(...data)
        if (!body.has_more || data.length === 0) return items
      }
    },
    async post<T>(path: string, body: Json) {
      return (await (await json(path, 'POST', body)).json()) as T
    },
    async patch(path: string, body: Json) {
      await json(path, 'PATCH', body)
    },
    async remove(path: string) {
      await request(path, { method: 'DELETE' })
    },
    async putFile(path: string, file: Blob, fileName: string) {
      const form = new FormData()
      form.append('file', file, fileName)
      await request(path, { method: 'PUT', body: form })
    },
    async getFile(path: string) {
      return (await request(path, { headers: { Accept: '*/*' } })).blob()
    },
    async each<T, R>(items: readonly T[], work: (item: T) => Promise<R>) {
      const results = new Array<R>(items.length)
      let next = 0
      const worker = async () => {
        while (next < items.length) {
          const index = next++
          results[index] = await work(items[index] as T)
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker),
      )
      return results
    },
  }
}
