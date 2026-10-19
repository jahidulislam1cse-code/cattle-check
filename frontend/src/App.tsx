import { useMemo, useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from './lib/firebase'
import { api } from './lib/api'
import { useFarmWorkspace } from './hooks/useFarmWorkspace'
import { Login } from './components/Login'
import { RecordDialog } from './components/RecordDialog'
import { WorkspaceLayout } from './components/WorkspaceLayout'
import { Check, Plus, ShieldCheck } from 'lucide-react'
import {
  Overview,
  CattlePage,
  MonitoringPage,
  AlertsPage,
  NotesPage,
  DevicesPage,
  SettingsPage,
  TeamPage,
} from './pages'
import type { Alert, Page, Role } from './types'

function App() {
  const [page, setPage] = useState<Page>('Overview')
  const { authUser, workspace, loadError, selectedCow, setSelectedCow, refresh } =
    useFarmWorkspace()
  const [search, setSearch] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('cattle-check-theme') === 'dark')
  const toggleDark = () =>
    setDark((current) => {
      localStorage.setItem('cattle-check-theme', current ? 'light' : 'dark')
      return !current
    })
  const [modal, setModal] = useState<'cow' | 'notes' | null>(null)
  const [toast, setToast] = useState('')
  const [cowName, setCowName] = useState('')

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
      ['time', 'ambient_temperature_c', 'motion_intensity', 'relative_humidity_percent'],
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
  if (!workspace)
    return (
      <div className="app-loading">
        {loadError || 'Loading farm workspace…'}
        {loadError && <button onClick={() => refresh().catch(() => {})}>Retry</button>}
        {loadError && <button onClick={() => signOut(auth)}>Sign out</button>}
      </div>
    )

  return (
    <WorkspaceLayout
      farm={workspace.farm.name}
      environment={workspace.farm.environment}
      page={page}
      onPage={setPage}
      role={role}
      displayName={displayName}
      openAlerts={alerts.filter((item) => item.status === 'Open').length}
      dark={dark}
      onDark={toggleDark}
    >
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
            {role === 'Admin' && page === 'Cattle' && (
              <button className="button button-primary" onClick={() => setModal('cow')}>
                <Plus size={16} /> Add cattle
              </button>
            )}
          </div>
        </div>
        {page === 'Overview' && cattle.length === 0 && (
          <div className="card admin-card">
            <h2>No cattle assigned</h2>
            <p>Ask your farm administrator to assign cattle to your account.</p>
          </div>
        )}
        {page === 'Overview' && cattle.length > 0 && (
          <Overview
            cattle={cattle}
            selectedCow={selectedCow}
            onSelectCow={setSelectedCow}
            alerts={alerts}
            onPage={setPage}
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
          />
        )}
        {page === 'Live Monitoring' && cow && (
          <MonitoringPage
            key={cow.id}
            cow={cow}
            telemetry={telemetry}
            predictions={workspace.predictionsByCow[cow.id] ?? []}
            onPrediction={() => refresh().catch(() => notify('Could not refresh analysis'))}
            online={online}
            latest={latest}
            onOnline={() => refresh().catch(() => notify('Could not refresh status'))}
            onExport={downloadCsv}
          />
        )}
        {page === 'Live Monitoring' && !cow && (
          <div className="card admin-card">
            <h2>No cattle assigned</h2>
            <p>Ask your farm administrator to assign cattle to your account.</p>
          </div>
        )}
        {page === 'Alerts' && <AlertsPage alerts={alerts} onAlert={updateAlert} />}
        {page === 'Veterinary Notes' && (
          <NotesPage
            role={role}
            notes={notes}
            canAdd={cattle.length > 0}
            onAdd={() => setModal('notes')}
          />
        )}
        {page === 'Devices' && (
          <DevicesPage
            cattle={cattle}
            latestByCow={workspace.latestByCow}
            role={role}
            onRefresh={() => refresh().catch(() => notify('Could not refresh status'))}
          />
        )}
        {page === 'Team' && role === 'Admin' && <TeamPage cattle={cattle} />}
        {page === 'Settings' && (
          <SettingsPage
            role={role}
            dark={dark}
            email={workspace.user.email}
            displayName={displayName}
            farm={workspace.farm.name}
            onDark={toggleDark}
            onProfileSaved={() => refresh().catch(() => notify('Could not refresh profile'))}
          />
        )}
        <footer className="page-footer">
          <span>
            <i className="footer-dot" /> No veterinary diagnosis
          </span>
          <span>Live readings refresh every 30 seconds</span>
        </footer>
      </div>
      {modal && (
        <RecordDialog
          type={modal}
          value={cowName}
          onValue={setCowName}
          onClose={() => setModal(null)}
          onCow={addCow}
          onNote={saveNote}
          cattle={cattle}
          selectedCow={selectedCow}
          onSelectCow={setSelectedCow}
        />
      )}
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </WorkspaceLayout>
  )
}

function pageDescription(page: Page) {
  return (
    {
      Cattle: 'Manage herd profiles and collar assignments.',
      'Live Monitoring': 'Review recent measurements and device freshness.',
      Alerts: 'Review incidents and their resolution status.',
      'Veterinary Notes': 'Keep authorized observations with each animal record.',
      Devices: 'Register collars and review upload status.',
      Team: 'Create accounts and manage cattle access.',
      Settings: 'Manage your workspace preferences.',
    } as Record<Page, string>
  )[page]
}

export default App
