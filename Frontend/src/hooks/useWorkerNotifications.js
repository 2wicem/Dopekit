import { useCallback, useEffect, useRef } from 'react'
import { apiFetch } from '../config/api'

const POLL_MS = 45000

const hasNotificationApi = () =>
  typeof window !== 'undefined' && 'Notification' in window

export const getNotificationPermission = () => {
  if (!hasNotificationApi()) {
    return 'unsupported'
  }
  return Notification.permission
}

export const canNotify = () => getNotificationPermission() === 'granted'

export const requestWorkerNotifications = () => {
  if (!hasNotificationApi()) {
    return Promise.resolve('unsupported')
  }

  if (Notification.permission === 'granted') {
    return Promise.resolve('granted')
  }

  if (Notification.permission === 'denied') {
    return Promise.resolve('denied')
  }

  try {
    const result = Notification.requestPermission()
    if (result && typeof result.then === 'function') {
      return result
    }
    return Promise.resolve(result)
  } catch {
    return Promise.resolve('denied')
  }
}

const notifyNewBooking = (booking, onOpen) => {
  if (!canNotify()) {
    return
  }

  try {
    const when = booking.slot?.label ? ` · ${booking.slot.label}` : ''
    const notification = new Notification('New booking request', {
      body: `${booking.name} — ${booking.service || 'Service'}${when}`,
      tag: `booking-${booking.id}`,
      icon: '/icon.svg',
    })

    notification.onclick = () => {
      window.focus()
      onOpen?.(booking.id)
      notification.close()
    }
  } catch {
    // iOS and some in-app browsers reject Notification after permission checks.
  }
}

export const useWorkerNotifications = ({
  pendingIds = [],
  enabled,
  onOpenBooking,
  pollPath = '/products/bookings/worker/?light=1',
}) => {
  const seenPendingRef = useRef(new Set())
  const initializedRef = useRef(false)

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    if (!initializedRef.current) {
      pendingIds.forEach((id) => seenPendingRef.current.add(id))
      initializedRef.current = true
      return undefined
    }

    pendingIds.forEach((id) => {
      if (!seenPendingRef.current.has(id)) {
        seenPendingRef.current.add(id)
        notifyNewBooking(
          { id, name: 'New client', service: 'Open Bookings to review' },
          onOpenBooking
        )
      }
    })

    return undefined
  }, [pendingIds, enabled, onOpenBooking])

  useEffect(() => {
    if (!enabled || !canNotify()) {
      return undefined
    }

    const poll = async () => {
      try {
        const response = await apiFetch(pollPath)
        if (!response.ok) {
          return
        }
        const data = await response.json()
        const pendingIds = data.pending_ids || []

        pendingIds.forEach((id) => {
          if (!seenPendingRef.current.has(id)) {
            seenPendingRef.current.add(id)
            notifyNewBooking(
              { id, name: 'New client', service: 'Open Bookings to review' },
              onOpenBooking
            )
          }
        })
      } catch {
        // Ignore polling errors
      }
    }

    const timer = setInterval(poll, POLL_MS)
    return () => clearInterval(timer)
  }, [enabled, onOpenBooking, pollPath])
}

export const useNotificationPermission = () => {
  const request = useCallback(() => requestWorkerNotifications(), [])
  return { request, canNotify: canNotify() }
}
