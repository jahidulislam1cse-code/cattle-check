import { useState, type ReactNode } from 'react'
import { signOut } from 'firebase/auth'
import { Bell, ChevronRight, LogOut, Menu, Moon, Sun, X } from 'lucide-react'
import { auth } from '../lib/firebase'
import { navGroups } from '../navigation'
import type { Page, Role } from '../types'

export function WorkspaceLayout({
  children,
  farm,
  environment,
  page,
  onPage,
  role,
  displayName,
  openAlerts,
  dark,
  onDark,
}: {
  children: ReactNode
  farm: string
  environment: 'test' | 'production'
  page: Page
  onPage: (page: Page) => void
  role: Role
  displayName: string
  openAlerts: number
  dark: boolean
  onDark: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const initials = displayName
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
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
        <div className="farm-select" aria-label="Current farm">
          <span className="farm-icon">C</span>
          <span>
            <strong>{farm}</strong>
            <small>Farm workspace</small>
          </span>
        </div>
        <div className="sidebar-nav">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items
                .filter((item) => item.name !== 'Team' || role === 'Admin')
                .map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    className={`nav-item ${page === name ? 'active' : ''}`}
                    onClick={() => {
                      onPage(name)
                      setMenuOpen(false)
                    }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{name}</span>
                    {name === 'Alerts' && openAlerts > 0 && (
                      <i className="nav-count">{openAlerts}</i>
                    )}
                  </button>
                ))}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="user-profile">
            <div className="avatar">{initials}</div>
            <div className="user-meta">
              <strong>{displayName}</strong>
              <small>{role}</small>
            </div>
            <button
              className="icon-btn"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => signOut(auth)}
            >
              <LogOut size={18} />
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
            <span className="connection-badge">
              <i />
              {environment === 'test' ? 'Test workspace' : 'Signed in'}
            </span>
            <button className="icon-btn theme-toggle" aria-label="Toggle theme" onClick={onDark}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="icon-btn notification-btn"
              aria-label="Notifications"
              onClick={() => onPage('Alerts')}
            >
              <Bell size={18} />
              {openAlerts > 0 && <i />}
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}
