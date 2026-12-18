import { finishGoogleAuth, startGoogleAuth } from '../api/auth'
import { getToken, removeToken, setToken } from '../api/client'
import { authPath, readReturnPath, workspacePaths } from '../routes'

const pendingKey = 'studypilot:google-flow'
const maxAge = 12 * 60_000
const tokenFormat = /^[A-Za-z0-9_-]{43}$/
const sessionChanged = 'Your StudyPilot session changed. Please start again.'
const expired = 'This Google confirmation expired. Please start again.'
const unavailable = 'We could not connect to Google. Please try again.'
// The first public request may need to wake the hosted API.
export const googleSignInTimeoutMs = 90_000

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export async function challengeFor(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return base64Url(new Uint8Array(bytes))
}

export function googleErrorMessage(error, intent) {
  if (error.code === 'google_account_conflict') return 'You already have a StudyPilot account with this email. Sign in with your password, then connect Google in Account.'
  if (error.code === 'google_link_conflict') return 'Choose the Google account with the same email address as your StudyPilot account.'
  if (error.code === 'incorrect_password') return 'That password is incorrect. Try again.'
  if (error.code === 'google_session_changed' || error.status === 401) return sessionChanged
  if (error.code === 'google_browser_unsupported') return 'Google sign-in requires a secure connection and browser storage.'
  if (error.status === 400) return expired
  if (error.status === 403 && intent === 'delete') return 'Choose the Google account connected to StudyPilot to confirm deletion.'
  if (error.status === 403 && intent === 'sign-in') return 'This StudyPilot account is inactive.'
  if (error.status === 409 && intent === 'link') return 'Google is already connected. Return to Account to check.'
  if (error.status === 429) return 'Too many attempts. Wait a moment and try again.'
  if (error.name === 'TimeoutError') return 'StudyPilot took too long to respond. Please try again.'
  return unavailable
}

export async function startGoogleFlow({ intent = 'sign-in', mode = 'login', returnPath, password, signal } = {}) {
  const signIn = intent === 'sign-in'
  const token = getToken()
  if (!signIn && !token) throw Object.assign(new Error(sessionChanged), { code: 'google_session_changed' })
  if (!globalThis.crypto?.subtle) throw Object.assign(new Error(unavailable), { code: 'google_browser_unsupported' })

  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)))
  const browserChallenge = await challengeFor(verifier)
  const session = token ? await challengeFor(token) : null
  signal?.throwIfAborted()
  if (getToken() !== token) throw Object.assign(new Error(sessionChanged), { code: 'google_session_changed' })

  const body = { browser_challenge: browserChallenge }
  if (!signIn) body.intent = intent
  if (intent === 'link') body.current_password = password

  const timeout = AbortSignal.timeout(signIn ? googleSignInTimeoutMs : 25_000)
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  const response = await startGoogleAuth(body, { signIn, signal: requestSignal })
  requestSignal.throwIfAborted()
  if (getToken() !== token) throw Object.assign(new Error(sessionChanged), { code: 'google_session_changed' })

  const url = new URL(response?.authorization_url, window.location.origin)
  if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth' || url.username || url.password) {
    throw new Error('Google did not return a valid sign-in address.')
  }

  // Keep only the short-lived browser verifier and a fingerprint of the current session.
  try {
    window.sessionStorage.setItem(pendingKey, JSON.stringify({
      verifier, intent, session, mode, returnPath, startedAt: Date.now(),
    }))
  } catch {
    throw Object.assign(new Error(unavailable), { code: 'google_browser_unsupported' })
  }
  window.location.assign(url.href)
}

function takePendingFlow() {
  try {
    const raw = window.sessionStorage.getItem(pendingKey)
    window.sessionStorage.removeItem(pendingKey)
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export async function finishGoogleFlow() {
  const { origin, pathname, search, hash } = window.location
  const fragment = new URLSearchParams(hash.slice(1))
  if (search || hash) window.history.replaceState(window.history.state, '', pathname)
  const pending = takePendingFlow()
  const intent = pending?.intent
  const accountAction = intent === 'link' || intent === 'delete'
  const mode = pending?.mode === 'signup' ? 'signup' : 'login'
  const returnPath = readReturnPath(new URL(authPath(mode, pending?.returnPath), origin))
  const backPath = accountAction && getToken() ? workspacePaths.account : authPath(mode, returnPath)
  const fail = (error) => ({ backPath, error })
  const providerError = fragment.get('error')
  if (providerError === 'google_canceled') return fail(accountAction ? 'Google confirmation was canceled. Nothing changed.' : 'Google sign-in was canceled.')
  if (providerError === 'google_sign_in_unavailable') return fail(unavailable)

  const code = fragment.get('code')
  const age = Date.now() - pending?.startedAt
  if (providerError || !tokenFormat.test(code ?? '') || !tokenFormat.test(pending?.verifier ?? '') ||
    (!accountAction && intent !== 'sign-in') || !(age >= 0 && age <= maxAge)) return fail(expired)

  try {
    const token = getToken()
    const session = token ? await challengeFor(token) : null
    if (session !== pending.session || getToken() !== token || (accountAction && !token)) return fail(sessionChanged)

    const body = { code, browser_verifier: pending.verifier }
    if (accountAction) body.intent = intent
    const result = await finishGoogleAuth(body, { signIn: !accountAction, signal: AbortSignal.timeout(25_000) })
    if (getToken() !== token) return fail(sessionChanged)

    if (intent === 'link' && result?.action === 'linked') {
      return { path: workspacePaths.account, notice: 'Google is now connected to your StudyPilot account.' }
    }
    if (intent === 'delete' && result?.action === 'deleted') {
      removeToken()
      return { path: authPath('login'), notice: 'Your StudyPilot account was deleted.' }
    }
    if (intent === 'sign-in' && typeof result?.access_token === 'string' && result.access_token) {
      setToken(result.access_token)
      return { path: returnPath ?? workspacePaths.dashboard }
    }
    return fail(unavailable)
  } catch (error) {
    return fail(googleErrorMessage(error, intent))
  }
}
