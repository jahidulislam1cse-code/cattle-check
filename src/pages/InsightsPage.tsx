import { Activity, Cloud, HeartPulse, ShieldCheck, Sun, Zap } from 'lucide-react'

export function InsightsPage() {
  return (
    <>
      <div className="research-banner">
        <div className="research-icon">
          <Zap size={19} />
        </div>
        <div>
          <strong>Experimental research indicators</strong>
          <span>
            These outputs are not validated clinical predictions and are not veterinary diagnoses.
          </span>
        </div>
        <span className="ml-status">
          <i /> Model unavailable
        </span>
      </div>
      <div className="insight-grid">
        <section className="card insight-card">
          <div className="insight-title">
            <span className="insight-icon heat">
              <Sun size={17} />
            </span>
            <span>
              <strong>Environmental heat stress</strong>
              <small>Ambient conditions · candidate sensors</small>
            </span>
            <span className="status-pill pill-muted">Insufficient data</span>
          </div>
          <div className="insight-empty">
            <Cloud size={22} />
            <strong>Sensor mapping pending</strong>
            <span>
              Ambient temperature and humidity sensors have not been verified on a collar.
            </span>
          </div>
          <div className="insight-foot">
            No score generated <span>·</span> No diagnosis
          </div>
        </section>
        <section className="card insight-card">
          <div className="insight-title">
            <span className="insight-icon anomaly">
              <Activity size={17} />
            </span>
            <span>
              <strong>Behavior anomaly</strong>
              <small>Compared with individual baseline</small>
            </span>
            <span className="status-pill pill-muted">Insufficient data</span>
          </div>
          <div className="insight-empty">
            <Activity size={22} />
            <strong>Baseline not established</strong>
            <span>
              More validated, cow-specific history is needed before comparing activity patterns.
            </span>
          </div>
          <div className="insight-foot">
            Not validated <span>·</span> No diagnosis
          </div>
        </section>
        <section className="card insight-card disabled-insight">
          <div className="insight-title">
            <span className="insight-icon health">
              <HeartPulse size={17} />
            </span>
            <span>
              <strong>SARA / ketosis risk</strong>
              <small>Clinical research models</small>
            </span>
            <span className="status-pill pill-disabled">Disabled</span>
          </div>
          <div className="insight-empty">
            <ShieldCheck size={22} />
            <strong>Compatible clinical data required</strong>
            <span>
              This indicator remains disabled until labels, provenance and collar feature mapping
              are reviewed.
            </span>
          </div>
          <div className="insight-foot">
            Feature gate closed <span>·</span> No diagnosis
          </div>
        </section>
      </div>
      <div className="research-note">
        <ShieldCheck size={17} />
        <div>
          <strong>For research only</strong>
          <p>
            Cattle Check does not diagnose disease. Consult a veterinarian for health concerns. No
            clinical model or dataset is connected for this farm.
          </p>
        </div>
      </div>
    </>
  )
}
