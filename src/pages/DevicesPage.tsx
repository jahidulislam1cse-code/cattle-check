import { useCallback, useEffect, useState } from 'react'
import { Activity, ShieldCheck } from 'lucide-react'
import type { Cow, Role } from '../types'
import { api, type LatestState, type RegisteredDevice } from '../lib/api'
import { freshness } from '../utils/freshness'

export function DevicesPage({
  cattle,
  latestByCow,
  role,
  onRefresh,
}: {
  cattle: Cow[]
  latestByCow: Record<string, LatestState>
  role: Role
  onRefresh: () => void
}) {
  const [devices, setDevices] = useState<RegisteredDevice[]>([])
  const [cowId, setCowId] = useState('')
  const [label, setLabel] = useState('')
  const [credential, setCredential] = useState<{ id: string; value: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    () => api<{ devices: RegisteredDevice[] }>('/devices').then((data) => setDevices(data.devices)),
    [],
  )
  useEffect(() => {
    load().catch((error) => setError(error.message))
  }, [load])
  const register = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setCredential(null)
    try {
      const result = await api<RegisteredDevice & { credential: string }>('/devices', {
        method: 'POST',
        body: JSON.stringify({ cowId, label: label.trim() }),
      })
      setCredential({ id: result.id, value: result.credential })
      setCowId('')
      setLabel('')
      await load()
      onRefresh()
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const revoke = async (id: string) => {
    if (!window.confirm(`Revoke ${id}? Future uploads with its credential will be rejected.`))
      return
    setBusy(true)
    setError('')
    try {
      await api(`/devices/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'revoked' }) })
      await load()
      onRefresh()
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const available = cattle.filter(
    (cow) => !devices.some((device) => device.cowId === cow.id && device.status === 'active'),
  )
  return (
    <div className="admin-grid">
      {role === 'Admin' && (
        <section className="card admin-card">
          <h2>Register collar</h2>
          <p>
            Assign one collar to one cattle record. Save the device credential during setup; it
            appears once.
          </p>
          <form className="admin-form" onSubmit={register}>
            <label>
              Device label
              <input
                required
                minLength={2}
                maxLength={80}
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="e.g. Barn collar 01"
              />
            </label>
            <label>
              Cattle
              <select required value={cowId} onChange={(event) => setCowId(event.target.value)}>
                <option value="">Select cattle</option>
                {available.map((cow) => (
                  <option key={cow.id} value={cow.id}>
                    {cow.name} · {cow.tag}
                  </option>
                ))}
              </select>
            </label>
            <button className="button button-primary" disabled={busy || !available.length}>
              Register device
            </button>
          </form>
          {credential && (
            <div className="credential-box" role="status">
              <strong>Device registered: {credential.id}</strong>
              <p>
                API credential: <code>{credential.value}</code>
              </p>
              <p>Save this credential now. It cannot be viewed again.</p>
              <button className="button button-quiet" onClick={() => setCredential(null)}>
                Done
              </button>
            </div>
          )}
        </section>
      )}
      <section className="card admin-card">
        <div className="card-heading">
          <h2>Collars</h2>
          <button
            className="button button-quiet"
            onClick={() => {
              load().catch((error) => setError(error.message))
              onRefresh()
            }}
          >
            Refresh
          </button>
        </div>
        {devices.length === 0 && <p>No registered collars yet.</p>}
        {devices.map((device) => {
          const cow = cattle.find((item) => item.id === device.cowId)
          const latest = latestByCow[device.cowId]
          return (
            <div className="registered-device" key={device.id}>
              <div className="device-head">
                <Activity size={20} />
                <strong>{device.label}</strong>
                <span
                  className={`status-pill ${device.status === 'active' ? 'pill-resolved' : 'pill-muted'}`}
                >
                  {device.status}
                </span>
              </div>
              <p>
                {device.id} · {cow ? `${cow.name} (${cow.tag})` : device.cowId}
              </p>
              <small>
                Last upload: {freshness(device.lastSeenAt)} ·{' '}
                {latest?.online ? 'Reporting recently' : 'No recent report'}
              </small>
              {role === 'Admin' && device.status === 'active' && (
                <button
                  className="button button-quiet"
                  disabled={busy}
                  onClick={() => revoke(device.id)}
                >
                  Revoke device
                </button>
              )}
            </div>
          )
        })}
      </section>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <div className="info-callout">
        <ShieldCheck size={16} />
        <span>
          Previously seeded readings are sample data. Only authenticated device uploads count as
          recent reports.
        </span>
      </div>
    </div>
  )
}
