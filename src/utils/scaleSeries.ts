import type { Telemetry } from '../types'

export function scaleSeries(range: string, source: Telemetry[]) {
  return source
    .filter((_, i) => i % (range === '7 days' ? 3 : 6) === 0)
    .map((item, i) => ({
      ...item,
      time:
        range === '7 days'
          ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i % 7]
          : `${i + 1} Oct`,
    }))
}
