export const SALON_LOCATION = "At the salon's location"

export const SERVICE_VENUES = [
  {
    value: 'indoor',
    label: 'At the salon',
    hint: "Visit the salon's location",
    icon: 'fa-solid fa-store',
  },
  {
    value: 'outdoor',
    label: 'Outdoor',
    hint: 'Mobile service at your location',
    icon: 'fa-solid fa-house-chimney',
  },
]

export const venueLabel = (venue) =>
  SERVICE_VENUES.find((item) => item.value === venue)?.label || venue

export const venueLocationLabel = (venue) =>
  venue === 'outdoor' ? 'Your address' : 'Salon location'

export const venueLocationPlaceholder = (venue) =>
  venue === 'outdoor'
    ? 'E.g. Westlands, Nairobi — building & apartment'
    : ''

export const resolveBookingLocation = (venue, clientLocation = '') =>
  venue === 'indoor' ? SALON_LOCATION : clientLocation.trim()
