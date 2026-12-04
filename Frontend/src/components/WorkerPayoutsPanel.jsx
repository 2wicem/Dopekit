import { useCallback, useEffect, useState } from 'react'
import { todayIso } from '../constants/slots'
import { apiFetch } from '../config/api'
import './css/Dashboard.css'

const formatKes = (amount) => `KSh ${Number(amount || 0).toLocaleString()}`

const formatAsOf = (isoDate) => {
  if (!isoDate) {
    return ''
  }
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const WorkerPayoutsPanel = () => {
  const [customRange, setCustomRange] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState(todayIso())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)

  const loadPayouts = useCallback(async () => {
    if (customRange && (!fromDate || !toDate)) {
      return
    }
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (customRange) {
      params.set('from', fromDate)
      params.set('to', toDate)
    }
    try {
      const response = await apiFetch(`/products/worker/payouts/?${params}`)
      const text = await response.text()
      const data = text ? JSON.parse(text) : {}
      if (!response.ok) {
        throw new Error(data.error || 'Could not load your pay.')
      }
      setReport(data)
    } catch (err) {
      setReport(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [customRange, fromDate, toDate])

  useEffect(() => {
    loadPayouts()
  }, [loadPayouts])

  return (
    <div>
      <p className="text-muted mb-3">
        Overall pay through your latest job or advance
        {report?.to ? `, as at ${formatAsOf(report.to)}` : ''}.
      </p>
      <div className="d-flex flex-wrap gap-3 mb-3 align-items-end">
        {customRange ? (
          <>
            <label>
              From
              <input
                type="date"
                className="form-control"
                value={fromDate}
                max={toDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                className="form-control"
                value={toDate}
                min={fromDate}
                onChange={(event) => setToDate(event.target.value)}
              />
            </label>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setCustomRange(false)}>
              Show overall
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => {
              setFromDate(report?.from || todayIso())
              setToDate(report?.to || todayIso())
              setCustomRange(true)
            }}
          >
            Choose dates
          </button>
        )}
      </div>
      {loading && <p className="worker-app-loading">Loading pay…</p>}
      {error && <p className="text-danger">{error}</p>}
      {!loading && !error && report && (
        <>
          <div className="worker-app-stats">
            <div className="worker-app-stat">
              <span className="worker-app-stat-value">{formatKes(report.commission_kes)}</span>
              <span className="worker-app-stat-label">Commission</span>
            </div>
            <div className="worker-app-stat">
              <span className="worker-app-stat-value">{formatKes(report.wage_kes)}</span>
              <span className="worker-app-stat-label">Wage</span>
            </div>
            <div className="worker-app-stat">
              <span className="worker-app-stat-value">{formatKes(report.advances_kes)}</span>
              <span className="worker-app-stat-label">Advances</span>
            </div>
            <div className="worker-app-stat">
              <span className="worker-app-stat-value">{formatKes(report.net_pay_kes)}</span>
              <span className="worker-app-stat-label">To be paid</span>
            </div>
          </div>
          <p className="text-muted small">
            {report.compensation.commission_percent}% of {formatKes(report.collected_kes)} collected
            {report.compensation.wage_type !== 'none'
              ? ` · ${report.compensation.wage_type_label} ${formatKes(report.compensation.wage_kes)}`
              : ''}
            {' · '}
            {report.jobs} job{report.jobs === 1 ? '' : 's'}
          </p>
          {report.days?.length > 0 && (
            <div className="dashboard-table-wrap table-responsive">
              <table className="table reports-table reports-table--stack mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-end">Income</th>
                    <th className="text-end">Commission</th>
                    <th className="text-end">Advance</th>
                    <th className="text-end">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {report.days.map((row) => (
                    <tr key={row.date}>
                      <td data-label="Date">{row.date}</td>
                      <td data-label="Income" className="text-end">{formatKes(row.income_kes)}</td>
                      <td data-label="Commission" className="text-end">{formatKes(row.commission_kes)}</td>
                      <td data-label="Advance" className="text-end">{formatKes(row.advances_kes)}</td>
                      <td data-label="Net" className="text-end">{formatKes(row.net_pay_kes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {report.advances?.length > 0 && (
            <div className="dashboard-table-wrap table-responsive mt-3">
              <table className="table reports-table reports-table--stack mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Note</th>
                    <th className="text-end">Advance</th>
                  </tr>
                </thead>
                <tbody>
                  {report.advances.map((advance) => (
                    <tr key={advance.id}>
                      <td data-label="Date">{advance.business_date}</td>
                      <td data-label="Note">{advance.notes || '—'}</td>
                      <td data-label="Advance" className="text-end">{formatKes(advance.amount_kes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default WorkerPayoutsPanel
