import { ArrowRight, Bell, HeartPulse, Wifi, WifiOff } from 'lucide-react'
import type { LatestState } from '../lib/api'
import type { Alert, Cow, Page } from '../types'
import { freshness } from '../utils/freshness'
import { CowGlyph } from '../components/CowGlyph'

export function Overview({
  cattle,
  selectedCow,
  onSelectCow,
  alerts,
  onPage,
  online,
  latest,
  onOnline,
}: {
  cattle: Cow[]
  selectedCow: string
  onSelectCow: (id: string) => void
  alerts: Alert[]
  onPage: (page: Page) => void
  online: boolean
  latest: LatestState
  onOnline: () => void
}) {
  const cow = cattle.find((item) => item.id === selectedCow) ?? cattle[0]
  const open = alerts.filter((item) => item.status === 'Open')
  return (
    <>
      <div className={`connection-banner ${online ? '' : 'banner-stale'}`}>
        <div className="connection-left">
          <span className={`connection-icon ${online ? '' : 'offline'}`}>
            {online ? <Wifi size={18} /> : <WifiOff size={18} />}
          </span>
          <div>
            <strong>{online ? `${cow.name} reported recently` : 'No recent collar report'}</strong>
            <span>
              {latest
                ? `Last upload ${freshness(latest.collectedAt)}`
                : 'Register a collar to receive live reports.'}
            </span>
          </div>
        </div>
        <button onClick={onOnline}>
          Refresh status <ArrowRight size={14} />
        </button>
      </div>
      <div className="overview-summary">
        <button className="card summary-card" onClick={() => onPage('Cattle')}>
          <HeartPulse size={21} />
          <span>Farm cattle</span>
          <strong>{cattle.length}</strong>
          <small>
            View records <ArrowRight size={13} />
          </small>
        </button>
        <button className="card summary-card" onClick={() => onPage('Alerts')}>
          <Bell size={21} />
          <span>Open alerts</span>
          <strong>{open.length}</strong>
          <small>
            Review alerts <ArrowRight size={13} />
          </small>
        </button>
        <button className="card summary-card" onClick={() => onPage('Live Monitoring')}>
          <Wifi size={21} />
          <span>Selected collar</span>
          <strong className="summary-text">{cow.collar || 'Unassigned'}</strong>
          <small>
            View readings <ArrowRight size={13} />
          </small>
        </button>
      </div>
      <div className="overview-columns">
        <section className="card admin-card">
          <div className="card-heading">
            <h2>Your cattle</h2>
            <button className="text-link" onClick={() => onPage('Cattle')}>
              View all <ArrowRight size={14} />
            </button>
          </div>
          <div className="cow-list">
            {cattle.slice(0, 5).map((item, index) => (
              <button
                className={`cow-row ${selectedCow === item.id ? 'selected' : ''}`}
                key={item.id}
                onClick={() => {
                  onSelectCow(item.id)
                  onPage('Live Monitoring')
                }}
              >
                <div className={`cow-avatar cow-avatar-${(index % 3) + 1}`}>
                  <CowGlyph />
                </div>
                <span className="cow-info">
                  <strong>{item.name}</strong>
                  <small>
                    {item.tag} · {item.breed}
                  </small>
                </span>
                <span className={`status-chip status-${item.status.toLowerCase()}`}>
                  {item.status}
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="card admin-card">
          <div className="card-heading">
            <h2>Recent alerts</h2>
            <button className="text-link" onClick={() => onPage('Alerts')}>
              View all <ArrowRight size={14} />
            </button>
          </div>
          {alerts.slice(0, 5).map((item) => (
            <div className="overview-alert" key={item.id}>
              <strong>{item.title}</strong>
              <span>
                {item.cow} · {item.status}
              </span>
            </div>
          ))}
          {alerts.length === 0 && <p>No alerts for your cattle.</p>}
        </section>
      </div>
    </>
  )
}
