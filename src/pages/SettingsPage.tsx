import { Bell, ChevronDown, Settings, ShieldCheck } from 'lucide-react'
import type { Role } from '../types'

export function SettingsPage({
  role,
  dark,
  onDark,
  onReset,
}: {
  role: Role
  dark: boolean
  onDark: () => void
  onReset: () => void
}) {
  return (
    <div className="settings-layout">
      <div className="settings-tabs">
        <button className="settings-tab active">
          <Settings size={16} /> Preferences
        </button>
        <button className="settings-tab">
          <Bell size={16} /> Notifications
        </button>
        <button className="settings-tab">
          <ShieldCheck size={16} /> Farm access
        </button>
      </div>
      <section className="card settings-card">
        <span className="section-kicker">APPEARANCE</span>
        <h2>Display preferences</h2>
        <p>Choose how Cattle Check looks on this device.</p>
        <div className="setting-row">
          <span>
            <strong>Dark mode</strong>
            <small>Use a darker color palette for the dashboard.</small>
          </span>
          <button
            className={`toggle-switch ${dark ? 'on' : ''}`}
            role="switch"
            aria-checked={dark}
            onClick={onDark}
          >
            <i />
          </button>
        </div>
        <div className="setting-row">
          <span>
            <strong>Time zone</strong>
            <small>Used for displaying reading timestamps.</small>
          </span>
          <span className="setting-value">
            Asia/Dhaka <ChevronDown size={14} />
          </span>
        </div>
        <div className="setting-row">
          <span>
            <strong>Active demo role</strong>
            <small>Role selector for the prototype preview.</small>
          </span>
          <span className="setting-value">
            {role} <ChevronDown size={14} />
          </span>
        </div>
        <span className="section-kicker settings-subhead">NOTIFICATION CHANNELS</span>
        <div className="setting-row">
          <span>
            <strong>Dashboard alerts</strong>
            <small>Keep incident history visible in the dashboard.</small>
          </span>
          <span className="status-pill pill-resolved">Enabled</span>
        </div>
        <div className="setting-row">
          <span>
            <strong>Browser push</strong>
            <small>Requires Firebase FCM, HTTPS and user permission.</small>
          </span>
          <span className="status-pill pill-muted">Not configured</span>
        </div>
        <div className="setting-row">
          <span>
            <strong>Email</strong>
            <small>Available after a free verified sender is confirmed.</small>
          </span>
          <span className="status-pill pill-muted">Unavailable</span>
        </div>
        <div className="info-callout settings-callout">
          <ShieldCheck size={16} />
          <span>
            Demo records are saved in this browser. Cloud accounts and notifications are
            unavailable.
          </span>
        </div>
        <button className="button button-quiet" onClick={onReset}>
          Reset demo data
        </button>
      </section>
    </div>
  )
}
