import { Activity, MoreHorizontal, Plus, ShieldCheck } from 'lucide-react'
import { Detail } from '../components/Detail'

export function DevicesPage({ online, onOnline }: { online: boolean; onOnline: () => void }) {
  return (
    <>
      <div className="toolbar">
        <span className="toolbar-count">1 registered demo collar</span>
        <button
          className="button button-primary"
          onClick={() =>
            window.alert(
              'Device provisioning requires Firebase Admin credentials and a configured backend.',
            )
          }
        >
          <Plus size={15} /> Register device
        </button>
      </div>
      <section className="card device-card">
        <div className="device-visual">
          <div className="device-rings">
            <div className="device-core">
              <Activity size={23} />
            </div>
          </div>
          <span className="device-online-dot" />
        </div>
        <div className="device-main">
          <div className="device-title">
            <div>
              <span className="section-kicker">XIAO ESP32-S3 COLLAR</span>
              <h2>
                CC-001{' '}
                <span className={`status-chip ${online ? 'status-healthy' : 'status-attention'}`}>
                  <i />
                  {online ? 'Online' : 'Stale'}
                </span>
              </h2>
            </div>
            <button className="more-button" aria-label="Device options">
              <MoreHorizontal size={19} />
            </button>
          </div>
          <div className="device-assignment">
            <span>Assigned to</span>
            <strong>Daisy · ULAB-001</strong>
          </div>
          <div className="device-specs">
            <Detail label="Firmware" value="0.1.0 · sample" />
            <Detail label="Behavior model" value="Not installed" />
            <Detail label="Wi-Fi signal" value={online ? '−65 dBm · sample' : 'No recent report'} />
            <Detail label="Last upload" value={online ? '1 minute ago' : '8 minutes ago · stale'} />
          </div>
          <div className="device-footer">
            <span>
              <i className="sample-tag">DEMO DEVICE</i> No physical collar connected
            </span>
            <button className="button button-quiet" onClick={onOnline}>
              {online ? 'Simulate disconnect' : 'Reconnect demo'}
            </button>
          </div>
        </div>
      </section>
      <div className="info-callout">
        <ShieldCheck size={16} />
        <span>
          Production device credentials are provisioned server-side, stored as hashes, and never
          returned to the browser.
        </span>
      </div>
    </>
  )
}
