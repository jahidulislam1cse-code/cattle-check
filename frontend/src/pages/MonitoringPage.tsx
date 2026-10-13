import type { LatestState } from '../lib/api'
import { freshness } from '../utils/freshness'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Cloud,
  Download,
  Thermometer,
  Wifi,
  WifiOff,
} from 'lucide-react'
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
import { Metric } from '../components/Metric'
import { ChartTooltip } from '../components/ChartTooltip'

export function MonitoringPage({
  cow,
  telemetry,
  online,
  latest,
  onOnline,
  onExport,
}: {
  cow: Cow
  telemetry: Telemetry[]
  online: boolean
  latest: LatestState
  onOnline: () => void
  onExport: () => void
}) {
  const reading = telemetry[telemetry.length - 1]
  const lastSeen = freshness(latest?.collectedAt ?? null)
  return (
    <>
      <div className={`connection-banner ${online ? '' : 'banner-stale'}`}>
        <div className="connection-left">
          <span className={`connection-icon ${online ? '' : 'offline'}`}>
            {online ? <Wifi size={17} /> : <WifiOff size={17} />}
          </span>
          <div>
            <strong>
              {cow.name} · {online ? 'Online' : 'Stale data'}
            </strong>
            <span>
              Last upload {lastSeen}
              {!online && ' · values below are not current'}
            </span>
          </div>
        </div>
        <button onClick={onOnline}>
          Refresh status <ArrowRight size={14} />
        </button>
      </div>
      <section className="card chart-card full-chart">
        <div className="card-heading chart-heading">
          <div>
            <span className="section-kicker">COLLAR TELEMETRY · {cow.tag}</span>
            <h2>Activity index</h2>
          </div>
          <div className="chart-tools">
            <button className="button button-quiet" onClick={onExport}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-green" /> Activity index
          </span>
          <span>Latest 24 readings</span>
        </div>
        <div className="activity-chart tall-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={telemetry} margin={{ top: 8, right: 14, left: -13, bottom: 0 }}>
              <defs>
                <linearGradient id="activityFillFull" x1="0" y1="0" x2="0" y2="1">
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
                interval={3}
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
                fill="url(#activityFillFull)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <div className="metric-grid stand-alone-metrics">
        <Metric
          icon={<Thermometer size={17} />}
          label="Ambient temperature"
          value={reading?.temperature?.toFixed(1) ?? '—'}
          unit="°C"
          note="{latest?.demo ? 'Seeded sample reading' : 'Device report'}"
          color="amber"
          delta="—"
          trend="up"
        />
        <Metric
          icon={<Cloud size={17} />}
          label="Relative humidity"
          value={reading?.humidity?.toString() ?? '—'}
          unit="%"
          note="{latest?.demo ? 'Seeded sample reading' : 'Device report'}"
          color="blue"
          delta="—"
          trend="down"
        />
        <Metric
          icon={<Activity size={17} />}
          label="Activity index"
          value={reading?.activity?.toString() ?? '—'}
          unit="/ 100"
          note="{latest?.demo ? 'Seeded sample reading' : 'Derived from motion intensity'}"
          color="green"
          delta="—"
          trend="up"
        />
        <Metric
          icon={<Wifi size={17} />}
          label="Wi-Fi RSSI"
          value={latest?.device?.wifiRssiDbm?.toString() ?? '—'}
          unit={latest?.device?.wifiRssiDbm != null ? 'dBm' : ''}
          note={online ? 'Reported by collar' : 'No recent device report'}
          color="teal"
          delta={online ? 'Good' : 'Stale'}
          trend={online ? 'up' : 'down'}
        />
      </div>
      <div className="info-callout">
        <AlertCircle size={16} />
        <span>
          {latest?.demo
            ? 'These readings are seeded examples, not live collar measurements.'
            : 'Current readings are device reports. They are not a veterinary diagnosis.'}
        </span>
      </div>
    </>
  )
}
