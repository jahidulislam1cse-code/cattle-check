import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'

export function Metric({
  icon,
  label,
  value,
  unit,
  note,
  color,
  delta,
  trend,
}: {
  icon: ReactNode
  label: string
  value: string
  unit: string
  note: string
  color: string
  delta: string
  trend: 'up' | 'down'
}) {
  return (
    <div className="metric">
      <div className="metric-top">
        <span className={`metric-icon metric-${color}`}>{icon}</span>
        {delta && (
          <span className={`delta delta-${trend}`}>
            {trend === 'up' ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
            {delta}
          </span>
        )}
      </div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">
        {value}
        <span>{unit}</span>
      </div>
      <div className="metric-note">{note}</div>
    </div>
  )
}
