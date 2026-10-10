import type { Telemetry } from '../types'

const colors: Record<string, string> = {
  Resting: '#8aa2b4',
  Grazing: '#4b9b82',
  Walking: '#7196d4',
  Ruminating: '#d3a64e',
}

export function behaviorMix(telemetry: Telemetry[]) {
  const counts = new Map<string, number>()
  for (const point of telemetry) {
    const label = point.behavior
      ? point.behavior[0].toUpperCase() + point.behavior.slice(1)
      : 'Unclassified'
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const total = telemetry.length || 1
  return [...counts].map(([label, count]) => ({
    label,
    value: Math.round((count / total) * 100),
    color: colors[label] ?? '#9aa6ad',
  }))
}

export function behaviorGradient(mix: ReturnType<typeof behaviorMix>) {
  if (!mix.length) return '#e8edef'
  let offset = 0
  return `conic-gradient(${mix
    .map((item) => {
      const start = offset
      offset += item.value
      return `${item.color} ${start}% ${offset}%`
    })
    .join(', ')})`
}
