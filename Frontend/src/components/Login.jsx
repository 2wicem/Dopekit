import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { apiFetch } from '../config/api'
import { resolvePostAuthDestination } from '../utils/redirect'
import BrandLogo from './BrandLogo'
import GoogleSignIn from './GoogleSignIn'
import PasswordInput from './PasswordInput'
import './css/Signup.css'

const SIGNUP_CONFIG_PATH = '/products/auth/signup-config/'

const resolveDestination = (account, redirectTo) => resolvePostAuthDestination(account, redirectTo)

const Login = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectTo = searchParams.get('redirect')
  const { login, loginWithGoogle, user } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(false)
  const [allowTechnicianSignup, setAllowTechnicianSignup] = useState(false)
  const [googleClientId, setGoogleClientId] = useState('')

  useEffect(() => {
    apiFetch(SIGNUP_CONFIG_PATH)
      .then((response) => response.json())
      .then((data) => {
        setAllowTechnicianSignup(data.allow_technician_signup === true)
        setGoogleClientId(data.google_signin_enabled ? data.google_client_id || '' : '')
      })
      .catch(() => setAllowTechnicianSignup(false))
  }, [])

  useEffect(() => {
    if (user) {
      navigate(resolveDestination(user, redirectTo), { replace: true })
    }
  }, [user, navigate, redirectTo])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setStatus(null)

    try {
      const data = await login(form)
      setStatus({ type: 'success', message: data.message })
      setTimeout(() => navigate(resolveDestination(data.user, redirectTo)), 800)
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = useCallback(
    async (credential) => {
      setLoading(true)
      setStatus(null)
      try {
        const data = await loginWithGoogle({ credential, account_type: 'client' })
        setStatus({ type: 'success', message: data.message })
        setTimeout(() => navigate(resolveDestination(data.user, redirectTo)), 800)
      } catch (error) {
        setStatus({ type: 'error', message: error.message })
      } finally {
        setLoading(false)
      }
    },
    [loginWithGoogle, navigate, redirectTo]
  )

  return (
    <section className="section-band section-band--alt signup-page">
      <div className="container">
        <div className="signup-card mx-auto">
          <div className="signup-card-header text-center">
            <BrandLogo size="md" />
            <h1 className="signup-title">Welcome back</h1>
            <p className="signup-subtitle">
              {redirectTo
                ? 'An account keeps this appointment on your phone. Google is the fastest way in. Use email only if you already set a password.'
                : 'Log in to book services or open your staff dashboard on mobile.'}
            </p>
          </div>

          <div className="signup-card-body">
            {status && (
              <div className={`alert alert-${status.type === 'success' ? 'success' : 'danger'}`}>
                {status.message}
              </div>
            )}

            {googleClientId && (
              <>
                <GoogleSignIn
                  clientId={googleClientId}
                  onCredential={handleGoogle}
                  disabled={loading}
                />
                <p className="signup-or">or log in with email</p>
              </>
            )}

            <form onSubmit={handleSubmit} className="signup-form">
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label">
                  Email or username
                </label>
                <input
                  type="text"
                  className="form-control signup-input"
                  id="login-email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center">
                  <label htmlFor="login-password" className="form-label mb-0">
                    Password
                  </label>
                  <Link to="/forgot-password?channel=phone" className="signup-forgot-link">
                    Forgot password?
                  </Link>
                </div>
                <PasswordInput
                  id="login-password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary w-100 signup-submit" disabled={loading}>
                {loading ? 'Logging in...' : 'Log in'}
              </button>
            </form>

            <p className="signup-footer-text text-center mb-0">
              New here?{' '}
              <Link
                to={redirectTo ? `/signup?redirect=${encodeURIComponent(redirectTo)}` : '/signup'}
                className="signup-link"
              >
                Create an account
              </Link>
            </p>
            {allowTechnicianSignup && (
              <p className="signup-staff-link text-center mb-0">
                Salon team member?{' '}
                <Link to="/signup?type=technician" className="signup-link">
                  Join as a technician
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default Login
