/**
 * Decides what one synchronization run does with one record kind. Pure: it
 * sees both sides as hashed shared views plus what was stored at the last
 * run, and returns actions without touching either side.
 */

export type SyncDirection = 'push' | 'pull' | 'both'

export interface SideRecord<TView> {
  id: string
  /** Changes whenever this side's record changes, including side-only details. */
  hash: string
  /** Hash of the shared view only; equal on both sides means equal records. */
  shared: string
  view: TView
}

export interface StoredLink {
  localId: string
  remoteId: string
  localHash: string
  remoteHash: string
}

export interface PlanInput<TView> {
  direction: SyncDirection
  local: SideRecord<TView>[]
  remote: SideRecord<TView>[]
  links: StoredLink[]
  /** Records with an open review item or an ignore rule; left alone. */
  blockedLocal: ReadonlySet<string>
  blockedRemote: ReadonlySet<string>
  /** Records the owner marked as new: never paired automatically. */
  unpairableLocal: ReadonlySet<string>
  unpairableRemote: ReadonlySet<string>
  /** Whether two unlinked records are probably the same record. */
  matches(local: TView, remote: TView): boolean
}

type Pair<TView> = { local: SideRecord<TView>; remote: SideRecord<TView> }

export type PlannedAction<TView> =
  | ({ type: 'unchanged'; link: StoredLink } & Pair<TView>)
  /** Write the local version over the remote one. */
  | ({ type: 'send'; link: StoredLink | null } & Pair<TView>)
  /** Write the remote version over the local one. */
  | ({ type: 'receive'; link: StoredLink | null } & Pair<TView>)
  /** Both sides already agree; only the stored state is refreshed. */
  | ({ type: 'adopt'; link: StoredLink | null } & Pair<TView>)
  | ({ type: 'conflict'; link: StoredLink | null } & Pair<TView>)
  | { type: 'create-remote'; local: SideRecord<TView> }
  | { type: 'create-local'; remote: SideRecord<TView> }
  | { type: 'uncertain'; local: SideRecord<TView>; candidates: SideRecord<TView>[] }
  | { type: 'missing-local'; link: StoredLink; remote: SideRecord<TView> }
  | { type: 'missing-remote'; link: StoredLink; local: SideRecord<TView> }
  /** Gone on both sides: the link has nothing left to pair. */
  | { type: 'forget'; link: StoredLink }

const sends = (direction: SyncDirection) => direction !== 'pull'
const receives = (direction: SyncDirection) => direction !== 'push'

/** Two versions that differ, resolved by the direction. */
function differing<TView>(
  direction: SyncDirection,
  link: StoredLink | null,
  pair: Pair<TView>,
): PlannedAction<TView> {
  if (direction === 'push') return { type: 'send', link, ...pair }
  if (direction === 'pull') return { type: 'receive', link, ...pair }
  return { type: 'conflict', link, ...pair }
}

function linked<TView>(
  direction: SyncDirection,
  link: StoredLink,
  pair: Pair<TView>,
): PlannedAction<TView> {
  const localChanged = pair.local.hash !== link.localHash
  const remoteChanged = pair.remote.hash !== link.remoteHash
  if (!localChanged && !remoteChanged) return { type: 'unchanged', link, ...pair }
  if (pair.local.shared === pair.remote.shared) return { type: 'adopt', link, ...pair }
  // In one direction the source wins, so a copy edited on the target is
  // overwritten; the owner chose that direction knowing it.
  if (direction === 'push') return { type: 'send', link, ...pair }
  if (direction === 'pull') return { type: 'receive', link, ...pair }
  if (localChanged && remoteChanged) return { type: 'conflict', link, ...pair }
  return localChanged
    ? { type: 'send', link, ...pair }
    : { type: 'receive', link, ...pair }
}

export function planKind<TView>(input: PlanInput<TView>): PlannedAction<TView>[] {
  const { direction } = input
  const local = new Map(input.local.map((record) => [record.id, record]))
  const remote = new Map(input.remote.map((record) => [record.id, record]))
  const actions: PlannedAction<TView>[] = []
  const linkedLocal = new Set<string>()
  const linkedRemote = new Set<string>()

  for (const link of input.links) {
    linkedLocal.add(link.localId)
    linkedRemote.add(link.remoteId)
    if (input.blockedLocal.has(link.localId) || input.blockedRemote.has(link.remoteId)) {
      continue
    }
    const localRecord = local.get(link.localId)
    const remoteRecord = remote.get(link.remoteId)
    if (localRecord && remoteRecord) {
      actions.push(linked(direction, link, { local: localRecord, remote: remoteRecord }))
    } else if (remoteRecord) {
      actions.push({ type: 'missing-local', link, remote: remoteRecord })
    } else if (localRecord) {
      actions.push({ type: 'missing-remote', link, local: localRecord })
    } else {
      actions.push({ type: 'forget', link })
    }
  }

  const openLocal = input.local.filter(
    (record) => !linkedLocal.has(record.id) && !input.blockedLocal.has(record.id),
  )
  const openRemote = input.remote.filter(
    (record) => !linkedRemote.has(record.id) && !input.blockedRemote.has(record.id),
  )
  const pairableRemote = openRemote.filter(
    (record) => !input.unpairableRemote.has(record.id),
  )
  const candidatesOf = (record: SideRecord<TView>) =>
    input.unpairableLocal.has(record.id)
      ? []
      : pairableRemote.filter((candidate) => input.matches(record.view, candidate.view))

  const claimed = new Set<string>()
  const uncertainRemote = new Set<string>()
  const candidates = new Map(openLocal.map((record) => [record.id, candidatesOf(record)]))
  const claimants = new Map<string, number>()
  for (const found of candidates.values()) {
    for (const candidate of found) {
      claimants.set(candidate.id, (claimants.get(candidate.id) ?? 0) + 1)
    }
  }

  for (const record of openLocal) {
    const found = candidates.get(record.id) ?? []
    const [only] = found
    if (found.length === 1 && only && claimants.get(only.id) === 1) {
      claimed.add(only.id)
      const pair = { local: record, remote: only }
      actions.push(
        record.shared === only.shared
          ? { type: 'adopt', link: null, ...pair }
          : differing(direction, null, pair),
      )
    } else if (found.length > 0) {
      for (const candidate of found) uncertainRemote.add(candidate.id)
      actions.push({ type: 'uncertain', local: record, candidates: found })
    } else if (sends(direction)) {
      actions.push({ type: 'create-remote', local: record })
    }
  }

  if (receives(direction)) {
    for (const record of openRemote) {
      if (claimed.has(record.id) || uncertainRemote.has(record.id)) continue
      actions.push({ type: 'create-local', remote: record })
    }
  }
  return actions
}
