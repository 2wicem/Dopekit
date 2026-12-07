import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { todayIso } from '../constants/slots'
import { apiFetch, parseApiResponse } from '../config/api'
import { currentOfflineNotice, salonOfflineEvent } from '../utils/salonOfflineCache'
import OwnerApplicationsPanel from './OwnerApplicationsPanel'
import OwnerSalonsPanel from './OwnerSalonsPanel'
import OwnerTechniciansPanel from './OwnerTechniciansPanel'
import OwnerPaymentsPanel from './OwnerPaymentsPanel'
import OwnerPayoutsPanel from './OwnerPayoutsPanel'
import OwnerInventoryPanel from './OwnerInventoryPanel'
import ThemeToggle from './ThemeToggle'
import './css/Dashboard.css'
import './css/AdminShell.css'
import './css/OwnerPanel.css'

const SALONS_PATH = '/products/owner/salons/'
const APPLICATIONS_PATH = '/products/owner/applications/'

const daysAgoIso = (days) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

const TABS = [
  { id: 'branches', label: 'Branches' },
  { id: 'applications', label: 'Invite signups' },
  { id: 'technicians', label: 'Technicians' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'payments', label: 'Payments' },
  { id: 'payouts', label: 'Staff pay' },
]

const OwnerPanel = () => {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('branches')
  const [salons, setSalons] = useState([])
  const [applicationCount, setApplicationCount] = useState(0)
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [offlineSavedAt, setOfflineSavedAt] = useState(() => currentOfflineNotice()?.savedAt || '')

  useEffect(() => {
    const syncOffline = () => setOfflineSavedAt(currentOfflineNotice()?.savedAt || '')
    window.addEventListener(salonOfflineEvent, syncOffline)
    return () => window.removeEventListener(salonOfflineEvent, syncOffline)
  }, [])

  const loadSalons = useCallback(async () => {
    const response = await apiFetch(SALONS_PATH)
    const data = await parseApiResponse(response, 'Branches')
    setSalons(data.salons || [])
    return data.salons || []
  }, [])

  const loadApplicationCount = useCallback(async () => {
    try {
      const response = await apiFetch(APPLICATIONS_PATH)
      const data = await response.json()
      if (response.ok) {
        setApplicationCount((data.applications || []).length)
      }
    } catch {
      setApplicationCount(0)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    Promise.all([loadSalons(), loadApplicationCount()])
      .catch((error) => setStatus({ type: 'error', message: error.message }))
      .finally(() => setLoading(false))
  }, [loadSalons, loadApplicationCount])

  useEffect(() => {
    if (loading || user?.role !== 'salon_owner') {
      return
    }
    const today = todayIso()
    const from = daysAgoIso(7)
    const paths = [
      '/products/owner/technicians/',
      '/products/owner/payouts/',
      '/products/technician/services/',
      `/products/owner/payments/?from=${today}&to=${today}`,
      `/products/reports/daily-inventory/?from=${from}&to=${today}`,
    ]
    salons.forEach((salon) => {
      paths.push(`/products/owner/salons/${salon.id}/staff/`)
      paths.push(`/products/owner/payouts/?salon_id=${salon.id}`)
      paths.push(`/products/owner/payments/?from=${today}&to=${today}&salon_id=${salon.id}`)
      paths.push(
        `/products/reports/daily-inventory/?from=${from}&to=${today}&salon_id=${salon.id}`,
      )
    })
    paths.forEach((path) => {
      apiFetch(path).catch(() => {})
    })
  }, [loading, salons, user])

  const handleSalonsChanged = async () => {
    await loadSalons()
  }

  const handleApplicationsChanged = async () => {
    await loadApplicationCount()
  }

  return (
    <div className="admin-shell owner-shell">
      <header className="admin-shell-header">
        <div>
          <p className="admin-shell-eyebrow">Salon owner</p>
          <h1 className="admin-shell-title">My salons</h1>
          <p className="admin-shell-lead">
            Manage branches, add technicians, and log completed services for {user?.name || 'your business'}.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <ThemeToggle />
          <Link to="/" className="btn btn-sm btn-outline-secondary">
            Back to site
          </Link>
        </div>
      </header>

      {offlineSavedAt && (
        <div className="alert alert-warning owner-offline-banner" role="status">
          Showing the copy saved on this computer
          {' '}
          {new Date(offlineSavedAt).toLocaleString()}
          . Connect to refresh. Saving changes needs a connection.
        </div>
      )}

      {status && (
        <div className={`alert ${status.type === 'error' ? 'alert-danger' : 'alert-success'}`} role="status">
          {status.message}
        </div>
      )}

      <nav className="admin-tab-bar" aria-label="Owner sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`admin-tab${activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === 'applications' && applicationCount > 0 && (
              <span className="admin-tab-badge">{applicationCount}</span>
            )}
          </button>
        ))}
      </nav>

      <main className="admin-shell-main">
        {loading ? (
          <p className="text-muted dashboard-empty">Loading…</p>
        ) : activeTab === 'branches' ? (
          <OwnerSalonsPanel salons={salons} onChanged={handleSalonsChanged} onStatus={setStatus} />
        ) : activeTab === 'applications' ? (
          <OwnerApplicationsPanel onStatus={setStatus} onChanged={handleApplicationsChanged} />
        ) : activeTab === 'technicians' ? (
          <OwnerTechniciansPanel salons={salons} onStatus={setStatus} />
        ) : activeTab === 'inventory' ? (
          <OwnerInventoryPanel salons={salons} onStatus={setStatus} onChanged={handleSalonsChanged} />
        ) : activeTab === 'payments' ? (
          <OwnerPaymentsPanel salons={salons} onStatus={setStatus} />
        ) : (
          <OwnerPayoutsPanel salons={salons} onStatus={setStatus} />
        )}
      </main>
    </div>
  )
}

export default OwnerPanel
