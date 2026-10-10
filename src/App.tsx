import { useEffect, useMemo, useState } from 'react'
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
import { sampleAlerts, sampleCattle, sampleTelemetry } from './data/demo'
import { freshDemoState, loadDemoState, saveDemoState } from './store/demoDb'
import type { DemoNote, DemoState } from './store/demoDb'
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
import type { Alert, Cow, Page, Role, Telemetry } from './types'

function App() {
  const [page, setPage] = useState<Page>('Overview')
  const [role, setRole] = useState<Role>('Admin')
  const [selectedCow, setSelectedCow] = useState('cow-001')
  const [search, setSearch] = useState('')
  const [range, setRange] = useState('24 hours')
  const [alerts, setAlerts] = useState<Alert[]>(sampleAlerts)
  const [telemetry, setTelemetry] = useState<Telemetry[]>(sampleTelemetry)
  const [notes, setNotes] = useState<DemoNote[]>(freshDemoState().notes)
  const [dark, setDark] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [modal, setModal] = useState<'cow' | 'notes' | null>(null)
  const [cattle, setCattle] = useState<Cow[]>(sampleCattle)
  const [toast, setToast] = useState('')
  const [online, setOnline] = useState(true)
  const [cowName, setCowName] = useState('')
  const [databaseReady, setDatabaseReady] = useState(false)
  const cow = cattle.find((item) => item.id === selectedCow) ?? cattle[0]
  const visibleCattle = useMemo(
    () =>
      cattle.filter(
        (item) =>
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.tag.toLowerCase().includes(search.toLowerCase()),
      ),
    [cattle, search],
  )

  useEffect(() => {
    let active = true
    loadDemoState()
      .then((state) => {
        if (!active) return
        setCattle(state.cattle)
        setAlerts(state.alerts)
        setTelemetry(state.telemetry)
        setNotes(state.notes)
        setSelectedCow(state.selectedCow)
        setRole(state.role)
        setDark(state.dark)
        setOnline(state.online)
        setDatabaseReady(true)
      })
      .catch(() => {
        if (active) setToast('Browser storage is unavailable; demo changes will reset')
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!databaseReady) return
    const state: DemoState = { cattle, alerts, telemetry, notes, selectedCow, role, dark, online }
    saveDemoState(state).catch(() => setToast('Could not save demo changes'))
  }, [databaseReady, cattle, alerts, telemetry, notes, selectedCow, role, dark, online])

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
    link.download = `cattle-check-${cow?.tag ?? 'sample'}-sample.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify('Sample telemetry CSV downloaded')
  }
  const updateAlert = (id: string, status: Alert['status']) =>
    setAlerts((current) => current.map((item) => (item.id === id ? { ...item, status } : item)))
  const addCow = () => {
    const name = cowName.trim()
    if (!name) return
    const id = `cow-${Date.now()}`
    const added: Cow = {
      id,
      name,
      tag: `DEMO-${String(cattle.length + 1).padStart(3, '0')}`,
      breed: 'Not specified',
      age: 'Not specified',
      collar: 'Unassigned',
      status: 'Monitoring',
    }
    setCattle((current) => [...current, added])
    setSelectedCow(id)
    setCowName('')
    setModal(null)
    notify('Demo cattle record added')
  }

  const saveNote = () => {
    const text = cowName.trim()
    if (!text) return
    const date = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date())
    setNotes((current) => [
      {
        id: `note-${Date.now()}`,
        cow: cow.name,
        date,
        author: `Demo ${role}`,
        text,
        kind: 'Observation',
      },
      ...current,
    ])
    setCowName('')
    setModal(null)
    notify('Demo note saved in this browser')
  }

  const resetDemo = () => {
    const seed = freshDemoState()
    setCattle(seed.cattle)
    setAlerts(seed.alerts)
    setTelemetry(seed.telemetry)
    setNotes(seed.notes)
    setSelectedCow(seed.selectedCow)
    setRole(seed.role)
    setDark(seed.dark)
    setOnline(seed.online)
    notify('Demo database reset')
  }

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
        <button className="farm-select" onClick={() => notify('ULAB Research Farm')}>
          <span className="farm-icon">U</span>
          <span>
            <strong>ULAB Research Farm</strong>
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
            <div className="avatar">AR</div>
            <div className="user-meta">
              <strong>Alex Rahman</strong>
              <small>Farm administrator</small>
            </div>
            <button
              className="icon-btn"
              aria-label="User menu"
              onClick={() => notify('Signed in as demo administrator')}
            >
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
              <i /> Demo data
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
              <div className="avatar avatar-small">AR</div>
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
              <h1>{page === 'Overview' ? 'Good morning, Alex' : page}</h1>
              <p>
                {page === 'Overview'
                  ? 'Here’s what’s happening with your herd today.'
                  : pageDescription(page)}
              </p>
            </div>
            <div className="heading-actions">
              <label className="role-picker">
                <ShieldCheck size={15} />
                <select
                  value={role}
                  aria-label="Demo role"
                  onChange={(event) => setRole(event.target.value as Role)}
                >
                  <option>Admin</option>
                  <option>Farmer</option>
                  <option>Veterinarian</option>
                </select>
                <ChevronDown size={13} />
              </label>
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
              onOnline={() => setOnline(!online)}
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
              onOnline={() => setOnline(!online)}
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
              onRemove={(id) => setNotes((current) => current.filter((item) => item.id !== id))}
              onAdd={() => setModal('notes')}
            />
          )}
          {page === 'Devices' && (
            <DevicesPage online={online} onOnline={() => setOnline(!online)} />
          )}
          {page === 'Settings' && (
            <SettingsPage
              role={role}
              dark={dark}
              onDark={() => setDark(!dark)}
              onReset={resetDemo}
            />
          )}
          <footer className="page-footer">
            <span>
              <i className="footer-dot" /> Research prototype <span className="footer-sep">·</span>{' '}
              No veterinary diagnosis
            </span>
            <span>
              Data refreshes when a collar uploads <span className="footer-sep">·</span>{' '}
              <button
                onClick={() =>
                  notify(
                    databaseReady
                      ? 'Sample data saved in this browser'
                      : 'Local demo database unavailable',
                  )
                }
              >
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
                ? 'Create a demo record for the selected research farm.'
                : 'Notes are saved locally in this demo. Connect Firebase for secure shared records.'}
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
      Settings: 'Manage preferences for this demo workspace.',
    } as Record<Page, string>
  )[page]
}

export default App
