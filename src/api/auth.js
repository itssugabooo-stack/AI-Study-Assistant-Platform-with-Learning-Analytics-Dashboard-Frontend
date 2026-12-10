import { apiGet, apiPost, getToken, removeToken, setToken } from './client'

export async function loginUser(email, password, { signal } = {}) {
  const data = await apiPost('/auth/login', { email, password }, { auth: false, signal })
  signal?.throwIfAborted()

  if (typeof data?.access_token !== 'string' || !data.access_token) {
    throw new Error('The service returned an incomplete sign-in response.')
  }

  setToken(data.access_token)
  return data
}

export function registerUser(email, fullName, password, { signal } = {}) {
  return apiPost('/users/register', {
    email,
    full_name: fullName,
    password,
  }, { auth: false, signal })
}

export function getCurrentUser(options) {
  return apiGet('/users/me', options)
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
