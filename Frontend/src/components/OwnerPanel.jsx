import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { todayIso } from '../constants/slots'
import { apiFetch, parseApiResponse } from '../config/api'
import {
  getNotificationPermission,
  requestWorkerNotifications,
  useWorkerNotifications,
} from '../hooks/useWorkerNotifications'
import { currentOfflineNotice, salonOfflineEvent } from '../utils/salonOfflineCache'
import OwnerApplicationsPanel from './OwnerApplicationsPanel'
import OwnerBookingsPanel from './OwnerBookingsPanel'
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
const BOOKING_ALERTS_PATH = '/products/owner/booking-alerts/'

const daysAgoIso = (days) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

const TABS = [
  { id: 'branches', label: 'Branches' },
  { id: 'bookings', label: 'Bookings' },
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
  const [bookings, setBookings] = useState([])
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [pendingIds, setPendingIds] = useState([])
  const [pendingCount, setPendingCount] = useState(0)
  const [alertsReady, setAlertsReady] = useState(false)
  const [highlightId, setHighlightId] = useState(null)
  const [notifyPermission, setNotifyPermission] = useState(getNotificationPermission)
  const [enablingAlerts, setEnablingAlerts] = useState(false)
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

  const loadBookingAlerts = useCallback(async () => {
    try {
      const response = await apiFetch(`${BOOKING_ALERTS_PATH}?light=1`)
      const data = await parseApiResponse(response, 'Booking alerts')
      setPendingIds(data.pending_ids || [])
      setPendingCount(data.pending_count || 0)
    } finally {
      setAlertsReady(true)
    }
  }, [])

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true)
    try {
      const response = await apiFetch(BOOKING_ALERTS_PATH)
      const data = await parseApiResponse(response, 'Bookings')
      setBookings(data.bookings || [])
      setPendingIds(data.pending_ids || [])
      setPendingCount(data.pending_count || 0)
    } finally {
      setBookingsLoading(false)
    }
  }, [])

  const openBookingFromAlert = useCallback((bookingId) => {
    setActiveTab('bookings')
    setHighlightId(bookingId)
    setTimeout(() => {
      document.getElementById(`owner-booking-${bookingId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }, 150)
  }, [])

  useWorkerNotifications({
    pendingIds,
    enabled: alertsReady,
    onOpenBooking: openBookingFromAlert,
    pollPath: `${BOOKING_ALERTS_PATH}?light=1`,
  })

  useEffect(() => {
    setLoading(true)
    Promise.all([loadSalons(), loadApplicationCount(), loadBookingAlerts()])
      .catch((error) => setStatus({ type: 'error', message: error.message }))
      .finally(() => setLoading(false))
  }, [loadSalons, loadApplicationCount, loadBookingAlerts])

  useEffect(() => {
    if (activeTab === 'bookings') {
      loadBookings().catch((error) => setStatus({ type: 'error', message: error.message }))
    }
  }, [activeTab, loadBookings])

  useEffect(() => {
    if (!('permissions' in navigator) || typeof navigator.permissions.query !== 'function') {
      return undefined
    }

    let cancelled = false
    let permissionStatus = null

    navigator.permissions
      .query({ name: 'notifications' })
      .then((next) => {
        if (cancelled) {
          return
        }
        permissionStatus = next
        setNotifyPermission(getNotificationPermission())
        next.onchange = () => {
          setNotifyPermission(getNotificationPermission())
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
      if (permissionStatus) {
        permissionStatus.onchange = null
      }
    }
  }, [])

  const handleEnableNotifications = () => {
    if (enablingAlerts || notifyPermission === 'unsupported') {
      return
    }
    if (notifyPermission === 'denied') {
      setStatus({
        type: 'error',
        message:
          'Notifications are blocked for this site. Open browser settings → Site settings → Notifications → Allow, then refresh.',
      })
      return
    }

    setEnablingAlerts(true)
    requestWorkerNotifications()
      .then((result) => {
        setNotifyPermission(result)
        if (result === 'granted') {
          setStatus({
            type: 'success',
            message: 'Alerts on. You will be notified when a client books one of your technicians.',
          })
        }
      })
      .catch(() => {
        setStatus({ type: 'error', message: 'Could not enable alerts. Try again.' })
      })
      .finally(() => setEnablingAlerts(false))
  }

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
            Manage branches and get an SMS, email, and on-screen alert for every online booking with your technicians.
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

      {notifyPermission !== 'granted' && notifyPermission !== 'unsupported' && (
        <div className="owner-notify-banner">
          <p>
            {notifyPermission === 'denied'
              ? 'Booking alerts are blocked in this browser. Allow notifications for this site, and you still get SMS and email.'
              : 'Turn on alerts here. SMS and email still go out for every online booking, even if this page is closed.'}
          </p>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handleEnableNotifications}
            disabled={enablingAlerts}
          >
            {enablingAlerts ? 'Enabling…' : 'Enable alerts'}
          </button>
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
            {tab.id === 'bookings' && pendingCount > 0 && (
              <span className="admin-tab-badge">{pendingCount}</span>
            )}
          </button>
        ))}
      </nav>

      <main className="admin-shell-main">
        {loading ? (
          <p className="text-muted dashboard-empty">Loading…</p>
        ) : activeTab === 'branches' ? (
          <OwnerSalonsPanel salons={salons} onChanged={handleSalonsChanged} onStatus={setStatus} />
        ) : activeTab === 'bookings' ? (
          <OwnerBookingsPanel bookings={bookings} loading={bookingsLoading} highlightId={highlightId} />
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
