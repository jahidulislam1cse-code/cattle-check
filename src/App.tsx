import { useCallback, useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './lib/firebase'
import { api, type Workspace } from './lib/api'
import { Login } from './components/Login'
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileText,
  HeartPulse,
  Menu,
  Moon,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react'
import { navGroups } from './navigation'
import {
  Overview,
  CattlePage,
  MonitoringPage,
  ActivityPage,
  InsightsPage,
  AnalyticsPage,
  AlertsPage,
  NotesPage,
  DevicesPage,
  SettingsPage,
} from './pages'
import type { Alert, Page, Role } from './types'

function App() {
  const [page, setPage] = useState<Page>('Overview')
  const [authUser, setAuthUser] = useState<User | null | undefined>(undefined)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [loadError, setLoadError] = useState('')
  const [selectedCow, setSelectedCow] = useState('')
  const [search, setSearch] = useState('')
  const [range, setRange] = useState('24 hours')
  const [dark, setDark] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [modal, setModal] = useState<'cow' | 'notes' | null>(null)
  const [toast, setToast] = useState('')
  const [cowName, setCowName] = useState('')

  const refresh = useCallback(async () => {
    const data = await api<Workspace>('/workspace')
    setWorkspace(data)
    setSelectedCow((current) =>
      data.cattle.some((cow) => cow.id === current) ? current : (data.cattle[0]?.id ?? ''),
    )
    setLoadError('')
  }, [])
  useEffect(
    () =>
      onAuthStateChanged(auth, (user) => {
        setAuthUser(user)
        if (!user) {
          setWorkspace(null)
          setSelectedCow('')
        }
      }),
    [],
  )
  useEffect(() => {
    if (!authUser) return
    refresh().catch(() =>
      setLoadError('Could not load your farm workspace. Check your membership and API connection.'),
    )
    const timer = window.setInterval(
      () => refresh().catch(() => setLoadError('Could not refresh farm data.')),
      120_000,
    )
    return () => window.clearInterval(timer)
  }, [authUser, refresh])

  const cattle = workspace?.cattle ?? []
  const alerts = (workspace?.alerts ?? []).map((item) => ({
    ...item,
    time: item.time
      ? new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Dhaka',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(item.time))
      : 'Unknown time',
  }))
  const notes = (workspace?.notes ?? []).map((note) => ({
    ...note,
    date: note.date
      ? new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Dhaka',
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(note.date))
      : 'Unknown date',
  }))
  const cow = cattle.find((item) => item.id === selectedCow) ?? cattle[0]
  const telemetry = workspace?.telemetryByCow[cow?.id] ?? []
  const latest = workspace?.latestByCow[cow?.id] ?? null
  const online = latest?.online ?? false
  const role: Role =
    workspace?.user.role === 'farmer'
      ? 'Farmer'
      : workspace?.user.role === 'veterinarian'
        ? 'Veterinarian'
        : 'Admin'
  const displayName = workspace?.user.displayName ?? authUser?.email ?? ''
  const initials = displayName
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
  const visibleCattle = useMemo(
    () =>
      cattle.filter(
        (item) =>
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.tag.toLowerCase().includes(search.toLowerCase()),
      ),
    [cattle, search],
  )

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2800)
  }
  const downloadCsv = () => {
    const rows = [
      ['time', 'ambient_temperature_c', 'activity_index', 'relative_humidity_percent'],
      ...telemetry.map((entry) => [
        entry.time,
        entry.temperature ?? '',
        entry.activity,
        entry.humidity ?? '',
      ]),
    ]
    const blob = new Blob([rows.map((row) => row.join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cattle-check-${cow?.tag ?? 'data'}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }
  const updateAlert = async (id: string, status: Alert['status']) => {
    const alert = alerts.find((item) => item.id === id)
    if (!alert) return
    try {
      await api(`/cattle/${alert.cowId}/alerts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: status.toLowerCase() }),
      })
      await refresh()
      notify('Alert updated')
    } catch {
      notify('Could not update alert')
    }
  }
  const addCow = async () => {
    const name = cowName.trim()
    if (!name || role !== 'Admin') return
    try {
      await api('/cattle', { method: 'POST', body: JSON.stringify({ name }) })
      await refresh()
      setCowName('')
      setModal(null)
      notify('Cattle record added')
    } catch {
      notify('Could not add cattle')
    }
  }
  const saveNote = async () => {
    const text = cowName.trim()
    if (!text || !cow || role === 'Farmer') return
    try {
      await api(`/cattle/${cow.id}/notes`, { method: 'POST', body: JSON.stringify({ text }) })
      await refresh()
      setCowName('')
      setModal(null)
      notify('Note saved')
    } catch {
      notify('Could not save note')
    }
  }

  if (authUser === undefined) return <div className="app-loading">Checking sign-in…</div>
  if (!authUser) return <Login />
  if (!workspace || !cow)
    return (
      <div className="app-loading">
        {loadError || 'Loading farm workspace…'}
        {loadError && <button onClick={() => signOut(auth)}>Sign out</button>}
      </div>
    )

  return (
    <div className={`app-shell ${dark ? 'theme-dark' : ''}`}>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <span />
          </div>
          <div>
            <strong>Cattle Check</strong>
            <small>SMART HERD MONITORING</small>
          </div>
          <button
            className="icon-btn mobile-close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <button className="farm-select" onClick={() => notify(workspace.farm.name)}>
          <span className="farm-icon">U</span>
          <span>
            <strong>{workspace.farm.name}</strong>
            <small>Dhaka, Bangladesh</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map(({ name, icon: Icon }) => (
                <button
                  key={name}
                  className={`nav-item ${page === name ? 'active' : ''}`}
                  onClick={() => {
                    setPage(name)
                    setMenuOpen(false)
                  }}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{name}</span>
                  {name === 'Alerts' && (
                    <i className="nav-count">
                      {alerts.filter((item) => item.status === 'Open').length}
                    </i>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon">
              <CircleHelp size={16} />
            </div>
            <strong>Need a hand?</strong>
            <span>Visit the setup guide for help with your collars.</span>
            <button onClick={() => notify('Setup guide is included in README.md')}>
              Open guide <ArrowRight size={14} />
            </button>
          </div>
          <div className="user-profile">
            <div className="avatar">{initials}</div>
            <div className="user-meta">
              <strong>{displayName}</strong>
              <small>{role}</small>
            </div>
            <button className="icon-btn" aria-label="Sign out" onClick={() => signOut(auth)}>
              <MoreHorizontal size={19} />
            </button>
          </div>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{page}</strong>
          </div>
          <div className="top-actions">
            <span className="demo-badge">
              <i /> {workspace.farm.demo ? 'Sample farm' : 'Connected'}
            </span>
            <button
              className="icon-btn theme-toggle"
              aria-label="Toggle theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="icon-btn notification-btn"
              aria-label="Notifications"
              onClick={() => setPage('Alerts')}
            >
              <Bell size={18} />
              <i />
            </button>
            <div className="top-divider" />
            <div className="top-user">
              <div className="avatar avatar-small">{initials}</div>
              <ChevronDown size={14} />
            </div>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="eyebrow-line" />{' '}
                {new Intl.DateTimeFormat('en-US', {
                  timeZone: 'Asia/Dhaka',
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })
                  .format(new Date())
                  .toUpperCase()}
              </div>
              <h1>{page === 'Overview' ? `Welcome, ${displayName.split(' ')[0]}` : page}</h1>
              <p>
                {page === 'Overview'
                  ? 'Here’s what’s happening with your herd today.'
                  : pageDescription(page)}
              </p>
            </div>
            <div className="heading-actions">
              <span className="role-picker">
                <ShieldCheck size={15} />
                {role}
              </span>
              {role === 'Admin' && (
                <button
                  className="button button-primary"
                  onClick={() =>
                    role === 'Admin'
                      ? setModal('cow')
                      : notify('Only administrators can register cattle')
                  }
                >
                  <Plus size={16} /> Add cattle
                </button>
              )}
            </div>
          </div>
          {page === 'Overview' && (
            <Overview
              cow={cow}
              cattle={cattle}
              selectedCow={selectedCow}
              onSelectCow={setSelectedCow}
              range={range}
              onRange={setRange}
              alerts={alerts}
              telemetry={telemetry}
              onPage={setPage}
              onExport={downloadCsv}
              onAlert={updateAlert}
              online={online}
              latest={latest}
              onOnline={() => refresh().catch(() => notify('Could not refresh status'))}
            />
          )}
          {page === 'Cattle' && (
            <CattlePage
              cattle={visibleCattle}
              search={search}
              onSearch={setSearch}
              onSelect={(id) => {
                setSelectedCow(id)
                setPage('Live Monitoring')
              }}
              canAdd={role === 'Admin'}
              onAdd={() =>
                role === 'Admin'
                  ? setModal('cow')
                  : notify('Only administrators can register cattle')
              }
            />
          )}
          {page === 'Live Monitoring' && (
            <MonitoringPage
              cow={cow}
              telemetry={telemetry}
              range={range}
              onRange={setRange}
              online={online}
              latest={latest}
              onOnline={() => refresh().catch(() => notify('Could not refresh status'))}
              onExport={downloadCsv}
            />
          )}
          {page === 'Activity & Rumination' && <ActivityPage cow={cow} telemetry={telemetry} />}
          {page === 'ML Insights' && <InsightsPage />}
          {page === 'Analytics' && (
            <AnalyticsPage
              cow={cow}
              telemetry={telemetry}
              range={range}
              onRange={setRange}
              onExport={downloadCsv}
            />
          )}
          {page === 'Alerts' && <AlertsPage alerts={alerts} onAlert={updateAlert} />}
          {page === 'Veterinary Notes' && (
            <NotesPage
              role={role}
              notes={notes}

              onAdd={() => setModal('notes')}
            />
          )}
          {page === 'Devices' && (
            <DevicesPage
              cattle={cattle}
              latestByCow={workspace.latestByCow}
              onRefresh={() => refresh().catch(() => notify('Could not refresh status'))}
            />
          )}
          {page === 'Settings' && (
            <SettingsPage
              role={role}
              dark={dark}
              onDark={() => setDark(!dark)}
              onReset={() => signOut(auth)}
            />
          )}
          <footer className="page-footer">
            <span>
              <i className="footer-dot" /> Research prototype <span className="footer-sep">·</span>{' '}
              No veterinary diagnosis
            </span>
            <span>
              Data refreshes when a collar uploads <span className="footer-sep">·</span>{' '}
              <button onClick={() => notify('Farm data is loaded from Firestore')}>
                Data status
              </button>
            </span>
          </footer>
        </div>
      </main>
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null)
          }}
        >
          <section
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="modal-top">
              <div className="modal-icon">
                {modal === 'cow' ? <HeartPulse size={19} /> : <FileText size={19} />}
              </div>
              <button className="icon-btn" aria-label="Close dialog" onClick={() => setModal(null)}>
                <X size={18} />
              </button>
            </div>
            <h2 id="modal-title">
              {modal === 'cow' ? 'Add cattle record' : 'Add veterinary note'}
            </h2>
            <p>
              {modal === 'cow'
                ? 'Register a cattle record for this farm.'
                : 'Notes are saved to this farm in Firestore.'}
            </p>
            <label className="field-label">
              {modal === 'cow' ? 'Cattle name' : 'Observation'}
              <input
                autoFocus
                value={cowName}
                onChange={(event) => setCowName(event.target.value)}
                placeholder={modal === 'cow' ? 'e.g. Buttercup' : 'Enter a brief observation'}
                onKeyDown={(event) =>
                  event.key === 'Enter' && (modal === 'cow' ? addCow() : saveNote())
                }
              />
            </label>
            <div className="modal-actions">
              <button className="button button-quiet" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button
                className="button button-primary"
                onClick={() => (modal === 'cow' ? addCow() : saveNote())}
              >
                {modal === 'cow' ? 'Add record' : 'Save note'}
              </button>
            </div>
          </section>
        </div>
      )}
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  )
}

function pageDescription(page: Page) {
  return (
    {
      Cattle: 'Manage herd profiles and collar assignments.',
      'Live Monitoring': 'Review recent measurements and device freshness.',
      'Activity & Rumination': 'Explore embedded behavior classifications.',
      'ML Insights': 'Experimental indicators with clear data quality context.',
      Analytics: 'Explore trends and export selected sample data.',
      Alerts: 'Review incidents and their resolution status.',
      'Veterinary Notes': 'Keep authorized observations with each animal record.',
      Devices: 'Monitor collar assignments and connection health.',
      Settings: 'Manage your workspace preferences.',
    } as Record<Page, string>
  )[page]
}

export default App
