/* eslint-disable react/prop-types */
import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { todayIso } from '../constants/slots'
import { apiFetch } from '../config/api'
import TechnicianPhone from './TechnicianPhone'
import './css/TechnicianSchedule.css'

const formatDayHeader = (isoDate) => {
  const date = new Date(`${isoDate}T12:00:00`)
  const today = todayIso()
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowIso = tomorrow.toISOString().slice(0, 10)

  if (isoDate === today) {
    return 'Today'
  }
  if (isoDate === tomorrowIso) {
    return 'Tomorrow'
  }

  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })
}

const slotStatusLabel = (status) => {
  if (status === 'available') {
    return 'Open'
  }
  if (status === 'booked') {
    return 'Booked'
  }
  return 'Off'
}

const TechnicianScheduleModal = ({ worker, salonId = null, onClose, onBookSlot }) => {
  const modalId = `technician-schedule-${useId().replace(/:/g, '')}`
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [scheduleData, setScheduleData] = useState(null)

  const loadSchedule = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await apiFetch(`/products/workers/${worker.id}/schedule/?days=7`)
      const text = await response.text()
      const data = text ? JSON.parse(text) : {}

      if (!response.ok) {
        throw new Error(data.error || 'Could not load schedule.')
      }

      setScheduleData(data)
    } catch (err) {
      setScheduleData(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [worker.id])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  useEffect(() => {
    document.body.classList.add('modal-open')
    document.body.style.overflow = 'hidden'

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.classList.remove('modal-open')
      document.body.style.removeProperty('overflow')
    }
  }, [onClose])

  const handleSlotBook = (dayDate, slot) => {
    if (slot.status !== 'available' || !slot.id) {
      return
    }

    onBookSlot?.({
      date: dayDate,
      slotId: slot.id,
      salonId: salonId ?? worker.salon_id ?? null,
    })
  }

  const visibleDays = scheduleData?.schedule ?? []

  const modal = (
    <>
      <div
        className="modal fade technician-schedule-modal show"
        id={modalId}
        tabIndex="-1"
        role="dialog"
        aria-labelledby={`${modalId}-label`}
        style={{ display: 'block' }}
      >
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable technician-schedule-dialog">
          <div className="modal-content technician-schedule-content">
            <div className="modal-header">
              <div>
                <p className="technician-schedule-eyebrow">Availability</p>
                <h2 className="modal-title" id={`${modalId}-label`}>
                  {worker.name}&apos;s schedule
                </h2>
                <p className="technician-schedule-sub">
                  Next {scheduleData?.days ?? 7} days · hours are open unless booked or marked off
                </p>
                <TechnicianPhone
                  phone={worker.phone || scheduleData?.worker?.phone}
                  className="technician-schedule-phone"
                />
              </div>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>

            <div className="modal-body">
              {loading && <p className="technician-schedule-status">Loading schedule…</p>}

              {!loading && error && (
                <div className="technician-schedule-status technician-schedule-status--error">
                  <p>{error}</p>
                  <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadSchedule}>
                    Try again
                  </button>
                </div>
              )}

              {!loading && !error && scheduleData && (
                <>
                  <p className="technician-schedule-summary">
                    {scheduleData.open_slots > 0
                      ? `${scheduleData.open_slots} open slot${scheduleData.open_slots === 1 ? '' : 's'} this week`
                      : 'No open slots this week — they are booked or the technician marked them off'}
                  </p>

                  {worker.services?.length > 0 && (
                    <div className="technician-schedule-menu">
                      <h3 className="technician-schedule-day-title">Price menu</h3>
                      <ul className="profile-catalogue-list profile-catalogue-list--compact">
                        {worker.services.map((service) => (
                          <li key={service.catalog_id || service.id}>
                            <span>{service.name}</span>
                            <strong>
                              {service.price_kes != null
                                ? `KES ${Number(service.price_kes).toLocaleString()}`
                                : 'Ask'}
                            </strong>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {visibleDays.length === 0 ? (
                    <p className="technician-schedule-empty">No upcoming sessions are scheduled yet.</p>
                  ) : (
                    <div className="technician-schedule-days">
                      {visibleDays.map((day) => (
                        <section key={day.date} className="technician-schedule-day">
                          <h3 className="technician-schedule-day-title">{formatDayHeader(day.date)}</h3>
                          <div className="technician-schedule-slots">
                            {day.slots.map((slot) => (
                                <button
                                  key={`${day.date}-${slot.start_hour}`}
                                  type="button"
                                  className={`technician-schedule-slot is-${slot.status}${
                                    slot.status === 'available' ? ' is-clickable' : ''
                                  }`}
                                  onClick={() => handleSlotBook(day.date, slot)}
                                  disabled={slot.status !== 'available'}
                                  title={
                                    slot.status === 'available'
                                      ? `Book ${slot.label} on ${formatDayHeader(day.date)}`
                                      : slot.status === 'booked'
                                        ? `${slot.label} — already booked`
                                        : `${slot.label} — off`
                                  }
                                >
                                  <span className="technician-schedule-slot-time">{slot.label}</span>
                                  <span className="technician-schedule-slot-status">
                                    {slot.status === 'available' ? 'Tap to book' : slotStatusLabel(slot.status)}
                                  </span>
                                </button>
                              ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="modal-footer technician-schedule-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onBookSlot?.({ salonId: salonId ?? worker.salon_id ?? null })}
              >
                Book with {worker.name}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" onClick={onClose} aria-hidden="true" />
    </>
  )

  return createPortal(modal, document.body)
}

export default TechnicianScheduleModal
