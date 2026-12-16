import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ACCOUNT_TYPES, parseSignupAccountType } from '../constants/accountTypes'
import { TECHNICIAN_SPECIALTIES } from '../constants/technicianSpecialties'
import { useAuth } from '../context/useAuth'
import { resolvePostAuthDestination, withRedirect } from '../utils/redirect'
import { PASSWORD_HINT, validatePassword } from '../utils/passwordRules'
import { apiFetch } from '../config/api'
import BrandLogo from './BrandLogo'
import GoogleSignIn from './GoogleSignIn'
import PasswordInput from './PasswordInput'
import SuccessPopup from './SuccessPopup'
import './css/Signup.css'

const SIGNUP_CONFIG_PATH = '/products/auth/signup-config/'

const emptyTechnicianFields = {
  technician_type: 'salon',
  technician_invite_code: '',
  phone_otp: '',
  technician_specialty: '',
  technician_experience_years: '',
  technician_reference_name: '',
  technician_reference_phone: '',
  technician_application_note: '',
  staff_authorized: false,
}

const Signup = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectTo = searchParams.get('redirect')
  const { register, loginWithGoogle } = useAuth()
  const prefilledType = parseSignupAccountType(searchParams.get('type'))
  const [allowTechnicianSignup, setAllowTechnicianSignup] = useState(true)
  const [requireTechnicianApproval, setRequireTechnicianApproval] = useState(true)
  const [requireTechnicianPhoneOtp, setRequireTechnicianPhoneOtp] = useState(false)
  const [googleClientId, setGoogleClientId] = useState('')
  const [otpSending, setOtpSending] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [accountType, setAccountType] = useState('client')
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    ...emptyTechnicianFields,
  })
  const [status, setStatus] = useState(null)
  const [successPopup, setSuccessPopup] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    apiFetch(SIGNUP_CONFIG_PATH)
      .then((response) => response.json())
      .then((data) => {
        const allowed = data.allow_technician_signup !== false
        setAllowTechnicianSignup(allowed)
        setRequireTechnicianApproval(data.require_technician_approval === true)
        setRequireTechnicianPhoneOtp(data.require_technician_phone_otp !== false)
        setGoogleClientId(data.google_signin_enabled ? data.google_client_id || '' : '')
        const nextType =
          prefilledType === 'salon_owner'
            ? 'salon_owner'
            : allowed && prefilledType === 'technician'
              ? 'technician'
              : 'client'
        setAccountType(nextType)
      })
      .catch(() => {
        setAllowTechnicianSignup(true)
        setAccountType(prefilledType === 'salon_owner' ? 'salon_owner' : prefilledType)
      })
  }, [prefilledType])

  const accountMeta = ACCOUNT_TYPES[accountType]
  const accountOptions = allowTechnicianSignup
    ? Object.values(ACCOUNT_TYPES)
    : [ACCOUNT_TYPES.client, ACCOUNT_TYPES.salon_owner]
  const isTechnicianSignup = accountType === 'technician'
  const isSalonTechnician = form.technician_type === 'salon'

  const handleSendOtp = async () => {
    if (!form.phone.trim()) {
      setStatus({ type: 'error', message: 'Enter your phone number first.' })
      return
    }

    setOtpSending(true)
    setStatus(null)
    try {
      const response = await apiFetch('/products/auth/technician/send-otp/', {
        method: 'POST',
        body: JSON.stringify({ phone: form.phone.trim() }),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Could not send verification code.')
      }
      setOtpSent(true)
      setStatus({
        type: 'success',
        message: data.debug_otp
          ? `Code sent (dev: ${data.debug_otp})`
          : data.message || 'Verification code sent.',
      })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setOtpSending(false)
    }
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  const handleAccountTypeChange = (nextType) => {
    setAccountType(nextType)
    setStatus(null)
    if (nextType !== 'technician') {
      setForm((current) => ({ ...current, ...emptyTechnicianFields }))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setStatus(null)

    const passwordError = validatePassword(form.password)
    if (passwordError) {
      setStatus({ type: 'error', message: passwordError })
      setLoading(false)
      return
    }

    if (isTechnicianSignup) {
      if (requireTechnicianPhoneOtp && !form.phone_otp.trim()) {
        setStatus({ type: 'error', message: 'Enter the SMS verification code sent to your phone.' })
        setLoading(false)
        return
      }
      if (isSalonTechnician && !form.technician_invite_code.trim()) {
        setStatus({ type: 'error', message: 'Enter the salon invite code from your branch manager.' })
        setLoading(false)
        return
      }
      if (!form.staff_authorized) {
        setStatus({
          type: 'error',
          message: isSalonTechnician
            ? 'Confirm that you are authorized to apply as salon staff.'
            : 'Confirm that your freelance application details are accurate.',
        })
        setLoading(false)
        return
      }
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      password: form.password,
      account_type: accountType,
    }

    if (isTechnicianSignup) {
      Object.assign(payload, {
        technician_type: form.technician_type,
        phone_otp: form.phone_otp.trim(),
        technician_invite_code: form.technician_invite_code.trim(),
        technician_specialty: form.technician_specialty,
        technician_experience_years: form.technician_experience_years,
        technician_reference_name: form.technician_reference_name.trim(),
        technician_reference_phone: form.technician_reference_phone.trim(),
        technician_application_note: form.technician_application_note.trim(),
        staff_authorized: form.staff_authorized,
      })
    }

    try {
      const data = await register(payload)
      const isFreelanceApproval =
        isTechnicianSignup && form.technician_type === 'freelance' && data.user?.technician_pending

      if (isFreelanceApproval) {
        const email = data.user?.email || form.email.trim()
        setSuccessPopup({
          title: 'Approval request sent',
          message: data.followup_email_sent
            ? `A follow-up email is on its way to ${email}.`
            : 'Your freelance approval request is with the platform admin. We could not send the follow-up email just now.',
          destination: resolvePostAuthDestination(data.user, redirectTo),
        })
        return
      }

      setStatus({ type: 'success', message: data.message })
      setTimeout(() => navigate(resolvePostAuthDestination(data.user, redirectTo)), 1200)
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
        const data = await loginWithGoogle({ credential, account_type: accountType })
        setStatus({ type: 'success', message: data.message })
        setTimeout(() => navigate(resolvePostAuthDestination(data.user, redirectTo)), 800)
      } catch (error) {
        setStatus({ type: 'error', message: error.message })
      } finally {
        setLoading(false)
      }
    },
    [accountType, loginWithGoogle, navigate, redirectTo]
  )

  return (
    <section className="section-band section-band--alt signup-page">
      <div className="container">
        <div className="signup-card mx-auto">
          <div className="signup-card-header text-center">
            <BrandLogo size="md" />
            <h1 className="signup-title">{accountMeta.signupTitle}</h1>
            <p className="signup-subtitle">{accountMeta.signupSubtitle}</p>
          </div>

          <div className="signup-card-body">
            {allowTechnicianSignup && (
              <div
                className="signup-account-switch"
                role="group"
                aria-label="Choose account type"
              >
                {accountOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`signup-account-option${
                      accountType === option.value ? ' is-active' : ''
                    }`}
                    aria-pressed={accountType === option.value}
                    onClick={() => handleAccountTypeChange(option.value)}
                  >
                    <span className="signup-account-option-label">{option.label}</span>
                    <span className="signup-account-option-hint">{option.shortLabel}</span>
                  </button>
                ))}
              </div>
            )}

            {status && (
              <div className={`alert alert-${status.type === 'success' ? 'success' : 'danger'}`}>
                {status.message}
              </div>
            )}

            {!isTechnicianSignup && googleClientId && (
              <>
                <GoogleSignIn
                  clientId={googleClientId}
                  onCredential={handleGoogle}
                  disabled={loading}
                />
                <p className="signup-or">or sign up with email</p>
              </>
            )}

            <form onSubmit={handleSubmit} className="signup-form">
              <div className="mb-3">
                <label htmlFor="signup-name" className="form-label">
                  Name <span className="signup-optional">(optional)</span>
                </label>
                <input
                  type="text"
                  className="form-control signup-input"
                  id="signup-name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  autoComplete="name"
                  placeholder="e.g. Jane"
                />
              </div>

              <div className="mb-3">
                <label htmlFor="signup-email" className="form-label">
                  Email
                </label>
                <input
                  type="email"
                  className="form-control signup-input"
                  id="signup-email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>

              {isTechnicianSignup && (
              <div className="mb-3">
                <label htmlFor="signup-phone" className="form-label">
                  Phone
                </label>
                <div className="signup-phone-row">
                  <input
                    type="tel"
                    className="form-control signup-input"
                    id="signup-phone"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="e.g. 0790331108"
                    required
                  />
                  {requireTechnicianPhoneOtp && (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={handleSendOtp}
                      disabled={otpSending || !form.phone.trim()}
                    >
                      {otpSending ? 'Sending…' : otpSent ? 'Resend code' : 'Send code'}
                    </button>
                  )}
                </div>
              </div>
              )}

              {isTechnicianSignup && requireTechnicianPhoneOtp && (
                <div className="mb-3">
                  <label htmlFor="signup-phone-otp" className="form-label">
                    SMS verification code
                  </label>
                  <input
                    type="text"
                    className="form-control signup-input"
                    id="signup-phone-otp"
                    name="phone_otp"
                    value={form.phone_otp}
                    onChange={handleChange}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="6-digit code"
                    required
                  />
                </div>
              )}

              {isTechnicianSignup && (
                <div className="signup-verification-block">
                  <h2 className="signup-verification-title">Technician verification</h2>
                  <p className="signup-verification-lead">
                    {isSalonTechnician
                      ? 'Salon team members join with a branch invite code. Your salon owner can also add you directly from My salons, with no platform approval.'
                      : 'Freelance technicians are verified by phone and reviewed by platform admin before they can accept bookings.'}
                  </p>

                  <fieldset className="signup-technician-type mb-3">
                    <legend className="form-label">How are you joining?</legend>
                    <div className="signup-technician-type-options">
                      <label className="signup-technician-type-option">
                        <input
                          type="radio"
                          name="technician_type"
                          value="salon"
                          checked={form.technician_type === 'salon'}
                          onChange={handleChange}
                        />
                        <span>
                          <strong>Salon team</strong>
                          <small>I work at a salon on Dopekit</small>
                        </span>
                      </label>
                      <label className="signup-technician-type-option">
                        <input
                          type="radio"
                          name="technician_type"
                          value="freelance"
                          checked={form.technician_type === 'freelance'}
                          onChange={handleChange}
                        />
                        <span>
                          <strong>Freelance</strong>
                          <small>I work independently</small>
                        </span>
                      </label>
                    </div>
                  </fieldset>

                  {isSalonTechnician && (
                    <div className="mb-3">
                      <label htmlFor="signup-invite-code" className="form-label">
                        Salon invite code
                      </label>
                      <input
                        type="text"
                        className="form-control signup-input"
                        id="signup-invite-code"
                        name="technician_invite_code"
                        value={form.technician_invite_code}
                        onChange={handleChange}
                        autoComplete="off"
                        placeholder="From your branch manager"
                        required
                      />
                    </div>
                  )}

                  <div className="mb-3">
                    <label htmlFor="signup-specialty" className="form-label">
                      Primary specialty
                    </label>
                    <select
                      id="signup-specialty"
                      name="technician_specialty"
                      className="form-select signup-input site-select"
                      value={form.technician_specialty}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select your specialty</option>
                      {TECHNICIAN_SPECIALTIES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-experience" className="form-label">
                      Years of experience
                    </label>
                    <input
                      type="number"
                      className="form-control signup-input"
                      id="signup-experience"
                      name="technician_experience_years"
                      value={form.technician_experience_years}
                      onChange={handleChange}
                      min="0"
                      max="50"
                      inputMode="numeric"
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-reference-name" className="form-label">
                      {isSalonTechnician ? 'Salon reference name' : 'Professional reference name'}
                    </label>
                    <input
                      type="text"
                      className="form-control signup-input"
                      id="signup-reference-name"
                      name="technician_reference_name"
                      value={form.technician_reference_name}
                      onChange={handleChange}
                      placeholder={
                        isSalonTechnician ? 'Supervisor or salon manager' : 'Previous employer or mentor'
                      }
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-reference-phone" className="form-label">
                      Reference phone
                    </label>
                    <input
                      type="tel"
                      className="form-control signup-input"
                      id="signup-reference-phone"
                      name="technician_reference_phone"
                      value={form.technician_reference_phone}
                      onChange={handleChange}
                      inputMode="tel"
                      placeholder="e.g. 0790331108"
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="signup-application-note" className="form-label">
                      Short note <span className="signup-optional">(optional)</span>
                    </label>
                    <textarea
                      id="signup-application-note"
                      name="technician_application_note"
                      className="form-control signup-input"
                      value={form.technician_application_note}
                      onChange={handleChange}
                      rows={3}
                      maxLength={500}
                      placeholder="Training, previous salon, or anything that helps us verify you"
                    />
                  </div>

                  <label className="signup-checkbox">
                    <input
                      type="checkbox"
                      name="staff_authorized"
                      checked={form.staff_authorized}
                      onChange={handleChange}
                      required
                    />
                    <span>
                      {isSalonTechnician
                        ? 'I confirm I am authorized to apply as salon staff at the branch matching my invite code.'
                        : 'I confirm my freelance application details are accurate and I am ready for platform review.'}
                    </span>
                  </label>
                </div>
              )}

              <div className="mb-4">
                <label htmlFor="signup-password" className="form-label">
                  Password
                </label>
                <PasswordInput
                  id="signup-password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <p className="signup-password-hint">{PASSWORD_HINT}</p>
              </div>

              {isTechnicianSignup && requireTechnicianApproval && (
                <p className="signup-team-note">
                  {isSalonTechnician
                    ? 'A valid invite code adds you to that salon immediately. Freelance work still needs platform admin approval.'
                    : 'Freelance applications go to platform admin for verification.'}
                </p>
              )}

              <button type="submit" className="btn btn-primary w-100 signup-submit" disabled={loading}>
                {loading ? 'Creating account...' : accountMeta.submitLabel}
              </button>
            </form>

            <p className="signup-footer-text text-center mb-0">
              Already have an account?{' '}
              <Link to={withRedirect('/login', redirectTo)} className="signup-link">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
      {successPopup && (
        <SuccessPopup
          title={successPopup.title}
          message={successPopup.message}
          onClose={() => navigate(successPopup.destination)}
        />
      )}
    </section>
  )
}

export default Signup
