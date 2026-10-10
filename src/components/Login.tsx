import { useState } from 'react'
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { Activity, HeartPulse, ShieldCheck } from 'lucide-react'
import { auth } from '../lib/firebase'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch {
      setError('Sign in failed. Check your email and password.')
    } finally {
      setBusy(false)
    }
  }
  const reset = async () => {
    if (!email.trim()) {
      setError('Enter your email first to request a reset link.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await sendPasswordResetEmail(auth, email.trim())
      setMessage('If this account exists, a reset link has been sent.')
    } catch {
      setError('Could not request a reset link. Try again shortly.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-screen">
      <div className="login-layout">
        <div className="login-story">
          <div className="login-brand">
            <span className="login-mark">✦</span> Cattle Check
          </div>
          <div className="login-story-body">
            <span className="section-kicker">SMART HERD MONITORING</span>
            <h1>
              Know your herd.
              <br />
              Act with confidence.
            </h1>
            <p>
              One workspace for cattle records, collar reports, alerts, and veterinary observations.
            </p>
            <div className="login-features">
              <span>
                <HeartPulse size={20} /> Herd records
              </span>
              <span>
                <Activity size={20} /> Device readings
              </span>
              <span>
                <ShieldCheck size={20} /> Role based access
              </span>
            </div>
          </div>
          <small>Research prototype · No veterinary diagnosis</small>
        </div>
        <form className="login-card" onSubmit={submit}>
          <span className="login-kicker">WELCOME BACK</span>
          <h2>Sign in to your farm</h2>
          <p>Use the account provided by your farm administrator.</p>
          <label>
            Email address
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@farm.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />
          </label>
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="login-success" role="status">
              {message}
            </p>
          )}
          <button type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <button type="button" className="login-reset" disabled={busy} onClick={reset}>
            Forgot password?
          </button>
          <div className="login-help">Need an account? Contact your farm administrator.</div>
        </form>
      </div>
    </main>
  )
}
