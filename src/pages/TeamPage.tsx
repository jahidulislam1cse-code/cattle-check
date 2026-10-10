import { useCallback, useEffect, useState } from 'react'
import { api, type StaffMember } from '../lib/api'
import type { Cow } from '../types'

export function TeamPage({ cattle }: { cattle: Cow[] }) {
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<'farmer' | 'veterinarian'>('farmer')
  const [assigned, setAssigned] = useState<string[]>([])
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(
    () => api<{ staff: StaffMember[] }>('/staff').then((data) => setStaff(data.staff)),
    [],
  )
  useEffect(() => {
    load().catch((error) => setError(error.message))
  }, [load])
  const toggle = (id: string) =>
    setAssigned((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setCredentials(null)
    try {
      const result = await api<StaffMember & { temporaryPassword: string }>('/staff', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          displayName: name.trim(),
          role,
          assignedCowIds: assigned,
        }),
      })
      setCredentials({ email: result.email, password: result.temporaryPassword })
      setEmail('')
      setName('')
      setAssigned([])
      await load()
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const save = async (
    member: StaffMember,
    patch: { assignedCowIds?: string[]; active?: boolean },
  ) => {
    setBusy(true)
    setError('')
    try {
      await api(`/staff/${member.uid}`, { method: 'PATCH', body: JSON.stringify(patch) })
      await load()
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="admin-grid">
      <section className="card admin-card">
        <h2>Create farm account</h2>
        <p>
          Assign only the cattle this person should access. Share the password securely; it is shown
          once.
        </p>
        <form onSubmit={create} className="admin-form">
          <label>
            Full name
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Role
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as 'farmer' | 'veterinarian')}
            >
              <option value="farmer">Farmer</option>
              <option value="veterinarian">Veterinarian</option>
            </select>
          </label>
          <fieldset>
            <legend>Assigned cattle</legend>
            <div className="check-grid">
              {cattle.map((cow) => (
                <label key={cow.id}>
                  <input
                    type="checkbox"
                    checked={assigned.includes(cow.id)}
                    onChange={() => toggle(cow.id)}
                  />{' '}
                  {cow.name} · {cow.tag}
                </label>
              ))}
            </div>
          </fieldset>
          <button className="button button-primary" disabled={busy}>
            Create account
          </button>
        </form>
        {credentials && (
          <div className="credential-box" role="status">
            <strong>Account created</strong>
            <p>{credentials.email}</p>
            <p>
              Temporary password: <code>{credentials.password}</code>
            </p>
            <p>Save it now. Ask the user to change it in Settings after signing in.</p>
            <button className="button button-quiet" onClick={() => setCredentials(null)}>
              Done
            </button>
          </div>
        )}
      </section>
      <section className="card admin-card">
        <h2>Farm team</h2>
        <p>Changes to access take effect on the next API request.</p>
        {staff.map((member) => (
          <StaffRow
            key={member.uid}
            member={member}
            cattle={cattle}
            busy={busy}
            onSave={(patch) => save(member, patch)}
          />
        ))}
      </section>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
    </div>
  )
}
function StaffRow({
  member,
  cattle,
  busy,
  onSave,
}: {
  member: StaffMember
  cattle: Cow[]
  busy: boolean
  onSave: (patch: { assignedCowIds?: string[]; active?: boolean }) => void
}) {
  const [assigned, setAssigned] = useState(member.assignedCowIds)
  useEffect(() => setAssigned(member.assignedCowIds), [member.assignedCowIds])
  return (
    <div className="staff-row">
      <div className="staff-head">
        <strong>{member.displayName}</strong>
        <span>{member.role}</span>
      </div>
      <small>{member.email}</small>
      {member.role !== 'admin' && (
        <>
          <div className="check-grid">
            {cattle.map((cow) => (
              <label key={cow.id}>
                <input
                  type="checkbox"
                  checked={assigned.includes(cow.id)}
                  onChange={() =>
                    setAssigned((current) =>
                      current.includes(cow.id)
                        ? current.filter((id) => id !== cow.id)
                        : [...current, cow.id],
                    )
                  }
                />{' '}
                {cow.name}
              </label>
            ))}
          </div>
          <div className="staff-actions">
            <button
              className="button button-quiet"
              disabled={
                busy ||
                JSON.stringify([...assigned].sort()) ===
                  JSON.stringify([...member.assignedCowIds].sort())
              }
              onClick={() => onSave({ assignedCowIds: assigned })}
            >
              Save assignments
            </button>
            <button
              className="button button-quiet"
              disabled={busy}
              onClick={() => onSave({ active: !member.active })}
            >
              {member.active ? 'Disable access' : 'Enable access'}
            </button>
          </div>
        </>
      )}
      <span className={`status-pill ${member.active ? 'pill-resolved' : 'pill-muted'}`}>
        {member.active ? 'Active' : 'Disabled'}
      </span>
    </div>
  )
}
