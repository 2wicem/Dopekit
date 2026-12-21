import { useCallback, useEffect, useMemo, useState } from 'react'
import { todayIso } from '../constants/slots'
import { apiFetch } from '../config/api'
import { PAYMENT_METHODS, paymentMethodLabel } from '../constants/paymentMethods'
import './css/Dashboard.css'

const DEFAULT_RANGE_DAYS = 30
const INVENTORY_RANGE_DAYS = 7
const RANGE_PRESETS = [
  { days: 0, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
]

const daysAgoIso = (days) => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

const buildQuery = (from, to, salonQuery = '') => {
  const params = new URLSearchParams({ from, to })
  if (salonQuery) {
    const extra = new URLSearchParams(salonQuery)
    extra.forEach((value, key) => params.set(key, value))
  }
  return params.toString()
}

const parseJson = async (response) => {
  const text = await response.text()
  const data = text ? JSON.parse(text) : {}
  if (!response.ok) {
    throw new Error(data.error || 'Request failed.')
  }
  return data
}

const formatKes = (amount) => `KSh ${Number(amount || 0).toLocaleString()}`

const formatInventoryDate = (iso) => {
  if (!iso) {
    return '—'
  }
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const receiptLabel = (visit) => visit?.mpesa_code || visit?.record_code || '—'

const sumServiceRows = (rows) =>
  rows.reduce(
    (total, row) => {
      total.clients += Number(row.clients || 0)
      total.bookings += Number(row.bookings || 0)
      total.cash_kes += Number(row.cash_kes || 0)
      total.bank_kes += Number(row.bank_kes || 0)
      total.revenue_kes += Number(row.revenue_kes || 0)
      return total
    },
    { clients: 0, bookings: 0, cash_kes: 0, bank_kes: 0, revenue_kes: 0 },
  )

const EXPENSE_CATEGORIES = [
  { value: 'supplies', label: 'Supplies' },
  { value: 'transport', label: 'Transport' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'rent', label: 'Rent' },
  { value: 'wages', label: 'Wages' },
  { value: 'other', label: 'Other' },
]

const emptyExpenseForm = {
  business_date: todayIso(),
  label: '',
  category: 'other',
  amount_kes: '',
  notes: '',
}

const emptyDepositForm = {
  business_date: todayIso(),
  mpesa_code: '',
  amount_kes: '',
  notes: '',
}

const ReportsPanel = ({
  scope = 'technician',
  salonQuery = '',
  technicians = [],
  canViewInventory = false,
  canRecordExpenses = null,
  variant = 'full',
}) => {
  const inventoryFirst = variant === 'inventory'
  const [fromDate, setFromDate] = useState(
    daysAgoIso(inventoryFirst ? INVENTORY_RANGE_DAYS : DEFAULT_RANGE_DAYS),
  )
  const [toDate, setToDate] = useState(todayIso())
  const [loading, setLoading] = useState(true)
  const [loadingDay, setLoadingDay] = useState(null)
  const [exporting, setExporting] = useState(null)
  const [status, setStatus] = useState(null)
  const [summary, setSummary] = useState(null)
  const [byService, setByService] = useState([])
  const [byVenue, setByVenue] = useState([])
  const [byWorker, setByWorker] = useState([])
  const [timeline, setTimeline] = useState([])
  const [inventory, setInventory] = useState(null)
  const [expandedDays, setExpandedDays] = useState({})
  const [expenseForm, setExpenseForm] = useState(emptyExpenseForm)
  const [expenseSaving, setExpenseSaving] = useState(false)
  const [showExpenseForm, setShowExpenseForm] = useState(false)
  const [depositForm, setDepositForm] = useState(emptyDepositForm)
  const [depositSaving, setDepositSaving] = useState(false)
  const [showDepositForm, setShowDepositForm] = useState(false)
  const [completingId, setCompletingId] = useState(null)
  const [cancellingId, setCancellingId] = useState(null)
  const [completeMethod, setCompleteMethod] = useState('cash')
  const [completeMpesaCode, setCompleteMpesaCode] = useState('')
  const [workerId, setWorkerId] = useState('')
  const [serviceQuery, setServiceQuery] = useState('')
  const [clientQuery, setClientQuery] = useState('')
  const [clientResults, setClientResults] = useState(null)
  const [clientSearchLoading, setClientSearchLoading] = useState(false)
  const [selectedClientKey, setSelectedClientKey] = useState('')
  const [clientReload, setClientReload] = useState(0)
  const [profileDraft, setProfileDraft] = useState({ name: '', phone: '' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [showClientService, setShowClientService] = useState(false)
  const [clientServiceSaving, setClientServiceSaving] = useState(false)
  const [clientService, setClientService] = useState({
    service: '',
    service_price_kes: '',
    requested_date: todayIso(),
    payment_method: 'cash',
    mpesa_code: '',
    preferred_worker_id: '',
  })

  const isSalonWide = scope === 'admin' || scope === 'owner'
  const isAdminScope = scope === 'admin'
  const showInventory = isSalonWide || canViewInventory
  const allowExpenses = canRecordExpenses == null ? isSalonWide : canRecordExpenses
  const showExtraReports = !inventoryFirst
  const filterQuery = [salonQuery, workerId ? `worker_id=${workerId}` : '']
    .filter(Boolean)
    .join('&')
  const serviceQueryNormalized = serviceQuery.trim().toLowerCase()
  const serviceMatches = (name) =>
    !serviceQueryNormalized || (name || '').toLowerCase().includes(serviceQueryNormalized)
  const serviceRows = (inventory?.by_service || []).filter((row) => serviceMatches(row.service))
  const serviceSubtotal = sumServiceRows(serviceRows)
  const clientQueryNormalized = clientQuery.trim()
  const selectedClient = useMemo(() => {
    if (!clientResults?.length) {
      return null
    }
    return clientResults.find((client) => client.key === selectedClientKey) || clientResults[0]
  }, [clientResults, selectedClientKey])

  useEffect(() => {
    if (!showInventory) {
      return undefined
    }
    if (clientQueryNormalized.length < 2) {
      setClientResults(null)
      setClientSearchLoading(false)
      return undefined
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setClientSearchLoading(true)
      try {
        const params = new URLSearchParams(filterQuery)
        params.set('q', clientQueryNormalized)
        const response = await apiFetch(`/products/reports/clients/?${params.toString()}`)
        const data = await parseJson(response)
        if (!cancelled) {
          setClientResults(data.clients || [])
        }
      } catch (error) {
        if (!cancelled) {
          setClientResults([])
          setStatus({ type: 'error', message: error.message })
        }
      } finally {
        if (!cancelled) {
          setClientSearchLoading(false)
        }
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [clientQueryNormalized, filterQuery, showInventory, clientReload])

  useEffect(() => {
    if (!selectedClient) {
      return
    }
    setProfileDraft({
      name: selectedClient.name || '',
      phone: selectedClient.phone || '',
    })
  }, [selectedClient?.key, selectedClient?.name, selectedClient?.phone])

  useEffect(() => {
    setShowClientService(false)
  }, [selectedClient?.key])

  const loadReports = useCallback(async () => {
    setLoading(true)
    setStatus(null)

    const query = buildQuery(fromDate, toDate, filterQuery)
    try {
      if (showInventory) {
        const inventoryResponse = await apiFetch(`/products/reports/daily-inventory/?${query}`)
        const inventoryData = await parseJson(inventoryResponse)
        setInventory(inventoryData)
        if (!showExtraReports) {
          setLoading(false)
        }
      }

      if (!showExtraReports) {
        return
      }

      const extraRequests = [
        apiFetch(`/products/reports/summary/?${query}`),
        apiFetch(`/products/reports/by-service/?${query}`),
        apiFetch(`/products/reports/by-venue/?${query}`),
        apiFetch(`/products/reports/timeline/?${query}`),
      ]
      if (isSalonWide) {
        extraRequests.push(apiFetch(`/products/reports/by-worker/?${query}`))
      }

      const responses = await Promise.all(extraRequests)
      const parsed = await Promise.all(responses.map(parseJson))
      setSummary(parsed[0])
      setByService(parsed[1].items || [])
      setByVenue(parsed[2].items || [])
      setTimeline(parsed[3].items || [])
      setByWorker(isSalonWide ? parsed[4]?.items || [] : [])
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setLoading(false)
    }
  }, [fromDate, toDate, isSalonWide, showInventory, filterQuery, showExtraReports])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const salonIdFromQuery = useMemo(() => {
    if (!salonQuery) {
      return null
    }
    const params = new URLSearchParams(salonQuery)
    const raw = params.get('salon_id')
    if (!raw) {
      return null
    }
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : null
  }, [salonQuery])

  const mergeInventoryDay = (dayPayload) => {
    setInventory((current) => {
      if (!current?.days) {
        return current
      }
      return {
        ...current,
        days: current.days.map((day) => (day.date === dayPayload.date ? { ...day, ...dayPayload } : day)),
      }
    })
  }

  const loadDayDetails = async (date) => {
    setLoadingDay(date)
    try {
      const query = buildQuery(date, date, filterQuery)
      const response = await apiFetch(`/products/reports/daily-inventory/?${query}&detail=1`)
      const data = await parseJson(response)
      const dayPayload = data.days?.[0]
      if (dayPayload) {
        mergeInventoryDay(dayPayload)
      }
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setLoadingDay(null)
    }
  }

  const toggleDayExpanded = (day) => {
    const nextOpen = !expandedDays[day.date]
    setExpandedDays((current) => ({ ...current, [day.date]: nextOpen }))
    if (nextOpen && !day.details_loaded) {
      loadDayDetails(day.date)
    }
  }

  const applyRangePreset = (days) => {
    setToDate(todayIso())
    setFromDate(days === 0 ? todayIso() : daysAgoIso(days))
  }

  const handleExpenseChange = (event) => {
    const { name, value } = event.target
    setExpenseForm((current) => ({ ...current, [name]: value }))
  }

  const handleDepositChange = (event) => {
    const { name, value } = event.target
    setDepositForm((current) => ({ ...current, [name]: value }))
  }

  const handleExpenseSubmit = async (event) => {
    event.preventDefault()
    setExpenseSaving(true)
    setStatus(null)

    const payload = {
      ...expenseForm,
      amount_kes: Number(expenseForm.amount_kes),
    }
    if (salonIdFromQuery) {
      payload.salon_id = salonIdFromQuery
    }

    try {
      const response = await apiFetch('/products/reports/daily-expenses/', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      await parseJson(response)
      setExpenseForm({ ...emptyExpenseForm, business_date: toDate })
      setShowExpenseForm(false)
      await loadReports()
      setStatus({ type: 'success', message: 'Daily expense recorded.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setExpenseSaving(false)
    }
  }

  const handleDepositSubmit = async (event) => {
    event.preventDefault()
    setDepositSaving(true)
    setStatus(null)

    const payload = {
      ...depositForm,
      amount_kes: Number(depositForm.amount_kes),
    }
    if (salonIdFromQuery) {
      payload.salon_id = salonIdFromQuery
    }

    try {
      const response = await apiFetch('/products/reports/daily-mpesa-deposit/', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const data = await parseJson(response)
      setDepositForm({ ...emptyDepositForm, business_date: toDate })
      setShowDepositForm(false)
      await loadReports()
      setStatus({ type: 'success', message: data.message || 'End-of-day M-Pesa deposit saved.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setDepositSaving(false)
    }
  }

  const handleCompleteService = async (bookingId, paymentMethod = 'cash') => {
    setStatus(null)
    try {
      const response = await apiFetch(`/products/bookings/${bookingId}/complete/`, {
        method: 'POST',
        body: JSON.stringify({
          payment_method: paymentMethod,
          mpesa_code: paymentMethod === 'bank' ? completeMpesaCode : '',
        }),
      })
      const data = await parseJson(response)
      setCompletingId(null)
      await loadReports()
      setStatus({ type: 'success', message: data.message || 'Added to daily inventory.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  const handleCancelService = async (row) => {
    const label = row.service && row.service !== '—' ? row.service : 'this service'
    if (
      !window.confirm(
        `Remove ${label} for ${row.client_name} (${row.worker_name}) from inventory? Use this if the job was not legitimate.`,
      )
    ) {
      return
    }
    setCancellingId(row.booking_id)
    setStatus(null)
    try {
      const response = await apiFetch(`/products/bookings/${row.booking_id}/cancel/`, {
        method: 'POST',
      })
      const data = await parseJson(response)
      const openDates = Object.keys(expandedDays).filter((date) => expandedDays[date])
      await loadReports()
      await Promise.all(openDates.map((date) => loadDayDetails(date)))
      setStatus({ type: 'success', message: data.message || 'Service removed from inventory.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setCancellingId(null)
    }
  }

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm('Remove this expense from your daily records?')) {
      return
    }
    setStatus(null)
    try {
      const response = await apiFetch(`/products/reports/daily-expenses/${expenseId}/`, {
        method: 'DELETE',
      })
      await parseJson(response)
      await loadReports()
      setStatus({ type: 'success', message: 'Expense removed.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  const handleExport = async (format) => {
    setExporting(format)
    setStatus(null)

    try {
      const query = buildQuery(fromDate, toDate, salonQuery)
      const path =
        format === 'pdf' ? `/products/reports/export/pdf/?${query}` : `/products/reports/export/?${query}`
      const response = await apiFetch(path)

      if (!response.ok) {
        const text = await response.text()
        let message = 'Could not export report.'
        if (text) {
          try {
            message = JSON.parse(text).error || message
          } catch {
            message = text
          }
        }
        throw new Error(message)
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `bookings-${fromDate}-to-${toDate}.${format}`
      link.click()
      URL.revokeObjectURL(url)
      setStatus({ type: 'success', message: format === 'pdf' ? 'PDF downloaded.' : 'CSV downloaded.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setExporting(null)
    }
  }

  const saveClientProfile = async (event) => {
    event.preventDefault()
    if (!selectedClient) {
      return
    }
    setProfileSaving(true)
    setStatus(null)
    try {
      const response = await apiFetch('/products/reports/clients/update/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: selectedClient.key,
          user_id: selectedClient.user_id || null,
          name: profileDraft.name.trim(),
          phone: profileDraft.phone.trim(),
        }),
      })
      const data = await parseJson(response)
      const next = data.client
      if (next?.phone) {
        setClientQuery(next.phone)
      }
      if (next?.key) {
        setSelectedClientKey(next.key)
      }
      setClientReload((current) => current + 1)
      setStatus({ type: 'success', message: data.message || 'Client profile updated.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setProfileSaving(false)
    }
  }

  const addCompletedService = async (event) => {
    event.preventDefault()
    if (!selectedClient) {
      return
    }
    const serviceName = clientService.service.trim()
    const price = Number(clientService.service_price_kes)
    if (!serviceName) {
      setStatus({ type: 'error', message: 'Enter the service that was completed.' })
      return
    }
    if (!Number.isFinite(price) || price <= 0) {
      setStatus({ type: 'error', message: 'Enter the amount charged for this service.' })
      return
    }
    if (scope === 'owner' && technicians.length > 0 && !clientService.preferred_worker_id) {
      setStatus({ type: 'error', message: 'Choose who did this service.' })
      return
    }

    setClientServiceSaving(true)
    setStatus(null)
    try {
      const salonId = new URLSearchParams(salonQuery).get('salon_id') || ''
      const response = await apiFetch('/products/bookings/walk-in/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileDraft.name.trim() || selectedClient.name,
          phone: profileDraft.phone.trim() || selectedClient.phone,
          venue: 'indoor',
          requested_date: clientService.requested_date,
          salon_id: salonId,
          client_user_id: selectedClient.user_id || null,
          preferred_worker_id: clientService.preferred_worker_id || '',
          services: [
            {
              service: serviceName,
              service_price_kes: price,
              payment_method: clientService.payment_method,
              payment_amount_kes: price,
              mpesa_code: clientService.mpesa_code.trim(),
              preferred_worker_id: clientService.preferred_worker_id || '',
            },
          ],
        }),
      })
      const data = await parseJson(response)
      setClientService({
        service: '',
        service_price_kes: '',
        requested_date: todayIso(),
        payment_method: 'cash',
        mpesa_code: '',
        preferred_worker_id: '',
      })
      setShowClientService(false)
      setClientQuery(profileDraft.phone.trim() || selectedClient.phone || selectedClient.name)
      setClientReload((current) => current + 1)
      setStatus({ type: 'success', message: data.message || 'Completed service added to this client.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setClientServiceSaving(false)
    }
  }

  const scopeLabel = useMemo(
    () => (isSalonWide ? 'Salon-wide reports' : 'Your technician reports'),
    [isSalonWide]
  )

  return (
    <div className="reports-panel">
      <div className="reports-panel-header">
        <div>
          <h2 className="reports-panel-title">{scopeLabel}</h2>
          <p className="reports-panel-subtitle text-muted mb-0">
              {inventoryFirst
                ? 'Search a service to see its clients and the cash, bank, and revenue subtotal. Online bookings stay out until they are completed and paid.'
                : 'Filter by appointment date range, then download a CSV or PDF for your records.'}
          </p>
        </div>
        <div className="reports-export-actions no-print">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => window.print()}
            disabled={loading && !inventory && !summary}
          >
            Print
          </button>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => handleExport('csv')}
            disabled={Boolean(exporting) || loading}
          >
            {exporting === 'csv' ? 'Exporting…' : 'Download CSV'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleExport('pdf')}
            disabled={Boolean(exporting) || loading}
          >
            {exporting === 'pdf' ? 'Exporting…' : 'Download PDF'}
          </button>
        </div>
      </div>

      <p className="reports-print-only">
        {fromDate} to {toDate}
        {serviceQuery.trim() ? ` · Service: ${serviceQuery.trim()}` : ''}
        {clientQueryNormalized.length >= 2 ? ` · Client: ${clientQueryNormalized}` : ''}
      </p>

      <div className="reports-filters no-print">
        <div>
          <label htmlFor="reports-from" className="form-label">
            From
          </label>
          <input
            id="reports-from"
            type="date"
            className="form-control"
            value={fromDate}
            max={toDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="reports-to" className="form-label">
            To
          </label>
          <input
            id="reports-to"
            type="date"
            className="form-control"
            value={toDate}
            min={fromDate}
            max={todayIso()}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>
        {technicians.length > 0 && (
          <div>
            <label htmlFor="reports-technician" className="form-label">
              Technician
            </label>
            <select
              id="reports-technician"
              className="form-select site-select"
              value={workerId}
              onChange={(event) => setWorkerId(event.target.value)}
            >
              <option value="">All technicians</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={String(tech.id)}>
                  {tech.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="reports-range-presets">
          {RANGE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => applyRangePreset(preset.days)}
              disabled={loading}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary reports-apply-btn"
          onClick={loadReports}
          disabled={loading}
        >
          {loading ? 'Updating…' : 'Apply'}
        </button>
      </div>

      {status && (
        <div className={`alert alert-${status.type === 'error' ? 'danger' : 'success'} mb-3`}>
          {status.message}
        </div>
      )}

      {loading && !inventory && !summary ? (
        <p className="text-center text-muted">Loading inventory…</p>
      ) : (
        <>
          {loading && (inventory || summary) ? (
            <p className="text-muted small mb-3">Updating totals…</p>
          ) : null}
          {summary && (
            <div className="dashboard-stats mb-4">
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{summary.total}</span>
                <span className="dashboard-stat-label">Total bookings</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{summary.pending}</span>
                <span className="dashboard-stat-label">Pending</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{summary.accepted}</span>
                <span className="dashboard-stat-label">Accepted</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{summary.cancelled}</span>
                <span className="dashboard-stat-label">Cancelled</span>
              </div>
            </div>
          )}

          {showInventory && !allowExpenses && (
            <p className="text-muted small mb-3">
              These services are the same records your salon owner sees. Branch expenses are recorded
              by the salon owner. Freelance technicians record their own expenses.
            </p>
          )}

          {showInventory && inventory?.totals && (
            <div className="dashboard-stats mb-4">
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{formatKes(inventory.totals.cash_kes)}</span>
                <span className="dashboard-stat-label">Cash</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{formatKes(inventory.totals.bank_kes)}</span>
                <span className="dashboard-stat-label">Bank / M-Pesa</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{formatKes(inventory.totals.revenue_kes)}</span>
                <span className="dashboard-stat-label">Revenue (completed)</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{formatKes(inventory.totals.expenses_kes)}</span>
                <span className="dashboard-stat-label">Expenses</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{formatKes(inventory.totals.net_kes)}</span>
                <span className="dashboard-stat-label">Net</span>
              </div>
              <div className="dashboard-stat-card">
                <span className="dashboard-stat-value">{inventory.totals.services_count}</span>
                <span className="dashboard-stat-label">Services logged</span>
              </div>
              {allowExpenses ? (
                <div className="dashboard-stat-card">
                  <span className="dashboard-stat-value">
                    {formatKes(inventory.totals.mpesa_deposited_kes)}
                  </span>
                  <span className="dashboard-stat-label">Deposited to M-Pesa</span>
                </div>
              ) : null}
            </div>
          )}

          {showInventory && (
            <div className="reports-card reports-card--wide mb-4">
              <div className="reports-inventory-header">
                <div>
                  <h3 className="reports-card-title mb-1">Client profiles</h3>
                  <p className="text-muted reports-panel-subtitle mb-0">
                    Search a name or phone, then edit their details or add a completed service.
                  </p>
                </div>
              </div>
              <div className="reports-service-search no-print">
                <label htmlFor="inventory-client-search" className="form-label">
                  Client name or phone
                </label>
                <input
                  id="inventory-client-search"
                  type="search"
                  className="form-control"
                  value={clientQuery}
                  onChange={(event) => setClientQuery(event.target.value)}
                  placeholder="e.g. Ann or 0790"
                  autoComplete="off"
                />
              </div>
              {clientQueryNormalized.length === 1 ? (
                <p className="text-muted reports-empty mb-0">Type at least 2 characters.</p>
              ) : null}
              {clientSearchLoading ? <p className="text-muted mb-0">Searching clients…</p> : null}
              {!clientSearchLoading && clientQueryNormalized.length >= 2 && clientResults?.length === 0 ? (
                <p className="text-muted reports-empty mb-0">No client with that name or phone.</p>
              ) : null}
              {selectedClient ? (
                <div>
                  {clientResults.length > 1 ? (
                    <div className="d-flex flex-wrap gap-2 mb-3 no-print">
                      {clientResults.map((client) => (
                        <button
                          key={client.key}
                          type="button"
                          className={`btn btn-sm ${
                            selectedClient.key === client.key ? 'btn-primary' : 'btn-outline-primary'
                          }`}
                          onClick={() => setSelectedClientKey(client.key)}
                        >
                          {client.name}
                          {client.phone ? ` · ${client.phone}` : ''}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <h4 className="reports-inventory-subtitle">Profile</h4>
                  <form className="reports-client-profile no-print" onSubmit={saveClientProfile}>
                    <div className="row g-2">
                      <div className="col-md-5">
                        <label className="form-label" htmlFor="client-profile-name">
                          Name
                        </label>
                        <input
                          id="client-profile-name"
                          className="form-control"
                          value={profileDraft.name}
                          onChange={(event) =>
                            setProfileDraft((current) => ({ ...current, name: event.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="col-md-5">
                        <label className="form-label" htmlFor="client-profile-phone">
                          Phone
                        </label>
                        <input
                          id="client-profile-phone"
                          className="form-control"
                          value={profileDraft.phone}
                          onChange={(event) =>
                            setProfileDraft((current) => ({ ...current, phone: event.target.value }))
                          }
                          inputMode="tel"
                          required
                        />
                      </div>
                      <div className="col-md-2 d-flex align-items-end">
                        <button type="submit" className="btn btn-primary w-100" disabled={profileSaving}>
                          {profileSaving ? 'Saving…' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <p className="text-muted small mb-0 mt-2">
                      {selectedClient.email ? `Account ${selectedClient.email}. ` : ''}
                      Saving updates this name and phone on the visits you can see
                      {selectedClient.user_id ? ' and on their client account' : ''}.
                    </p>
                  </form>
                  <div className="no-print mt-3 mb-3">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => setShowClientService((current) => !current)}
                    >
                      {showClientService ? 'Close completed service' : 'Add completed service'}
                    </button>
                    {showClientService ? (
                      <form className="reports-client-service mt-3" onSubmit={addCompletedService}>
                        <div className="row g-2">
                          <div className="col-md-4">
                            <label className="form-label" htmlFor="client-service-name">
                              Service
                            </label>
                            <input
                              id="client-service-name"
                              className="form-control"
                              value={clientService.service}
                              onChange={(event) =>
                                setClientService((current) => ({ ...current, service: event.target.value }))
                              }
                              placeholder="e.g. Haircut, gel, facial"
                              required
                            />
                          </div>
                          <div className="col-md-2">
                            <label className="form-label" htmlFor="client-service-price">
                              Price (KSh)
                            </label>
                            <input
                              id="client-service-price"
                              className="form-control"
                              inputMode="numeric"
                              value={clientService.service_price_kes}
                              onChange={(event) =>
                                setClientService((current) => ({
                                  ...current,
                                  service_price_kes: event.target.value,
                                }))
                              }
                              required
                            />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label" htmlFor="client-service-date">
                              Date
                            </label>
                            <input
                              id="client-service-date"
                              type="date"
                              className="form-control"
                              max={todayIso()}
                              value={clientService.requested_date}
                              onChange={(event) =>
                                setClientService((current) => ({
                                  ...current,
                                  requested_date: event.target.value,
                                }))
                              }
                              required
                            />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label" htmlFor="client-service-pay">
                              Paid with
                            </label>
                            <select
                              id="client-service-pay"
                              className="form-select"
                              value={clientService.payment_method}
                              onChange={(event) =>
                                setClientService((current) => ({
                                  ...current,
                                  payment_method: event.target.value,
                                }))
                              }
                            >
                              {PAYMENT_METHODS.map((method) => (
                                <option key={method.value} value={method.value}>
                                  {method.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          {clientService.payment_method === 'bank' ? (
                            <div className="col-md-4">
                              <label className="form-label" htmlFor="client-service-mpesa">
                                M-Pesa code
                              </label>
                              <input
                                id="client-service-mpesa"
                                className="form-control"
                                value={clientService.mpesa_code}
                                onChange={(event) =>
                                  setClientService((current) => ({
                                    ...current,
                                    mpesa_code: event.target.value,
                                  }))
                                }
                                required
                              />
                            </div>
                          ) : null}
                          {technicians.length > 0 ? (
                            <div className="col-md-4">
                              <label className="form-label" htmlFor="client-service-tech">
                                Technician
                              </label>
                              <select
                                id="client-service-tech"
                                className="form-select"
                                value={clientService.preferred_worker_id}
                                onChange={(event) =>
                                  setClientService((current) => ({
                                    ...current,
                                    preferred_worker_id: event.target.value,
                                  }))
                                }
                                required={scope === 'owner'}
                              >
                                <option value="">Who did it</option>
                                {technicians.map((tech) => (
                                  <option key={tech.id} value={String(tech.id)}>
                                    {tech.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm mt-3"
                          disabled={clientServiceSaving}
                        >
                          {clientServiceSaving ? 'Adding…' : 'Add to this client'}
                        </button>
                      </form>
                    ) : null}
                  </div>
                  {selectedClient.last ? (
                    <>
                  <h4 className="reports-inventory-subtitle">Last record</h4>
                  <dl className="reports-client-last">
                    <div>
                      <dt className="text-muted">Date</dt>
                      <dd>{formatInventoryDate(selectedClient.last.date)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Service</dt>
                      <dd>{selectedClient.last.service}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Technician</dt>
                      <dd>{selectedClient.last.worker_name}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Price</dt>
                      <dd>{formatKes(selectedClient.last.price_kes)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Paid</dt>
                      <dd>
                        {selectedClient.last.payment_method
                          ? `${paymentMethodLabel(selectedClient.last.payment_method)} · ${formatKes(
                              selectedClient.last.payment_amount_kes,
                            )}`
                          : 'Not paid yet'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Receipt</dt>
                      <dd>{receiptLabel(selectedClient.last)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Status</dt>
                      <dd>
                        {selectedClient.last.status_label}
                        {selectedClient.last.in_inventory ? '' : ' · not in inventory yet'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Where</dt>
                      <dd>
                        {selectedClient.last.location || selectedClient.last.venue_label || '—'}
                        {selectedClient.last.salon_name ? ` · ${selectedClient.last.salon_name}` : ''}
                      </dd>
                    </div>
                  </dl>
                  <h4 className="reports-inventory-subtitle">Visits</h4>
                  <div className="reports-table-scroll">
                    <table className="table reports-table reports-table--stack mb-0">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Service</th>
                          <th>Technician</th>
                          <th className="text-end">Price</th>
                          <th>Paid</th>
                          <th>Receipt</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedClient.visits.map((visit) => (
                          <tr key={visit.booking_id}>
                            <td data-label="Date">{formatInventoryDate(visit.date)}</td>
                            <td data-label="Service">{visit.service}</td>
                            <td data-label="Technician">{visit.worker_name}</td>
                            <td data-label="Price" className="text-end">
                              {formatKes(visit.price_kes)}
                            </td>
                            <td data-label="Paid">
                              {visit.payment_method
                                ? `${paymentMethodLabel(visit.payment_method)} · ${formatKes(visit.payment_amount_kes)}`
                                : '—'}
                            </td>
                            <td data-label="Receipt">{receiptLabel(visit)}</td>
                            <td data-label="Status">
                              {visit.status_label}
                              {visit.is_walk_in ? ' · Walk-in' : ' · Online'}
                              {visit.in_inventory ? '' : ' · not in inventory yet'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {selectedClient.truncated ? (
                    <p className="text-muted small mt-2 mb-0">Showing the 20 most recent visits.</p>
                  ) : null}
                    </>
                  ) : (
                    <p className="text-muted mb-0">No visits yet. Add a completed service to start this profile.</p>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {showInventory && (
            <div className="reports-card reports-card--wide mb-4">
              <div className="reports-inventory-header">
                <div>
                  <h3 className="reports-card-title mb-1">Clients by service</h3>
                  <p className="text-muted reports-panel-subtitle mb-0">
                    Each client is counted once per service. The subtotal is the money already in inventory for the services that match your search.
                  </p>
                </div>
              </div>
              <div className="reports-service-search no-print">
                <label htmlFor="inventory-service-search" className="form-label">
                  Search service
                </label>
                <input
                  id="inventory-service-search"
                  type="search"
                  className="form-control"
                  value={serviceQuery}
                  onChange={(event) => setServiceQuery(event.target.value)}
                  placeholder="e.g. gel manicure"
                />
              </div>
              {serviceQueryNormalized && serviceRows.length > 0 ? (
                <div className="reports-service-subtotal" aria-live="polite">
                  <p className="reports-service-subtotal-label mb-2">
                    Subtotal for “{serviceQuery.trim()}”
                  </p>
                  <div className="dashboard-stats">
                    <div className="dashboard-stat-card">
                      <span className="dashboard-stat-value">{serviceSubtotal.clients}</span>
                      <span className="dashboard-stat-label">Clients</span>
                    </div>
                    <div className="dashboard-stat-card">
                      <span className="dashboard-stat-value">{serviceSubtotal.bookings}</span>
                      <span className="dashboard-stat-label">Bookings</span>
                    </div>
                    <div className="dashboard-stat-card">
                      <span className="dashboard-stat-value">{formatKes(serviceSubtotal.cash_kes)}</span>
                      <span className="dashboard-stat-label">Cash</span>
                    </div>
                    <div className="dashboard-stat-card">
                      <span className="dashboard-stat-value">{formatKes(serviceSubtotal.bank_kes)}</span>
                      <span className="dashboard-stat-label">Bank / M-Pesa</span>
                    </div>
                    <div className="dashboard-stat-card">
                      <span className="dashboard-stat-value">{formatKes(serviceSubtotal.revenue_kes)}</span>
                      <span className="dashboard-stat-label">Revenue</span>
                    </div>
                  </div>
                </div>
              ) : null}
              {serviceRows.length === 0 ? (
                <p className="text-muted reports-empty mb-0">
                  {serviceQueryNormalized
                    ? 'No clients booked that service in this period.'
                    : 'No bookings in this period.'}
                </p>
              ) : (
                <div className="reports-table-scroll">
                  <table className="table reports-table reports-table--stack mb-0">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th className="text-end">Clients</th>
                        <th className="text-end">Bookings</th>
                        <th className="text-end">Cash</th>
                        <th className="text-end">Bank</th>
                        <th className="text-end">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {serviceRows.map((row) => (
                        <tr key={row.service}>
                          <td data-label="Service">{row.service}</td>
                          <td data-label="Clients" className="text-end">
                            {row.clients}
                          </td>
                          <td data-label="Bookings" className="text-end">
                            {row.bookings}
                          </td>
                          <td data-label="Cash" className="text-end">
                            {formatKes(row.cash_kes)}
                          </td>
                          <td data-label="Bank" className="text-end">
                            {formatKes(row.bank_kes)}
                          </td>
                          <td data-label="Revenue" className="text-end">
                            {formatKes(row.revenue_kes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {serviceQueryNormalized && serviceRows.length > 1 ? (
                      <tfoot>
                        <tr>
                          <th>Subtotal</th>
                          <th className="text-end">{serviceSubtotal.clients}</th>
                          <th className="text-end">{serviceSubtotal.bookings}</th>
                          <th className="text-end">{formatKes(serviceSubtotal.cash_kes)}</th>
                          <th className="text-end">{formatKes(serviceSubtotal.bank_kes)}</th>
                          <th className="text-end">{formatKes(serviceSubtotal.revenue_kes)}</th>
                        </tr>
                      </tfoot>
                    ) : null}
                  </table>
                </div>
              )}
            </div>
          )}

          {showInventory && (
          <div className="reports-card reports-card--wide mb-4">
            <div className="reports-inventory-header">
              <div>
                <h3 className="reports-card-title mb-1">Daily inventory</h3>
                <p className="text-muted reports-panel-subtitle mb-0">
                  Per-day services, record codes, technician, expenses, and end-of-day M-Pesa deposit.
                  {allowExpenses && !isAdminScope ? (
                    <span className="reports-premium-badge"> Expenses</span>
                  ) : null}
                </p>
              </div>
              {allowExpenses && (
                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setShowExpenseForm((open) => !open)}
                  >
                    {showExpenseForm ? 'Close expense form' : 'Record expense'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setShowDepositForm((open) => !open)}
                  >
                    {showDepositForm ? 'Close M-Pesa deposit' : 'End-of-day M-Pesa'}
                  </button>
                </div>
              )}
            </div>

            {allowExpenses && showExpenseForm && (
              <form className="reports-expense-form" onSubmit={handleExpenseSubmit}>
                <div>
                  <label htmlFor="expense-date" className="form-label">
                    Date
                  </label>
                  <input
                    id="expense-date"
                    type="date"
                    name="business_date"
                    className="form-control"
                    value={expenseForm.business_date}
                    max={todayIso()}
                    onChange={handleExpenseChange}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="expense-label" className="form-label">
                    Description
                  </label>
                  <input
                    id="expense-label"
                    name="label"
                    className="form-control"
                    value={expenseForm.label}
                    onChange={handleExpenseChange}
                    placeholder="e.g. Acrylic powder restock"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="expense-category" className="form-label">
                    Category
                  </label>
                  <select
                    id="expense-category"
                    name="category"
                    className="form-select site-select"
                    value={expenseForm.category}
                    onChange={handleExpenseChange}
                  >
                    {EXPENSE_CATEGORIES.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="expense-amount" className="form-label">
                    Amount (KES)
                  </label>
                  <input
                    id="expense-amount"
                    name="amount_kes"
                    type="number"
                    min="1"
                    className="form-control"
                    value={expenseForm.amount_kes}
                    onChange={handleExpenseChange}
                    required
                  />
                </div>
                <div className="reports-expense-form-notes">
                  <label htmlFor="expense-notes" className="form-label">
                    Notes
                  </label>
                  <input
                    id="expense-notes"
                    name="notes"
                    className="form-control"
                    value={expenseForm.notes}
                    onChange={handleExpenseChange}
                    placeholder="Optional"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={expenseSaving}>
                  {expenseSaving ? 'Saving…' : 'Save expense'}
                </button>
              </form>
            )}

            {allowExpenses && showDepositForm && (
              <form className="reports-expense-form" onSubmit={handleDepositSubmit}>
                <div>
                  <label htmlFor="deposit-date" className="form-label">
                    Date
                  </label>
                  <input
                    id="deposit-date"
                    type="date"
                    name="business_date"
                    className="form-control"
                    value={depositForm.business_date}
                    max={todayIso()}
                    onChange={handleDepositChange}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="deposit-code" className="form-label">
                    M-Pesa code
                  </label>
                  <input
                    id="deposit-code"
                    name="mpesa_code"
                    className="form-control"
                    value={depositForm.mpesa_code}
                    onChange={handleDepositChange}
                    placeholder="e.g. TGH7K2M91P"
                    required
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor="deposit-amount" className="form-label">
                    Amount deposited (KES)
                  </label>
                  <input
                    id="deposit-amount"
                    name="amount_kes"
                    type="number"
                    min="1"
                    className="form-control"
                    value={depositForm.amount_kes}
                    onChange={handleDepositChange}
                    required
                  />
                </div>
                <div className="reports-expense-form-notes">
                  <label htmlFor="deposit-notes" className="form-label">
                    Notes
                  </label>
                  <input
                    id="deposit-notes"
                    name="notes"
                    className="form-control"
                    value={depositForm.notes}
                    onChange={handleDepositChange}
                    placeholder="Optional till close note"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={depositSaving}>
                  {depositSaving ? 'Saving…' : 'Save M-Pesa deposit'}
                </button>
              </form>
            )}

            {!inventory?.days?.some((day) => {
              const hasActivity =
                day.services_count > 0 ||
                day.expenses_kes > 0 ||
                day.mpesa_deposit ||
                (day.awaiting_count || 0) > 0
              const matchesService =
                !serviceQueryNormalized ||
                (day.service_names || []).some((name) => serviceMatches(name)) ||
                (day.awaiting_service_names || []).some((name) => serviceMatches(name))
              return hasActivity && matchesService
            }) ? (
              <p className="text-muted reports-empty mb-0">
                {serviceQueryNormalized
                  ? 'No days in this period include that service.'
                  : 'No services or expenses recorded in this period.'}
              </p>
            ) : (
              <div className="reports-inventory-days">
                {[...inventory.days].reverse().map((day) => {
                  const waitingCount = day.awaiting_count || 0
                  const hasActivity =
                    day.services_count > 0 || day.expenses_kes > 0 || Boolean(day.mpesa_deposit) || waitingCount > 0
                  const waitingNameMatch = (day.awaiting_service_names || []).some((name) =>
                    serviceMatches(name),
                  )
                  const matchesService =
                    !serviceQueryNormalized ||
                    (day.service_names || []).some((name) => serviceMatches(name)) ||
                    waitingNameMatch
                  if (!hasActivity || !matchesService) {
                    return null
                  }
                  const matched = sumServiceRows(
                    (day.by_service || []).filter((row) => serviceMatches(row.service)),
                  )
                  const expanded = Boolean(expandedDays[day.date])
                  return (
                    <div key={day.date} className="reports-inventory-day">
                      <button
                        type="button"
                        className="reports-inventory-day-toggle"
                        onClick={() => toggleDayExpanded(day)}
                        aria-expanded={expanded}
                      >
                        <span>
                          {new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="reports-inventory-day-meta">
                          {serviceQueryNormalized && matched.bookings > 0 ? (
                            <>
                              {matched.bookings} booking{matched.bookings === 1 ? '' : 's'} · {matched.clients}{' '}
                              client{matched.clients === 1 ? '' : 's'} · {formatKes(matched.cash_kes)} cash ·{' '}
                              {formatKes(matched.bank_kes)} bank · <strong>{formatKes(matched.revenue_kes)}</strong>
                            </>
                          ) : serviceQueryNormalized && waitingNameMatch ? (
                            <>Online booking waiting · not in inventory yet</>
                          ) : day.services_count > 0 ? (
                            <>
                              {day.services_count} service{day.services_count === 1 ? '' : 's'} ·{' '}
                              {formatKes(day.revenue_kes)} revenue · {formatKes(day.expenses_kes)} expenses ·{' '}
                              <strong>{formatKes(day.net_kes)} net</strong>
                              {day.mpesa_deposit
                                ? ` · Till ${day.mpesa_deposit.mpesa_code} ${formatKes(day.mpesa_deposit.amount_kes)}`
                                : ''}
                            </>
                          ) : waitingCount > 0 ? (
                            <>
                              {waitingCount} online booking{waitingCount === 1 ? '' : 's'} waiting · not in inventory yet
                            </>
                          ) : (
                            <>
                              {formatKes(day.expenses_kes)} expenses
                              {day.mpesa_deposit
                                ? ` · Till ${day.mpesa_deposit.mpesa_code} ${formatKes(day.mpesa_deposit.amount_kes)}`
                                : ''}
                            </>
                          )}
                        </span>
                      </button>
                      {expanded && (
                        <div className="reports-inventory-day-body">
                          {(loadingDay === day.date || !day.details_loaded) && (
                            <p className="text-muted mb-0">Loading this day…</p>
                          )}
                          {day.details_loaded && !serviceQueryNormalized && day.by_worker?.length > 0 && (
                            <div className="mb-3">
                              <h4 className="reports-inventory-subtitle">By technician</h4>
                              <div className="reports-table-scroll">
                              <table className="table reports-table reports-table--stack mb-0">
                                <thead>
                                  <tr>
                                    <th>Technician</th>
                                    <th className="text-end">Services</th>
                                    <th className="text-end">Cash</th>
                                    <th className="text-end">Bank</th>
                                    <th className="text-end">Revenue</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {day.by_worker.map((row) => (
                                    <tr key={row.worker_name}>
                                      <td data-label="Technician">{row.worker_name}</td>
                                      <td data-label="Services" className="text-end">{row.count}</td>
                                      <td data-label="Cash" className="text-end">{formatKes(row.cash_kes)}</td>
                                      <td data-label="Bank" className="text-end">{formatKes(row.bank_kes)}</td>
                                      <td data-label="Revenue" className="text-end">{formatKes(row.revenue_kes)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              </div>
                            </div>
                          )}
                          {day.details_loaded && day.services?.some((row) => serviceMatches(row.service)) && (
                            <div className="mb-3">
                              <h4 className="reports-inventory-subtitle">Services</h4>
                              <div className="reports-table-scroll">
                              <table className="table reports-table reports-table--stack mb-0">
                                <thead>
                                  <tr>
                                    <th>Receipt</th>
                                    <th>Client</th>
                                    <th>Phone</th>
                                    <th>Service</th>
                                    <th>Technician</th>
                                    <th className="text-end">Price</th>
                                    <th>Paid</th>
                                    <th>Status</th>
                                    <th className="no-print" aria-label="Inventory" />
                                  </tr>
                                </thead>
                                <tbody>
                                  {day.services.filter((row) => serviceMatches(row.service)).map((row) => (
                                    <tr key={row.booking_id}>
                                      <td data-label="Receipt">
                                        {row.mpesa_code ? (
                                          <>
                                            <code className="reports-record-code">{row.mpesa_code}</code>
                                            {row.record_code ? (
                                              <span className="text-muted d-block small">{row.record_code}</span>
                                            ) : null}
                                          </>
                                        ) : row.record_code ? (
                                          <code className="reports-record-code">{row.record_code}</code>
                                        ) : (
                                          '—'
                                        )}
                                      </td>
                                      <td data-label="Client">
                                        {row.client_name}
                                        {row.is_walk_in ? (
                                          <span className="text-muted d-block small">Walk-in</span>
                                        ) : null}
                                      </td>
                                      <td data-label="Phone">
                                        {row.client_phone ? (
                                          <a href={`tel:${row.client_phone}`}>{row.client_phone}</a>
                                        ) : (
                                          '—'
                                        )}
                                      </td>
                                      <td data-label="Service">{row.service}</td>
                                      <td data-label="Technician">{row.worker_name}</td>
                                      <td data-label="Price" className="text-end">{formatKes(row.price_kes)}</td>
                                      <td data-label="Paid">
                                        {row.payment_method
                                          ? paymentMethodLabel(row.payment_method)
                                          : '—'}
                                      </td>
                                      <td data-label="Status">{row.status_label}</td>
                                      <td className="text-end reports-table-actions no-print">
                                        {row.can_complete && completingId === row.booking_id ? (
                                          <div className="d-flex flex-column align-items-end gap-1">
                                            <select
                                              className="form-select form-select-sm"
                                              value={completeMethod}
                                              onChange={(event) => setCompleteMethod(event.target.value)}
                                              aria-label="Payment method"
                                            >
                                              {PAYMENT_METHODS.map((entry) => (
                                                <option key={entry.value} value={entry.value}>
                                                  {entry.label}
                                                </option>
                                              ))}
                                            </select>
                                            {completeMethod === 'bank' ? (
                                              <input
                                                className="form-control form-control-sm"
                                                value={completeMpesaCode}
                                                onChange={(event) =>
                                                  setCompleteMpesaCode(event.target.value.toUpperCase())
                                                }
                                                placeholder="M-Pesa code"
                                                autoComplete="off"
                                                aria-label="M-Pesa receipt code"
                                              />
                                            ) : null}
                                            <button
                                              type="button"
                                              className="btn btn-link btn-sm p-0"
                                              onClick={() => handleCompleteService(row.booking_id, completeMethod)}
                                            >
                                              Confirm
                                            </button>
                                          </div>
                                        ) : row.can_complete ? (
                                          <button
                                            type="button"
                                            className="btn btn-link btn-sm p-0"
                                            onClick={() => {
                                              setCompletingId(row.booking_id)
                                              setCompleteMethod('cash')
                                              setCompleteMpesaCode('')
                                            }}
                                          >
                                            Add to inventory
                                          </button>
                                        ) : null}
                                        {row.can_cancel ? (
                                          <button
                                            type="button"
                                            className="btn btn-link btn-sm text-danger p-0"
                                            disabled={cancellingId === row.booking_id}
                                            onClick={() => handleCancelService(row)}
                                          >
                                            {cancellingId === row.booking_id ? 'Removing…' : 'Cancel'}
                                          </button>
                                        ) : null}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              </div>
                            </div>
                          )}
                          {day.details_loaded &&
                            day.awaiting?.some((row) => serviceMatches(row.service)) && (
                            <div className="mb-3">
                              <h4 className="reports-inventory-subtitle">Online bookings waiting</h4>
                              <p className="text-muted small mb-2">
                                These stay out of the totals until the job is completed and paid.
                              </p>
                              <div className="reports-table-scroll">
                              <table className="table reports-table reports-table--stack mb-0">
                                <thead>
                                  <tr>
                                    <th>Client</th>
                                    <th>Phone</th>
                                    <th>Service</th>
                                    <th>Technician</th>
                                    <th className="text-end">Price</th>
                                    <th>Status</th>
                                    <th className="no-print" aria-label="Inventory" />
                                  </tr>
                                </thead>
                                <tbody>
                                  {day.awaiting.filter((row) => serviceMatches(row.service)).map((row) => (
                                    <tr key={row.booking_id}>
                                      <td data-label="Client">{row.client_name}</td>
                                      <td data-label="Phone">
                                        {row.client_phone ? (
                                          <a href={`tel:${row.client_phone}`}>{row.client_phone}</a>
                                        ) : (
                                          '—'
                                        )}
                                      </td>
                                      <td data-label="Service">{row.service}</td>
                                      <td data-label="Technician">{row.worker_name}</td>
                                      <td data-label="Price" className="text-end">{formatKes(row.price_kes)}</td>
                                      <td data-label="Status">{row.status_label}</td>
                                      <td className="text-end reports-table-actions no-print">
                                        {row.can_complete && completingId === row.booking_id ? (
                                          <div className="d-flex flex-column align-items-end gap-1">
                                            <select
                                              className="form-select form-select-sm"
                                              value={completeMethod}
                                              onChange={(event) => setCompleteMethod(event.target.value)}
                                              aria-label="Payment method"
                                            >
                                              {PAYMENT_METHODS.map((entry) => (
                                                <option key={entry.value} value={entry.value}>
                                                  {entry.label}
                                                </option>
                                              ))}
                                            </select>
                                            {completeMethod === 'bank' ? (
                                              <input
                                                className="form-control form-control-sm"
                                                value={completeMpesaCode}
                                                onChange={(event) =>
                                                  setCompleteMpesaCode(event.target.value.toUpperCase())
                                                }
                                                placeholder="M-Pesa code"
                                                autoComplete="off"
                                                aria-label="M-Pesa receipt code"
                                              />
                                            ) : null}
                                            <button
                                              type="button"
                                              className="btn btn-link btn-sm p-0"
                                              onClick={() => handleCompleteService(row.booking_id, completeMethod)}
                                            >
                                              Confirm
                                            </button>
                                          </div>
                                        ) : row.can_complete ? (
                                          <button
                                            type="button"
                                            className="btn btn-link btn-sm p-0"
                                            onClick={() => {
                                              setCompletingId(row.booking_id)
                                              setCompleteMethod('cash')
                                              setCompleteMpesaCode('')
                                            }}
                                          >
                                            Add to inventory
                                          </button>
                                        ) : null}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              </div>
                            </div>
                          )}
                          {day.mpesa_deposit && (
                            <div className="mb-3">
                              <h4 className="reports-inventory-subtitle">End-of-day M-Pesa deposit</h4>
                              <p className="mb-0">
                                <code className="reports-record-code">{day.mpesa_deposit.mpesa_code}</code>
                                {' · '}
                                {formatKes(day.mpesa_deposit.amount_kes)}
                                {day.mpesa_deposit.notes ? (
                                  <span className="text-muted"> · {day.mpesa_deposit.notes}</span>
                                ) : null}
                              </p>
                            </div>
                          )}
                          {day.details_loaded && day.expenses?.length > 0 && (
                            <div>
                              <h4 className="reports-inventory-subtitle">Expenses</h4>
                              <div className="reports-table-scroll">
                              <table className="table reports-table reports-table--stack mb-0">
                                <thead>
                                  <tr>
                                    <th>Item</th>
                                    <th>Category</th>
                                    <th className="text-end">Amount</th>
                                    {allowExpenses && <th aria-label="Actions" />}
                                  </tr>
                                </thead>
                                <tbody>
                                  {day.expenses.map((row) => (
                                    <tr key={row.id}>
                                      <td data-label="Item">
                                        {row.label}
                                        {row.notes ? (
                                          <span className="text-muted d-block small">{row.notes}</span>
                                        ) : null}
                                      </td>
                                      <td data-label="Category">{row.category_label}</td>
                                      <td data-label="Amount" className="text-end">{formatKes(row.amount_kes)}</td>
                                      {allowExpenses && (
                                        <td className="text-end reports-table-actions no-print">
                                          {row.can_delete !== false ? (
                                            <button
                                              type="button"
                                              className="btn btn-link btn-sm text-danger p-0"
                                              onClick={() => handleDeleteExpense(row.id)}
                                            >
                                              Remove
                                            </button>
                                          ) : null}
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )}

          {showExtraReports && (
          <div className="reports-grid">
            <div className="reports-card">
              <h3 className="reports-card-title">By service</h3>
              {byService.length === 0 ? (
                <p className="text-muted reports-empty">No bookings in this period.</p>
              ) : (
                <table className="table reports-table mb-0">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th className="text-end">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byService.map((row) => (
                      <tr key={row.service}>
                        <td>{row.service}</td>
                        <td className="text-end">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="reports-card">
              <h3 className="reports-card-title">By venue</h3>
              {byVenue.length === 0 ? (
                <p className="text-muted reports-empty">No bookings in this period.</p>
              ) : (
                <table className="table reports-table mb-0">
                  <thead>
                    <tr>
                      <th>Venue</th>
                      <th className="text-end">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byVenue.map((row) => (
                      <tr key={row.venue}>
                        <td>{row.venue_label}</td>
                        <td className="text-end">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {isSalonWide && (
              <div className="reports-card">
                <h3 className="reports-card-title">By technician</h3>
                {byWorker.length === 0 ? (
                  <p className="text-muted reports-empty">No bookings in this period.</p>
                ) : (
                  <table className="table reports-table mb-0">
                    <thead>
                      <tr>
                        <th>Technician</th>
                        <th className="text-end">Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byWorker.map((row) => (
                        <tr key={row.worker_id ?? 'unassigned'}>
                          <td>{row.worker_name}</td>
                          <td className="text-end">{row.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            <div className="reports-card reports-card--wide">
              <h3 className="reports-card-title">Daily timeline</h3>
              {timeline.length === 0 ? (
                <p className="text-muted reports-empty">No bookings in this period.</p>
              ) : (
                <table className="table reports-table mb-0">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th className="text-end">Bookings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((row) => (
                      <tr key={row.date}>
                        <td>{row.date ? new Date(`${row.date}T12:00:00`).toLocaleDateString() : '—'}</td>
                        <td className="text-end">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
          )}
        </>
      )}
    </div>
  )
}

export default ReportsPanel
