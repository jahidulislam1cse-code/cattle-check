import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { LatestState, CloudPrediction } from '../lib/api'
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
  predictions,
  onPrediction,
  onOnline,
  onExport,
}: {
  cow: Cow
  telemetry: Telemetry[]
  online: boolean
  latest: LatestState
  predictions: CloudPrediction[]
  onPrediction: () => void
  onOnline: () => void
  onExport: () => void
}) {
  const [message, setMessage] = useState('')
  const [predicting, setPredicting] = useState(false)
  const evaluate = async () => {
    setPredicting(true)
    try {
      await api(`/device/evaluate/${cow.id}`, { method: 'POST' })
      setMessage('')
      onPrediction()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cloud inference unavailable')
    } finally {
      setPredicting(false)
    }
  }
  useEffect(() => {
    let active = true
    const run = () =>
      document.visibilityState !== 'visible'
        ? Promise.resolve()
        : api(`/device/evaluate/${cow.id}`, { method: 'POST' })
            .then(() => {
              if (active) onPrediction()
            })
            .catch(() => {})
    void run()
    const timer = window.setInterval(run, 300_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
    // The cow ID owns this analysis timer; refresh callbacks may change on render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cow.id])
  const successful = predictions.filter(
    (row) => row.status === 'ok' && row.features && row.windowEnd,
  )
  const latestPrediction = successful[0]
  const history = successful
    .slice()
    .reverse()
    .map((row) => ({
      time: new Date(row.windowEnd!).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      ambient: row.features!.ambient_temp_c,
      neck: row.features!.neck_surface_temp_c,
      resting: row.features!.resting_min,
      walking: row.features!.walking_min,
      eating: row.features!.eating_min,
      ruminating: row.features!.rumination_proxy_min,
    }))
  const generated = latest?.dataOrigin === 'SYNTHETIC'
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
              {cow.name} ·{' '}
              {generated ? 'Historical telemetry' : online ? 'Online' : 'No recent reading'}
            </strong>
            <span>
              Collected {lastSeen}
              {!online && !generated && ' · values below are not current'}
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
                minTickGap={24}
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
          value={latest?.sensors.ambientTemperatureC?.toFixed(1) ?? '—'}
          unit="°C"
          note=""
          color="amber"
          delta=""
          trend="up"
        />
        <Metric
          icon={<Cloud size={17} />}
          label="Relative humidity"
          value={latest?.sensors.humidityPercent?.toFixed(1) ?? '—'}
          unit="%"
          note=""
          color="blue"
          delta=""
          trend="down"
        />
        <Metric
          icon={<Activity size={17} />}
          label="Motion intensity"
          value={latest?.sensors.motionIntensity?.toFixed(2) ?? '—'}
          unit={latest?.motionUnit ?? ''}
          note=""
          color="green"
          delta=""
          trend="up"
        />
        <Metric
          icon={<Thermometer size={17} />}
          label="Neck surface temperature"
          value={latest?.sensors.neckTemperatureC?.toFixed(1) ?? '—'}
          unit="°C"
          note="Surface reading"
          color="teal"
          delta=""
          trend={online ? 'up' : 'down'}
        />
      </div>
      <section className="card admin-card">
        <div className="card-heading">
          <div>
            <span className="section-kicker">CLOUD ANALYSIS</span>
            <h2>{latestPrediction?.pattern?.replace(/_/g, ' ') ?? 'Awaiting complete history'}</h2>
          </div>
          <button className="button button-quiet" disabled={predicting} onClick={evaluate}>
            {predicting ? 'Analyzing…' : 'Refresh analysis'}
          </button>
        </div>
        {latestPrediction ? (
          <p>
            Hour ending {new Date(latestPrediction.windowEnd!).toLocaleString()} · Pattern score{' '}
            {Math.round((latestPrediction.scores?.[latestPrediction.pattern!] ?? 0) * 100)}% ·
            Experimental
          </p>
        ) : (
          <p>
            {predictions[0]?.reason ??
              'Two hours of complete sensor and behavior coverage are needed.'}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <p>
          Latest behavior: <strong>{latest?.behavior ?? 'Unavailable'}</strong>
        </p>
        <details>
          <summary>Data source and model details</summary>
          <p>
            Telemetry: {generated ? 'Generated synthetic scenarios' : 'Collar device reports'}.
            Behavior source: {latest?.behaviorModelVersion ?? 'Unavailable'}.
          </p>
          <p>
            Cloud model: {latestPrediction?.modelVersion ?? 'Pending'} · Training data:{' '}
            {latestPrediction?.trainingDataOrigin ?? 'Unavailable'}. Model scores are not calibrated
            clinical probabilities.
          </p>
          <p>
            Device clock: {latest?.timeValid ? 'Synchronized' : 'Unverified'} · Wi-Fi:{' '}
            {latest?.device.wifiRssiDbm ?? 'Unavailable'} dBm.
          </p>
        </details>
      </section>
      {history.length > 0 && (
        <section className="card chart-card">
          <div className="card-heading">
            <h2>Hourly temperature trends</h2>
            <span className="section-kicker">Ambient and neck surface · °C</span>
          </div>
          <div className="activity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <CartesianGrid strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="time" />
                <YAxis domain={['auto', 'auto']} />
                <Tooltip />
                <Area
                  dataKey="ambient"
                  name="Ambient °C"
                  stroke="#4c9b82"
                  fill="#4c9b82"
                  fillOpacity={0.12}
                />
                <Area dataKey="neck" name="Neck surface °C" stroke="#d8a855" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      {history.length > 0 && (
        <section className="card chart-card">
          <div className="card-heading">
            <h2>Behavior history</h2>
            <span className="section-kicker">Observed minutes per hour</span>
          </div>
          <div className="activity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <CartesianGrid strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="time" />
                <YAxis domain={[0, 60]} />
                <Tooltip />
                <Area
                  dataKey="resting"
                  name="Resting minutes"
                  stackId="behavior"
                  stroke="#bcc9c3"
                  fill="#bcc9c3"
                />
                <Area
                  dataKey="walking"
                  name="Walking minutes"
                  stackId="behavior"
                  stroke="#4c9b82"
                  fill="#4c9b82"
                />
                <Area
                  dataKey="eating"
                  name="Grazing minutes"
                  stackId="behavior"
                  stroke="#d8a855"
                  fill="#d8a855"
                />
                <Area
                  dataKey="ruminating"
                  name="Rumination proxy minutes"
                  stackId="behavior"
                  stroke="#6b8cab"
                  fill="#6b8cab"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      <div className="info-callout">
        <AlertCircle size={16} />
        <span>
          Experimental pattern signals support observation and are not veterinary diagnoses.
        </span>
      </div>
    </>
  )
}
