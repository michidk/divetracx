import { describe, expect, test } from 'bun:test'
import { profileFromRemote } from './profile'

describe('profileFromRemote', () => {
  test('scales channels onto depth samples and maps tanks by gas number', () => {
    const { samples, events } = profileFromRemote(
      {
        depth: { times: [0, 10_000, 20_000], values: [0, 1234, 1800] },
        temperature: { times: [10_000], values: [2150] },
        pressures: [
          { gas_number: 2, times: [0], values: [1500] },
          { gas_number: 1, times: [0, 20_000], values: [2000, 1800] },
        ],
        cns: { times: [20_000], values: [125] },
        events: [
          { time: 15_000, type: 'gas_switch', gas_number: 2 },
          { time: 18_400, type: 'bookmark' },
          { time: 19_000, type: null, label: 'Ascent too fast' },
        ],
      },
      [1, 2],
    )
    expect(samples.map((sample) => sample.depthMeters)).toEqual([
      '0.00',
      '12.34',
      '18.00',
    ])
    expect(samples[1]?.temperatureCelsius).toBe('21.50')
    expect(samples[0]?.tank1PressureBar).toBe('200.0')
    expect(samples[0]?.tank2PressureBar).toBe('150.0')
    expect(samples[2]?.cnsPercent).toBe(13)
    expect(events).toEqual([
      {
        elapsedSeconds: 15,
        kind: 'gas_switch',
        code: 'gas_switch',
        label: 'gas switch',
        tankNumber: 2,
      },
      {
        elapsedSeconds: 18,
        kind: 'marker',
        code: 'bookmark',
        label: 'bookmark',
        tankNumber: null,
      },
      {
        elapsedSeconds: 19,
        kind: 'alert',
        code: 'other',
        label: 'Ascent too fast',
        tankNumber: null,
      },
    ])
  })

  test('a profile without depth has no samples', () => {
    expect(profileFromRemote({}, [])).toEqual({ samples: [], events: [] })
  })
})
