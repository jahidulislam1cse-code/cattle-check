import { useState } from 'react'
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth'
import { auth } from '../lib/firebase'
import { api } from '../lib/api'
import type { Role } from '../types'

export function SettingsPage({
  role,
  email,
  displayName,
  farm,
  dark,
  onDark,
  onProfileSaved,
}: {
  role: Role
  email: string
  displayName: string
  farm: string
  dark: boolean
  onDark: () => void
  onProfileSaved: () => void
}) {
  const [name, setName] = useState(displayName)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    setMessage('')
    try {
      await action()
      setMessage(success)
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const saveName = (event: React.FormEvent) => {
    event.preventDefault()
    run(async () => {
      await api('/me', { method: 'PATCH', body: JSON.stringify({ displayName: name.trim() }) })
      onProfileSaved()
    }, 'Name updated')
  }
  const changePassword = (event: React.FormEvent) => {
    event.preventDefault()
    run(async () => {
      const user = auth.currentUser
      if (!user || !user.email) throw new Error('Sign in required')
      await reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(user.email, currentPassword),
      )
      await updatePassword(user, newPassword)
      setCurrentPassword('')
      setNewPassword('')
    }, 'Password updated')
  }
  return (
    <div className="settings-stack">
      <section className="card admin-card">
        <h2>Profile and access</h2>
        <p>Your farm membership controls which records you can see.</p>
        <form className="admin-form" onSubmit={saveName}>
          <label>
            Display name
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button className="button button-primary" disabled={busy || name.trim() === displayName}>
            Save name
          </button>
        </form>
        <div className="setting-row">
          <span>
            <strong>Email</strong>
            <small>Sign-in address</small>
          </span>
          <span>{email}</span>
        </div>
        <div className="setting-row">
          <span>
            <strong>Farm</strong>
            <small>Current workspace</small>
          </span>
          <span>{farm}</span>
        </div>
        <div className="setting-row">
          <span>
            <strong>Role</strong>
            <small>Assigned by the farm administrator</small>
          </span>
          <span>{role}</span>
        </div>
      </section>
      <section className="card admin-card">
        <h2>Security</h2>
        <p>Change your password using your current password.</p>
        <form className="admin-form" onSubmit={changePassword}>
          <label>
            Current password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label>
            New password
            <input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>
          <button className="button button-primary" disabled={busy}>
            Change password
          </button>
        </form>
        <button
          className="button button-quiet"
          disabled={busy}
          onClick={() =>
            run(() => sendPasswordResetEmail(auth, email), 'Password reset email requested')
          }
        >
          Email a password reset link
        </button>
      </section>
      <section className="card admin-card">
        <h2>Preferences</h2>
        <div className="setting-row">
          <span>
            <strong>Dark mode</strong>
            <small>Saved on this device</small>
          </span>
          <button
            className={`toggle-switch ${dark ? 'on' : ''}`}
            role="switch"
            aria-label="Dark mode"
            aria-checked={dark}
            onClick={onDark}
          >
            <i />
          </button>
        </div>
        <div className="setting-row">
          <span>
            <strong>Time zone</strong>
            <small>Used for dashboard timestamps</small>
          </span>
          <span>Asia/Dhaka</span>
        </div>
        <button className="button button-quiet" onClick={() => signOut(auth)}>
          Sign out
        </button>
      </section>
      {message && (
        <p className="info-callout" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
