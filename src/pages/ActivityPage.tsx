import { AlertCircle } from 'lucide-react'
import { behaviorGradient, behaviorMix } from '../utils/behavior'
import type { Cow, Telemetry } from '../types'
import { Detail } from '../components/Detail'

export function ActivityPage({ cow, telemetry }: { cow: Cow; telemetry: Telemetry[] }) {
  return (
    <>
      <div className="info-callout">
        <AlertCircle size={16} />
        <span>
          <strong>Unvalidated behavior classes.</strong> Classifications below are sample data;
          rumination time is an estimate, not a direct sensor measurement.
        </span>
      </div>
      <div className="activity-page-grid">
        <section className="card behavior-breakdown">
          <div className="card-heading">
            <div>
              <span className="section-kicker">BEHAVIOR DISTRIBUTION</span>
              <h2>{cow.name} · sample day</h2>
            </div>
            <span className="sample-tag">SAMPLE</span>
          </div>
          <div className="mix-content large-mix">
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
            <AlertCircle size={14} /> Ruminating is included as an unvalidated research class
          </div>
        </section>
        <section className="card content-card">
          <span className="section-kicker">MODEL INFORMATION</span>
          <h2 className="content-title">Embedded classifier</h2>
          <div className="detail-list">
            <Detail label="Model version" value="behavior-v0.1 · illustrative" />
            <Detail label="Input" value="MPU6050 motion features" />
            <Detail label="Sampling" value="25–50 Hz planned" />
            <Detail label="On-device status" value="Not yet trained or validated" />
          </div>
        </section>
      </div>
      <section className="card content-card">
        <div className="card-heading">
          <div>
            <span className="section-kicker">RECENT CLASSIFICATIONS</span>
            <h2>Behavior timeline</h2>
          </div>
          <span className="sample-tag">SAMPLE DATA</span>
        </div>
        <div className="timeline-bars">
          {telemetry.slice(0, 12).map((point) => (
            <div key={point.time} title={`${point.time}: ${point.behavior ?? 'Unclassified'}`}>
              <i
                style={{
                  height: `${20 + point.activity * 0.62}%`,
                  background:
                    behaviorMix(telemetry).find(
                      (item) => item.label.toLowerCase() === point.behavior,
                    )?.color ?? '#9aa6ad',
                }}
              />
              <small>{point.time}</small>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
