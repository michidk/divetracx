import { describe, expect, test } from 'bun:test'
import { type PlanInput, planKind, type SideRecord, type SyncDirection } from './plan'

type View = { start: number }

const record = (id: string, hash: string, start = 0): SideRecord<View> => ({
  id,
  hash,
  shared: hash,
  view: { start },
})

function plan(direction: SyncDirection, overrides: Partial<PlanInput<View>>) {
  return planKind<View>({
    direction,
    local: [],
    remote: [],
    links: [],
    blockedLocal: new Set(),
    blockedRemote: new Set(),
    unpairableLocal: new Set(),
    unpairableRemote: new Set(),
    matches: (left, right) => left.start === right.start,
    ...overrides,
  }).map((action) => action.type)
}

const link = { localId: 'l', remoteId: 'r', localHash: 'a', remoteHash: 'a' }

describe('linked records', () => {
  test('unchanged on both sides does nothing', () => {
    for (const direction of ['push', 'pull', 'both'] as const) {
      expect(
        plan(direction, {
          local: [record('l', 'a')],
          remote: [record('r', 'a')],
          links: [link],
        }),
      ).toEqual(['unchanged'])
    }
  })

  test('a one-sided change flows to the other side in both-ways mode', () => {
    const changedLocal = { local: [record('l', 'b')], remote: [record('r', 'a')] }
    const changedRemote = { local: [record('l', 'a')], remote: [record('r', 'b')] }
    expect(plan('both', { ...changedLocal, links: [link] })).toEqual(['send'])
    expect(plan('both', { ...changedRemote, links: [link] })).toEqual(['receive'])
  })

  test('a single direction always lets the source win', () => {
    const changedRemote = { local: [record('l', 'a')], remote: [record('r', 'b')] }
    expect(plan('push', { ...changedRemote, links: [link] })).toEqual(['send'])
    const changedLocal = { local: [record('l', 'b')], remote: [record('r', 'a')] }
    expect(plan('pull', { ...changedLocal, links: [link] })).toEqual(['receive'])
  })

  test('side-only details count as changes but not as differences', () => {
    const local = [{ ...record('l', 'b'), shared: 's' }]
    const remote = [{ ...record('r', 'c'), shared: 's' }]
    expect(plan('both', { local, remote, links: [link] })).toEqual(['adopt'])
  })

  test('changes on both sides conflict unless they agree', () => {
    const local = [record('l', 'b')]
    expect(plan('both', { local, remote: [record('r', 'c')], links: [link] })).toEqual([
      'conflict',
    ])
    expect(plan('both', { local, remote: [record('r', 'b')], links: [link] })).toEqual([
      'adopt',
    ])
  })

  test('a record gone on one side is listed, never deleted', () => {
    expect(plan('both', { remote: [record('r', 'a')], links: [link] })).toEqual([
      'missing-local',
    ])
    expect(plan('push', { local: [record('l', 'a')], links: [link] })).toEqual([
      'missing-remote',
    ])
    expect(plan('both', { links: [link] })).toEqual(['forget'])
  })

  test('blocked records are left alone', () => {
    expect(
      plan('both', {
        local: [record('l', 'b')],
        remote: [record('r', 'c')],
        links: [link],
        blockedLocal: new Set(['l']),
      }),
    ).toEqual([])
  })
})

describe('unlinked records', () => {
  test('new records are created only on the target side', () => {
    const input = { local: [record('l', 'a', 1)], remote: [record('r', 'b', 2)] }
    expect(plan('push', input)).toEqual(['create-remote'])
    expect(plan('pull', input)).toEqual(['create-local'])
    expect(plan('both', input).sort()).toEqual(['create-local', 'create-remote'])
  })

  test('a single match is paired instead of duplicated', () => {
    const local = [record('l', 'a', 1)]
    expect(plan('both', { local, remote: [record('r', 'a', 1)] })).toEqual(['adopt'])
    expect(plan('both', { local, remote: [record('r', 'b', 1)] })).toEqual(['conflict'])
    expect(plan('push', { local, remote: [record('r', 'b', 1)] })).toEqual(['send'])
  })

  test('ambiguous matches are listed and neither side is created', () => {
    expect(
      plan('both', {
        local: [record('l', 'a', 1)],
        remote: [record('r1', 'b', 1), record('r2', 'c', 1)],
      }),
    ).toEqual(['uncertain'])
    expect(
      plan('both', {
        local: [record('l1', 'a', 1), record('l2', 'b', 1)],
        remote: [record('r', 'c', 1)],
      }),
    ).toEqual(['uncertain', 'uncertain'])
  })

  test('a record marked as new is never paired', () => {
    expect(
      plan('both', {
        local: [record('l', 'a', 1)],
        remote: [record('r', 'a', 1)],
        unpairableLocal: new Set(['l']),
      }).sort(),
    ).toEqual(['create-local', 'create-remote'])
  })
})
