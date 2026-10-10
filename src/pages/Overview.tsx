import type { LatestState } from '../lib/api'
import { freshness } from '../utils/freshness'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  MoreHorizontal,
  Plus,
  Sun,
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
import { behaviorGradient, behaviorMix } from '../utils/behavior'
import type { Alert, Cow, Telemetry, Page } from '../types'
import { Metric } from '../components/Metric'
import { CowGlyph } from '../components/CowGlyph'
import { ChartTooltip } from '../components/ChartTooltip'
import { scaleSeries } from '../utils/scaleSeries'

export function Overview({
  cow,
  cattle,
  selectedCow,
  onSelectCow,
  range,
  onRange,
  alerts,
  telemetry,
  onPage,
  onExport,
  onAlert,
  online,
  latest,
  onOnline,
}: {
  cow: Cow
  cattle: Cow[]
  selectedCow: string
  onSelectCow: (id: string) => void
  range: string
  onRange: (value: string) => void
  alerts: Alert[]
  telemetry: Telemetry[]
  onPage: (page: Page) => void
  onExport: () => void
  onAlert: (id: string, status: Alert['status']) => void
  online: boolean
  latest: LatestState
  onOnline: () => void
}) {
  const behavior = latest?.behavior
    ? latest.behavior[0].toUpperCase() + latest.behavior.slice(1)
    : 'Unavailable'
  const lastSeen = freshness(latest?.collectedAt ?? null)
  const reading = telemetry[telemetry.length - 1]
  return (
    <>
      <div className={`connection-banner ${online ? '' : 'banner-stale'}`}>
        <div className="connection-left">
          <span className={`connection-icon ${online ? '' : 'offline'}`}>
            {online ? <Cloud size={18} /> : <WifiOff size={18} />}
          </span>
          <div>
            <strong>{online ? 'Your herd is looking good' : 'Collar data is stale'}</strong>
            <span>
              {online
                ? 'All collars are reporting normally. Here’s your latest herd summary.'
                : `Last upload ${lastSeen} · retained readings are not current.`}
            </span>
          </div>
        </div>
        <button onClick={onOnline}>
          Refresh status <ArrowRight size={14} />
        </button>
      </div>
      <div className="overview-top-grid">
        <section className="card herd-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">HERD OVERVIEW</span>
              <h2>
                Your cattle <span className="count-pill">{cattle.length}</span>
              </h2>
            </div>
            <button className="text-link" onClick={() => onPage('Cattle')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          <div className="cow-list">
            {cattle.slice(0, 3).map((item, index) => (
              <button
                key={item.id}
                className={`cow-row ${selectedCow === item.id ? 'selected' : ''}`}
                onClick={() => onSelectCow(item.id)}
              >
                <div className={`cow-avatar cow-avatar-${index + 1}`}>
                  <CowGlyph />
                </div>
                <span className="cow-info">
                  <strong>{item.name}</strong>
                  <small>
                    {item.tag} <span>·</span> {item.breed}
                  </small>
                </span>
                <span className={`status-chip status-${item.status.toLowerCase()}`}>
                  <i />
                  {item.status}
                </span>
                <ChevronRight className="cow-chevron" size={16} />
              </button>
            ))}
          </div>
          <button className="add-cow-link" onClick={() => onPage('Cattle')}>
            <Plus size={15} /> View and manage cattle
          </button>
        </section>
        <section className="card behavior-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">CURRENT BEHAVIOR</span>
              <h2>
                {cow.name} {online && <span className="live-dot" />}
              </h2>
            </div>
            <button
              className="more-button"
              aria-label="More behavior details"
              onClick={() => onPage('Activity & Rumination')}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>
          <div className="behavior-main">
            <div className="behavior-illustration">
              <div className="behavior-ring ring-one" />
              <div className="behavior-ring ring-two" />
              <div className="behavior-center">
                <CowGlyph />
              </div>
              <span className="orbit-dot dot-one" />
              <span className="orbit-dot dot-two" />
              <span className="orbit-dot dot-three" />
            </div>
            <div className="behavior-copy">
              <div className="behavior-label">{behavior}</div>
              <div className="confidence">
                <span>Classifier confidence</span>
                <strong>—</strong>
              </div>
              <div className="confidence-track">
                <i style={{ width: '0%' }} />
              </div>
              <div className="behavior-note">
                <i /> Sample classifier <b>·</b> not validated
              </div>
            </div>
          </div>
          <div className="behavior-foot">
            <span>
              <span className="tiny-signal" /> Last upload · {lastSeen}
            </span>
            <button onClick={() => onPage('Activity & Rumination')}>
              View activity <ArrowRight size={14} />
            </button>
          </div>
        </section>
      </div>
      <section className="card metrics-card">
        <div className="card-heading metric-heading">
          <div>
            <span className="section-kicker">LATEST READINGS</span>
            <h2>
              {cow.name} <span className="reading-time">· last upload {lastSeen}</span>
            </h2>
          </div>
          <button className="subtle-action" onClick={() => onPage('Live Monitoring')}>
            <Activity size={15} /> Live monitoring <ArrowRight size={14} />
          </button>
        </div>
        <div className="metric-grid">
          <Metric
            icon={<Thermometer size={17} />}
            label="Ambient temperature"
            value={reading?.temperature?.toFixed(1) ?? '—'}
            unit="°C"
            note="BME280 candidate · sample"
            color="amber"
            delta="—"
            trend="up"
          />
          <Metric
            icon={<Cloud size={17} />}
            label="Relative humidity"
            value={reading?.humidity?.toString() ?? '—'}
            unit="%"
            note="BME280 candidate · sample"
            color="blue"
            delta="—"
            trend="down"
          />
          <Metric
            icon={<Activity size={17} />}
            label="Activity index"
            value={reading?.activity?.toString() ?? '—'}
            unit="/ 100"
            note="Derived from motion features"
            color="green"
            delta="—"
            trend="up"
          />
          <Metric
            icon={<Wifi size={17} />}
            label="Collar connection"
            value={online ? 'Online' : 'Stale'}
            unit=""
            note={`Last upload ${lastSeen}`}
            color={online ? 'teal' : 'amber'}
            delta={online ? 'Recent' : 'Stale'}
            trend={online ? 'up' : 'down'}
          />
        </div>
        <div className="measurement-note">
          <span className="note-mark">i</span>
          <span>
            Measurements shown are sample data. Neck temperature, heart rate and battery level are
            not available until validated sensors are installed.
          </span>
          <button onClick={() => onPage('Devices')}>
            Device details <ArrowRight size={13} />
          </button>
        </div>
      </section>
      <div className="analytics-row">
        <section className="card chart-card">
          <div className="card-heading chart-heading">
            <div>
              <span className="section-kicker">HERD ACTIVITY</span>
              <h2>Activity throughout the day</h2>
            </div>
            <div className="chart-tools">
              <label className="select-wrap">
                <CalendarDays size={14} />
                <select
                  value={range}
                  onChange={(event) => onRange(event.target.value)}
                  aria-label="Chart time range"
                >
                  <option>24 hours</option>
                </select>
                <ChevronDown size={13} />
              </label>
              <button
                className="icon-btn export-icon"
                aria-label="Export chart data"
                onClick={onExport}
              >
                <Download size={16} />
              </button>
            </div>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-green" /> Activity index
            </span>
            <span>
              <i className="legend-dash" /> Daily baseline
            </span>
          </div>
          <div className="activity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={range === '24 hours' ? telemetry : scaleSeries(range, telemetry)}
                margin={{ top: 7, right: 10, left: -19, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4b9b82" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#4b9b82" stopOpacity={0.015} />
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
                  name="Activity index"
                  stroke="#4c9b82"
                  strokeWidth={2.5}
                  fill="url(#activityFill)"
                  activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-foot">
            <span>
              <i className="tiny-signal" /> Sample telemetry · hourly rollup
            </span>
            <button onClick={() => onPage('Analytics')}>
              Explore analytics <ArrowRight size={14} />
            </button>
          </div>
        </section>
        <section className="card alerts-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">NEEDS YOUR ATTENTION</span>
              <h2>
                Recent alerts{' '}
                <span className="count-pill count-warn">
                  {alerts.filter((item) => item.status === 'Open').length}
                </span>
              </h2>
            </div>
            <button className="text-link" onClick={() => onPage('Alerts')}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          <div className="alert-list">
            {alerts.slice(0, 3).map((alert) => (
              <div className="alert-row" key={alert.id}>
                <div className={`alert-symbol alert-${alert.severity.toLowerCase()}`}>
                  {alert.severity === 'High' ? (
                    <AlertCircle size={15} />
                  ) : alert.severity === 'Warning' ? (
                    <Activity size={15} />
                  ) : (
                    <Check size={15} />
                  )}
                </div>
                <div className="alert-copy">
                  <div>
                    <strong>{alert.title}</strong>
                    <span className="alert-time">{alert.time}</span>
                  </div>
                  <p>
                    {alert.cow} <b>·</b> {alert.detail}
                  </p>
                </div>
                {alert.status === 'Open' && (
                  <button
                    className="alert-ack"
                    onClick={() => onAlert(alert.id, 'Acknowledged')}
                    aria-label={`Acknowledge ${alert.title}`}
                  >
                    <Check size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button className="alert-bottom-link" onClick={() => onPage('Alerts')}>
            Review all alerts <ArrowRight size={14} />
          </button>
        </section>
      </div>
      <div className="bottom-grid">
        <section className="card environment-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">ENVIRONMENTAL CONDITIONS</span>
              <h2>Farm conditions</h2>
            </div>
            <button
              className="more-button"
              aria-label="More environment details"
              onClick={() => onPage('Analytics')}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>
          <div className="environment-main">
            <div className="weather-icon">
              <Sun size={28} />
            </div>
            <div>
              <strong>Warm & humid</strong>
              <span>Sample readings from candidate sensors</span>
            </div>
            <div className="environment-values">
              <div>
                <Thermometer size={15} />
                <strong>{reading?.temperature?.toFixed(1) ?? '—'}°</strong>
                <small>Ambient</small>
              </div>
              <div>
                <Cloud size={15} />
                <strong>{reading?.humidity ?? '—'}%</strong>
                <small>Humidity</small>
              </div>
            </div>
          </div>
          <div className="environment-foot">
            <span>
              <span className="sample-tag">SAMPLE</span> Not a heat-stress diagnosis
            </span>
            <button onClick={() => onPage('ML Insights')}>
              Learn about indicators <ArrowRight size={13} />
            </button>
          </div>
        </section>
        <section className="card behavior-breakdown">
          <div className="card-heading">
            <div>
              <span className="section-kicker">BEHAVIOR DISTRIBUTION</span>
              <h2>Today’s activity mix</h2>
            </div>
            <button
              className="more-button"
              aria-label="View activity details"
              onClick={() => onPage('Activity & Rumination')}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>
          <div className="mix-content">
            <div className="donut-wrap">
              <div
                className="donut"
                style={{ background: behaviorGradient(behaviorMix(telemetry)) }}
              />
              <div className="donut-center">
                <strong>
                  24<span>h</span>
                </strong>
                <small>sample</small>
              </div>
            </div>
            <div className="mix-legend">
              {behaviorMix(telemetry).map((item) => (
                <div key={item.label}>
                  <span>
                    <i style={{ background: item.color }} />
                    {item.label}
                  </span>
                  <strong>
                    {item.value}
                    <small>%</small>
                  </strong>
                </div>
              ))}
            </div>
          </div>
          <div className="unvalidated-note">
            <AlertCircle size={14} /> Behavior classes are unvalidated sample data
          </div>
        </section>
      </div>
    </>
  )
}
