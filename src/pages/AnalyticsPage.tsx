import { ArrowRight, CalendarDays, ChevronDown, Download } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Cow, Telemetry } from '../types'
import { ChartTooltip } from '../components/ChartTooltip'
import { scaleSeries } from '../utils/scaleSeries'

export function AnalyticsPage({
  cow,
  telemetry,
  range,
  onRange,
  onExport,
}: {
  cow: Cow
  telemetry: Telemetry[]
  range: string
  onRange: (value: string) => void
  onExport: () => void
}) {
  return (
    <>
      <div className="toolbar analytics-toolbar">
        <label className="select-wrap">
          <CalendarDays size={14} />
          <select value={range} onChange={(event) => onRange(event.target.value)}>
            <option>24 hours</option>
            <option>7 days</option>
            <option>30 days</option>
          </select>
          <ChevronDown size={13} />
        </label>
        <button className="button button-primary" onClick={onExport}>
          <Download size={15} /> Download CSV
        </button>
      </div>
      <section className="card chart-card full-chart">
        <div className="card-heading chart-heading">
          <div>
            <span className="section-kicker">
              {cow.name.toUpperCase()} · {cow.tag}
            </span>
            <h2>Activity trend</h2>
          </div>
          <span className="sample-tag">SAMPLE DATA</span>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-green" /> Activity index
          </span>
          <span>Hourly sample rollup</span>
        </div>
        <div className="activity-chart tall-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={range === '24 hours' ? telemetry : scaleSeries(range, telemetry)}
              margin={{ top: 8, right: 14, left: -13, bottom: 0 }}
            >
              <defs>
                <linearGradient id="activityFillAnalytics" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4b9b82" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#4b9b82" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="time"
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--muted-2)', fontSize: 12 }}
                interval={range === '24 hours' ? 3 : 0}
                dy={8}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--muted-2)', fontSize: 12 }}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="activity"
                stroke="#4c9b82"
                strokeWidth={2.5}
                fill="url(#activityFillAnalytics)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <div className="info-callout">
        <Download size={16} />
        <span>
          CSV includes only sample activity and candidate ambient sensor fields. It contains no
          veterinary or identity records.
        </span>
        <button onClick={onExport}>
          Export sample CSV <ArrowRight size={14} />
        </button>
      </div>
    </>
  )
}
