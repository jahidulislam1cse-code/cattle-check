import { useState } from 'react'
import { api } from '../lib/api'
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
  const [prediction, setPrediction] = useState('')
  const [predicting, setPredicting] = useState(false)
  const evaluate = async () => {
    setPredicting(true)
    try {
      const result = await api<{ pattern: string; data_origin: string; notice: string }>(
        `/device/evaluate/${cow.id}`,
        { method: 'POST' },
      )
      setPrediction(`${result.pattern} · Training data: ${result.data_origin}. ${result.notice}`)
    } catch (error) {
      setPrediction(error instanceof Error ? error.message : 'Cloud inference unavailable')
    } finally {
      setPredicting(false)
    }
  }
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
            <h2>Motion intensity</h2>
          </div>
          <div className="chart-tools">
            <button className="button button-quiet" onClick={onExport}>
              <Download size={15} /> Export CSV
            </button>
          </div>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-green" /> Motion intensity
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
                domain={[0, 'auto']}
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
          note="Device report"
          color="amber"
          delta="—"
          trend="up"
        />
        <Metric
          icon={<Cloud size={17} />}
          label="Relative humidity"
          value={reading?.humidity?.toString() ?? '—'}
          unit="%"
          note="Device report"
          color="blue"
          delta="—"
          trend="down"
        />
        <Metric
          icon={<Activity size={17} />}
          label="Motion intensity"
          value={reading?.activity?.toString() ?? '—'}
          unit=""
          note="Device report"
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
      <section className="card">
        <h2>Cloud pattern analysis</h2>
        <p>Requires two complete hours of sensor measurements and observed behavior durations.</p>
        <button className="button button-quiet" disabled={predicting} onClick={evaluate}>
          {predicting ? 'Analyzing…' : 'Analyze latest complete hour'}
        </button>
        <p role="status">{prediction}</p>
      </section>
      <div className="info-callout">
        <AlertCircle size={16} />
        <span>Device reports and unvalidated AI patterns are not veterinary diagnoses.</span>
      </div>
    </>
  )
}
