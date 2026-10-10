import { Activity, AlertCircle, Bell, Check, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { Alert } from '../types'

export function AlertsPage({
  alerts,
  onAlert,
}: {
  alerts: Alert[]
  onAlert: (id: string, status: Alert['status']) => void
}) {
  const [filter, setFilter] = useState('All alerts')
  const shown = alerts.filter(
    (alert) => filter === 'All alerts' || alert.status === filter.replace(' alerts', ''),
  )
  return (
    <>
      <div className="toolbar">
        <label className="select-wrap">
          <SlidersHorizontal size={14} />
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option>All alerts</option>
            <option>Open alerts</option>
            <option>Acknowledged alerts</option>
            <option>Resolved alerts</option>
          </select>
          <ChevronDown size={13} />
        </label>
        <span className="toolbar-count">{shown.length} incidents</span>
      </div>
      <section className="card content-card alerts-page-list">
        {shown.map((alert) => (
          <div className="alert-row alert-page-row" key={alert.id}>
            <div className={`alert-symbol alert-${alert.severity.toLowerCase()}`}>
              {alert.severity === 'High' ? (
                <AlertCircle size={16} />
              ) : alert.severity === 'Warning' ? (
                <Activity size={16} />
              ) : (
                <Check size={16} />
              )}
            </div>
            <div className="alert-copy">
              <div>
                <strong>{alert.title}</strong>
                <span className={`severity-text severity-${alert.severity.toLowerCase()}`}>
                  {alert.severity}
                </span>
                <span className="alert-time">{alert.time}</span>
              </div>
              <p>
                {alert.cow} <b>·</b> {alert.detail}
              </p>
              <small>
                Research prototype <b>·</b> Delivery: dashboard only
              </small>
            </div>
            <span
              className={`status-pill ${alert.status === 'Open' ? 'pill-open' : alert.status === 'Resolved' ? 'pill-resolved' : 'pill-muted'}`}
            >
              {alert.status}
            </span>
            <div className="alert-actions">
              {alert.status === 'Open' && (
                <button
                  className="button button-quiet"
                  onClick={() => onAlert(alert.id, 'Acknowledged')}
                >
                  <Check size={14} /> Acknowledge
                </button>
              )}
              {alert.status !== 'Resolved' && (
                <button
                  className="button button-quiet"
                  onClick={() => onAlert(alert.id, 'Resolved')}
                >
                  Resolve
                </button>
              )}
            </div>
          </div>
        ))}
        {shown.length === 0 && (
          <div className="empty-state">
            <Bell size={22} />
            <strong>No alerts in this view</strong>
            <span>Incidents will appear here when available.</span>
          </div>
        )}
      </section>
      <div className="info-callout">
        <Bell size={16} />
        <span>
          Browser push requires Firebase Cloud Messaging and HTTPS setup. Email remains unavailable
          until a sender is verified and confirmed eligible.
        </span>
      </div>
    </>
  )
}
