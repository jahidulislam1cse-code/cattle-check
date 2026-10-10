import { Activity, ShieldCheck } from 'lucide-react'
import type { Cow } from '../types'
import type { LatestState } from '../lib/api'
import { freshness } from '../utils/freshness'
import { Detail } from '../components/Detail'

export function DevicesPage({
  cattle,
  latestByCow,
  onRefresh,
}: {
  cattle: Cow[]
  latestByCow: Record<string, LatestState>
  onRefresh: () => void
}) {
  return (
    <>
      <div className="toolbar">
        <span className="toolbar-count">{cattle.length} cattle records</span>
        <button className="button button-quiet" onClick={onRefresh}>
          Refresh status
        </button>
      </div>
      {cattle.map((cow) => {
        const latest = latestByCow[cow.id]
        const assigned = cow.collar && cow.collar !== 'Unassigned'
        return (
          <section className="card device-card" key={cow.id}>
            <div className="device-visual">
              <div className="device-rings">
                <div className="device-core">
                  <Activity size={23} />
                </div>
              </div>
            </div>
            <div className="device-main">
              <div className="device-title">
                <div>
                  <span className="section-kicker">COLLAR ASSIGNMENT</span>
                  <h2>
                    {cow.collar || 'Unassigned'}{' '}
                    <span className="status-chip status-attention">
                      {latest?.online ? 'Recent report' : 'No live report'}
                    </span>
                  </h2>
                </div>
              </div>
              <div className="device-assignment">
                <span>Assigned to</span>
                <strong>
                  {cow.name} · {cow.tag}
                </strong>
              </div>
              <div className="device-specs">
                <Detail
                  label="Assignment"
                  value={assigned ? 'Recorded in farm profile' : 'Unassigned'}
                />
                <Detail label="Last upload" value={freshness(latest?.collectedAt ?? null)} />
                <Detail
                  label="Source"
                  value={latest?.demo ? 'Seeded sample data' : latest ? 'Device upload' : 'No data'}
                />
              </div>
            </div>
          </section>
        )
      })}
      <div className="info-callout">
        <ShieldCheck size={16} />
        <span>
          Collar assignments are profile records. Seeded telemetry is sample data and does not
          indicate a physical device is connected.
        </span>
      </div>
    </>
  )
}
