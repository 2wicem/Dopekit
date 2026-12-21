/* eslint-disable react/prop-types */
import { createContext, useCallback, useEffect, useMemo, useState } from 'react'

import { apiFetch, ensureCsrfCookie, isOfflineResponse } from '../config/api'
import { clearSalonOffline, rememberSalonUser } from '../utils/salonOfflineCache'

export const AuthContext = createContext(null)

const AUTH_BASE = '/products/auth'

async function parseResponse(response) {
  const text = await response.text()
  let data = {}

  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      throw new Error(
        response.ok
          ? 'Invalid response from server.'
          : `Server error (${response.status}). Make sure Django is running on port 8000.`
      )
    }
  } else if (!response.ok) {
    throw new Error(
      'Cannot reach the server. Start the backend: python manage.py runserver 0.0.0.0:8000'
    )
  }

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.')
  }

  return data
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async ({ silent = false } = {}) => {
    try {
      const response = await apiFetch(`${AUTH_BASE}/me/`, { timeoutMs: 5000 })
      const text = await response.text()
      const data = text ? JSON.parse(text) : {}

      if (response.ok) {
        const nextUser = data.user ?? null
        if (!isOfflineResponse(response)) {
          rememberSalonUser(nextUser)
        }
        setUser(nextUser)
        return nextUser
      }

      if (!silent) {
        setUser(null)
      }
    } catch {
      if (!silent) {
        setUser(null)
      }
    }

    return null
  }, [])

  useEffect(() => {
    Promise.all([ensureCsrfCookie().catch(() => null), refreshUser()])
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [refreshUser])

  const login = useCallback(async ({ email, password }) => {
    await ensureCsrfCookie()
    const response = await apiFetch(`${AUTH_BASE}/login/`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    const data = await parseResponse(response)
    setUser(data.user)
    return data
  }, [])

  const register = useCallback(async (form) => {
    await ensureCsrfCookie()
    const response = await apiFetch(`${AUTH_BASE}/register/`, {
      method: 'POST',
      body: JSON.stringify(form),
    })
    const data = await parseResponse(response)
    setUser(data.user)
    return data
  }, [])

  const loginWithGoogle = useCallback(async ({ credential, account_type }) => {
    await ensureCsrfCookie()
    const response = await apiFetch(`${AUTH_BASE}/google/`, {
      method: 'POST',
      body: JSON.stringify({ credential, account_type }),
    })
    const data = await parseResponse(response)
    setUser(data.user)
    return data
  }, [])

  const logout = useCallback(async () => {
    const response = await apiFetch(`${AUTH_BASE}/logout/`, {
      method: 'POST',
    })
    await parseResponse(response)
    clearSalonOffline()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, loginWithGoogle, logout, refreshUser, setUser }),
    [user, loading, login, register, loginWithGoogle, logout, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
