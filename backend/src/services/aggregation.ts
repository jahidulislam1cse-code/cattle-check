export const HOUR_MS = 3_600_000
const labels = ['RESTING', 'WALKING', 'EATING', 'RUMINATING'] as const
export type HourAggregate = {
  seconds: number[]
  motion: number
  neck: number
  air: number
  humidity: number
  modelVersion: string
  deviceId: string
  dataOrigin: 'SYNTHETIC' | 'DEVICE'
  coverageSeconds: number
}
// Firmware durations end at collectedAt; boundaries belong to the preceding hour.
export function aggregateHour(readings: any[], start: number): HourAggregate | null {
  const rows = readings
    .filter(
      (row) =>
        row.timeValid &&
        row.collectedAt?.toMillis?.() > start &&
        row.collectedAt.toMillis() <= start + HOUR_MS,
    )
    .sort((a, b) => a.collectedAt.toMillis() - b.collectedAt.toMillis())
  const seconds = [0, 0, 0, 0]
  let motion = 0,
    neck = 0,
    air = 0,
    humidity = 0,
    weight = 0,
    previousEnd = start
  const versions = new Set<string>(),
    devices = new Set<string>(),
    origins = new Set<string>()
  for (const row of rows) {
    if (row.demo || !row.firmware?.behavior_ai?.model_loaded) return null
    const ai = row.firmware.behavior_ai,
      sensor = row.sensors
    const observed = ai.observed_seconds
    // Old firmware supplies only its last five-second window. Never assume coverage of unobserved intervals.
    const durations =
      observed ??
      (ai.valid_window && ai.window_samples === 250 && labels.includes(ai.label)
        ? Object.fromEntries(labels.map((key) => [key, key === ai.label ? 5 : 0]))
        : null)
    if (
      !durations ||
      !sensor ||
      ![
        sensor.motionIntensity,
        sensor.neckTemperatureC,
        sensor.ambientTemperatureC,
        sensor.humidityPercent,
      ].every(Number.isFinite)
    )
      return null
    const values = labels.map((label) => durations[label])
    if (!values.every((v) => Number.isInteger(v) && v >= 0 && v % 5 === 0)) return null
    const duration = values.reduce((sum, v) => sum + v, 0)
    const end = row.collectedAt.toMillis(),
      begin = end - duration * 1000
    if (duration > 60 || begin < previousEnd) return null
    previousEnd = end
    if (duration === 0) continue
    versions.add(ai.model_version)
    devices.add(row.deviceId)
    origins.add(row.dataOrigin ?? 'DEVICE')
    values.forEach((v, i) => {
      seconds[i] += v
    })
    weight += duration
    motion += sensor.motionIntensity * duration
    neck += sensor.neckTemperatureC * duration
    air += sensor.ambientTemperatureC * duration
    humidity += sensor.humidityPercent * duration
  }
  if (
    weight < 3540 ||
    weight > 3600 ||
    versions.size !== 1 ||
    devices.size !== 1 ||
    origins.size !== 1
  )
    return null
  return {
    seconds,
    motion: motion / weight,
    neck: neck / weight,
    air: air / weight,
    humidity: humidity / weight,
    modelVersion: [...versions][0],
    deviceId: [...devices][0],
    dataOrigin: [...origins][0] as 'DEVICE' | 'SYNTHETIC',
    coverageSeconds: weight,
  }
}
export function summarizeHours(readings: any[], end: number) {
  const before = aggregateHour(readings, end - 2 * HOUR_MS),
    current = aggregateHour(readings, end - HOUR_MS)
  if (
    !before ||
    !current ||
    before.motion <= 0 ||
    before.modelVersion !== current.modelVersion ||
    before.deviceId !== current.deviceId ||
    before.dataOrigin !== current.dataOrigin
  )
    return null
  return {
    ambient_temp_c: current.air,
    humidity_pct: current.humidity,
    neck_surface_temp_c: current.neck,
    resting_min: current.seconds[0] / 60,
    walking_min: current.seconds[1] / 60,
    eating_min: current.seconds[2] / 60,
    rumination_proxy_min: current.seconds[3] / 60,
    activity_change_pct: (current.motion / before.motion - 1) * 100,
    surface_temp_change_c: current.neck - before.neck,
  }
}
