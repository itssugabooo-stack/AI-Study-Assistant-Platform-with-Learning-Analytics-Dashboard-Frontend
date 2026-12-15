import { apiGet, apiPatch, apiPost, getToken, removeToken, setToken } from './client'

export async function loginUser(email, password, { signal } = {}) {
  const data = await apiPost('/auth/login', { email, password }, { auth: false, signal })
  signal?.throwIfAborted()

  if (typeof data?.access_token !== 'string' || !data.access_token) {
    throw new Error('The service returned an incomplete sign-in response.')
  }

  setToken(data.access_token)
  return data
}

export function registerUser(verificationToken, fullName, password, { signal } = {}) {
  return apiPost('/users/register', {
    verification_token: verificationToken,
    full_name: fullName,
    password,
  }, { auth: false, signal })
}

export function getPasswordEmailConfig({ signal } = {}) {
  return apiGet('/auth/password-email/config', { auth: false, signal })
}

export function checkEmailLink(token, purpose, { signal } = {}) {
  return apiPost('/auth/email-link/check', { token, purpose }, { auth: false, signal })
}

export function requestRegistration(email, { signal, resendKey } = {}) {
  return apiPost('/auth/register/start', { email, resend_key: resendKey }, { auth: false, signal })
}

export function requestPasswordReset(email, { signal, resendKey } = {}) {
  return apiPost('/auth/password/reset/start', { email, resend_key: resendKey }, { auth: false, signal })
}

export function finishPasswordReset(token, newPassword, { signal } = {}) {
  return apiPost('/auth/password/reset/finish', {
    token, new_password: newPassword,
  }, { auth: false, signal })
}

export function getCurrentUser(options) {
  return apiGet('/users/me', options)
}

export function updateProfileName(fullName, options) {
  return apiPatch('/users/me', { full_name: fullName }, options)
}

export async function changePassword(currentPassword, newPassword, { signal } = {}) {
  const previousToken = getToken()
  const data = await apiPost('/users/me/password', {
    current_password: currentPassword,
    new_password: newPassword,
  }, { signal })
  signal?.throwIfAborted()

  if (typeof data?.access_token !== 'string' || !data.access_token) {
    throw new Error('The service did not confirm the password change.')
  }

  if (previousToken && getToken() === previousToken) setToken(data.access_token)
}

export function logoutUser() {
  removeToken()
}

export function deleteAccount(password, options) {
  return apiPost('/users/me/delete', { password }, options)
}

export function getGoogleAuthConfig({ signal } = {}) {
  return apiGet('/auth/google/config', { auth: false, signal })
}

export function startGoogleAuth(body, { signIn, signal }) {
  return apiPost(signIn ? '/auth/google/start' : '/users/me/google/start', body, { auth: !signIn, signal })
}

export function finishGoogleAuth(body, { signIn, signal }) {
  return apiPost(signIn ? '/auth/google/finish' : '/users/me/google/finish', body, { auth: !signIn, signal })
}
