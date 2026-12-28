/**
 * OpenDiving profiles are the DiveJSON `profile` object: one series per
 * channel, each `{ times: [ms], values: [int] }` in a fixed integer scale.
 * Divetracx stores one row per depth sample with the other readings beside it.
 */

interface Series {
  times: number[]
  values: number[]
}

export interface RemoteProfile {
  depth?: Series | null
  ceiling?: Series | null
  temperature?: Series | null
  pressures?: Array<Series & { gas_number: number }>
  heart_rate?: Series | null
  ndl?: Series | null
  tts?: Series | null
  cns?: Series | null
  events?: Array<{
    time: number
    type?: string | null
    gas_number?: number | null
    label?: string | null
  }>
}

export interface ProfileSample {
  sampleIndex: number
  elapsedSeconds: number
  depthMeters: string
  temperatureCelsius: string | null
  tank1PressureBar: string | null
  tank2PressureBar: string | null
  decoCeilingMeters: string | null
  heartRateBpm: number | null
  ndlSeconds: number | null
  timeToSurfaceSeconds: number | null
  cnsPercent: number | null
}

export interface ProfileEvent {
  elapsedSeconds: number
  kind: 'gas_switch' | 'alert' | 'marker'
  code: string
  label: string
  tankNumber: number | null
}

function lookup(series: Series | null | undefined) {
  const values = new Map<number, number>()
  if (!series) return values
  series.times.forEach((time, index) => {
    const value = series.values[index]
    if (value !== undefined && value !== null) values.set(time, value)
  })
  return values
}

const scaled = (value: number | undefined, scale: number, digits: number) =>
  value === undefined ? null : (value / scale).toFixed(digits)

/**
 * `gasNumbers` lists the dive's cylinders' gas numbers in Divetracx tank
 * order, so a pressure channel or gas switch lands on the right tank.
 */
export function profileFromRemote(
  profile: RemoteProfile,
  gasNumbers: Array<number | null>,
) {
  const depth = profile.depth
  if (!depth || depth.times.length === 0) return { samples: [], events: [] }
  const temperature = lookup(profile.temperature)
  const ceiling = lookup(profile.ceiling)
  const heartRate = lookup(profile.heart_rate)
  const ndl = lookup(profile.ndl)
  const tts = lookup(profile.tts)
  const cns = lookup(profile.cns)
  const pressures = [...(profile.pressures ?? [])]
    .sort((left, right) => tankIndex(left.gas_number) - tankIndex(right.gas_number))
    .map(lookup)

  function tankIndex(gasNumber: number) {
    const index = gasNumbers.indexOf(gasNumber)
    return index === -1 ? gasNumbers.length + gasNumber : index
  }

  const samples: ProfileSample[] = depth.times.flatMap((time, index) => {
    const value = depth.values[index]
    if (value === undefined || value === null) return []
    return [
      {
        sampleIndex: index,
        elapsedSeconds: Math.round(time / 1000),
        depthMeters: (value / 100).toFixed(2),
        temperatureCelsius: scaled(temperature.get(time), 100, 2),
        tank1PressureBar: scaled(pressures[0]?.get(time), 10, 1),
        tank2PressureBar: scaled(pressures[1]?.get(time), 10, 1),
        decoCeilingMeters: scaled(ceiling.get(time), 100, 2),
        heartRateBpm: heartRate.get(time) ?? null,
        ndlSeconds: ndl.get(time) ?? null,
        timeToSurfaceSeconds: tts.get(time) ?? null,
        cnsPercent: cns.has(time) ? Math.round((cns.get(time) ?? 0) / 10) : null,
      },
    ]
  })

  const events: ProfileEvent[] = (profile.events ?? []).map((event) => {
    const type = event.type ?? null
    const gas =
      type === 'gas_switch' && event.gas_number !== null && event.gas_number !== undefined
        ? gasNumbers.indexOf(event.gas_number)
        : -1
    return {
      elapsedSeconds: Math.round(event.time / 1000),
      kind:
        type === 'gas_switch' ? 'gas_switch' : type === 'bookmark' ? 'marker' : 'alert',
      code: type ?? 'other',
      label: event.label ?? (type ? type.replaceAll('_', ' ') : 'Event'),
      tankNumber: gas === -1 ? null : gas + 1,
    }
  })
  return { samples, events }
}
