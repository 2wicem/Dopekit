const technicianName = (booking) =>
  booking.slot?.worker_name || booking.preferred_worker_name || 'Technician to assign'

const whenLabel = (booking) => {
  if (booking.slot?.date) {
    return `${booking.slot.date} · ${booking.slot.label}`
  }
  if (booking.requested_date) {
    return `${booking.requested_date} · time to confirm`
  }
  return 'Time to confirm'
}

const OwnerBookingsPanel = ({ bookings, loading, highlightId }) => {
  if (loading) {
    return <p className="text-muted dashboard-empty">Loading bookings…</p>
  }

  if (!bookings.length) {
    return (
      <p className="text-muted dashboard-empty">
        No online bookings yet. When a client books one of your technicians, you and that
        technician both get an SMS and an email.
      </p>
    )
  }

  return (
    <ul className="owner-booking-list">
      {bookings.map((booking) => (
        <li
          key={booking.id}
          id={`owner-booking-${booking.id}`}
          className={`owner-booking-card${highlightId === booking.id ? ' is-highlight' : ''}`}
        >
          <div className="owner-booking-card-top">
            <strong>{booking.name}</strong>
            <span className={`owner-booking-status is-${booking.status}`}>{booking.status}</span>
          </div>
          <p>
            {booking.service || 'Service'}
            {' · '}
            {technicianName(booking)}
          </p>
          <p>
            {whenLabel(booking)}
            {booking.salon_name ? ` · ${booking.salon_name}` : ''}
          </p>
          <p className="owner-booking-phone">{booking.phone}</p>
        </li>
      ))}
    </ul>
  )
}

export default OwnerBookingsPanel
