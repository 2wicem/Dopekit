const STORAGE_PREFIX = 'dopekit_pw_reset_'

export const saveResetSession = ({ identifier, channel, maskedDestination, debugOtp }) => {
  sessionStorage.setItem(`${STORAGE_PREFIX}identifier`, identifier)
  sessionStorage.setItem(`${STORAGE_PREFIX}channel`, channel)
  sessionStorage.setItem(`${STORAGE_PREFIX}masked`, maskedDestination || '')
  if (debugOtp) {
    sessionStorage.setItem(`${STORAGE_PREFIX}debug_otp`, debugOtp)
  } else {
    sessionStorage.removeItem(`${STORAGE_PREFIX}debug_otp`)
  }
}

export const loadResetSession = () => ({
  identifier: sessionStorage.getItem(`${STORAGE_PREFIX}identifier`) || '',
  channel: sessionStorage.getItem(`${STORAGE_PREFIX}channel`) || 'email',
  maskedDestination: sessionStorage.getItem(`${STORAGE_PREFIX}masked`) || '',
  debugOtp: sessionStorage.getItem(`${STORAGE_PREFIX}debug_otp`) || '',
})

export const clearResetSession = () => {
  sessionStorage.removeItem(`${STORAGE_PREFIX}identifier`)
  sessionStorage.removeItem(`${STORAGE_PREFIX}channel`)
  sessionStorage.removeItem(`${STORAGE_PREFIX}masked`)
  sessionStorage.removeItem(`${STORAGE_PREFIX}debug_otp`)
}
