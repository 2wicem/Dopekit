const STORAGE_KEY = 'dopekit.salonOffline.v1'
const OFFLINE_EVENT = 'dopekit-salon-offline'

const READ_PREFIXES = [
  '/products/owner/',
  '/products/reports/',
  '/products/technician/services',
]

const emptyState = () => ({
  user: null,
  sessionSavedAt: '',
  entries: {},
})

let activeUser = null
let offlineNotice = null

const pathnameOf = (path) => {
  const queryAt = path.indexOf('?')
  return queryAt === -1 ? path : path.slice(0, queryAt)
}

const readState = () => {
  if (typeof localStorage === 'undefined') {
    return emptyState()
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '')
    if (!parsed || typeof parsed !== 'object') {
      return emptyState()
    }
    return {
      user: parsed.user || null,
      sessionSavedAt: parsed.sessionSavedAt || '',
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
    }
  } catch {
    return emptyState()
  }
}

const writeState = (state) => {
  if (typeof localStorage === 'undefined') {
    return
  }
  const payload = JSON.stringify(state)
  try {
    localStorage.setItem(STORAGE_KEY, payload)
  } catch {
    const entries = Object.entries(state.entries || {})
    entries.sort((a, b) => (a[1]?.savedAt || '').localeCompare(b[1]?.savedAt || ''))
    const kept = entries.slice(Math.ceil(entries.length / 2))
    const smaller = {
      ...state,
      entries: Object.fromEntries(kept),
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(smaller))
    } catch {
      /* the page still works online when the browser refuses more storage */
    }
  }
}

const emit = () => {
  if (typeof window === 'undefined') {
    return
  }
  window.dispatchEvent(new CustomEvent(OFFLINE_EVENT))
}

export const salonOfflineEvent = OFFLINE_EVENT

export const currentOfflineNotice = () => offlineNotice

export const noteSalonOffline = (savedAt) => {
  const next = savedAt || new Date().toISOString()
  if (!offlineNotice || next < offlineNotice.savedAt) {
    offlineNotice = { savedAt: next }
    emit()
  }
}

export const clearOfflineNotice = () => {
  if (!offlineNotice) {
    return
  }
  offlineNotice = null
  emit()
}

export const clearSalonOffline = () => {
  activeUser = null
  offlineNotice = null
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY)
  }
  emit()
}

export const rememberSalonUser = (user) => {
  activeUser = user || null
  if (!user || user.role !== 'salon_owner') {
    clearSalonOffline()
    activeUser = user || null
    return
  }

  const state = readState()
  if (state.user?.id && state.user.id !== user.id) {
    state.entries = {}
  }
  state.user = user
  state.sessionSavedAt = new Date().toISOString()
  writeState(state)
}

export const isSalonOwnerGet = (path) => {
  if (activeUser?.role !== 'salon_owner') {
    return false
  }
  return READ_PREFIXES.some((prefix) => pathnameOf(path).startsWith(prefix))
}

export const isSalonOwnerMutation = () => activeUser?.role === 'salon_owner'

export const rememberSalonGet = (path, body) => {
  if (!isSalonOwnerGet(path) || !body) {
    return
  }
  try {
    JSON.parse(body)
  } catch {
    return
  }
  const state = readState()
  state.entries[path] = {
    body,
    savedAt: new Date().toISOString(),
  }
  writeState(state)
}

const newestForPath = (entries, path) => {
  const exact = entries[path]
  if (exact?.body) {
    return exact
  }
  const base = pathnameOf(path)
  let newest = null
  Object.entries(entries).forEach(([key, value]) => {
    if (pathnameOf(key) !== base || !value?.body) {
      return
    }
    if (!newest || (value.savedAt || '') > (newest.savedAt || '')) {
      newest = value
    }
  })
  return newest
}

export const fallbackSalonGet = (path) => {
  const state = readState()
  if (pathnameOf(path) === '/products/auth/me/') {
    if (state.user?.role !== 'salon_owner') {
      return null
    }
    activeUser = state.user
    return {
      body: JSON.stringify({ user: state.user }),
      savedAt: state.sessionSavedAt || new Date().toISOString(),
    }
  }

  if (state.user?.role !== 'salon_owner') {
    return null
  }
  activeUser = state.user
  if (!isSalonOwnerGet(path)) {
    return null
  }
  return newestForPath(state.entries, path)
}
