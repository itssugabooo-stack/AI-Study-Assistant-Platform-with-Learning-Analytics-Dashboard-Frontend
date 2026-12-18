import { useEffect, useRef, useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import EmailRequestForm from '../components/EmailRequestForm'
import PasswordField from '../components/PasswordField'
import RouteLink from '../components/RouteLink'
import { getGoogleAuthConfig, loginUser, requestRegistration } from '../api/auth'
import { googleErrorMessage, googleSignInTimeoutMs, startGoogleFlow } from '../security/googleFlow'
import useResource from '../useResource'

const SLOW_THRESHOLD = 5_000
const REQUEST_LIMIT = 20_000

function signInError(error) {
  if (error.status === 401) return 'The email or password is incorrect.'
  if (error.status === 429) return 'Too many sign-in attempts. Wait a moment and try again.'
  if (!navigator.onLine) return 'You’re offline. Check your connection and try again.'
  if (error instanceof TypeError) return 'StudyPilot couldn’t reach the service. Try again in a moment.'
  return 'The sign-in service is unavailable. Try again in a moment.'
}

function LoginPage({ mode, returnPath, sessionExpired, authNotice, onModeChange, onBack, onLogin, theme, onToggleTheme }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [progress, setProgress] = useState('')
  const [error, setError] = useState(null)
  const [googleProgress, setGoogleProgress] = useState('')
  const googlePending = Boolean(googleProgress)
  const [googleError, setGoogleError] = useState('')
  const activeRequest = useRef(null)
  const googleConfig = useResource(getGoogleAuthConfig, undefined, googleSignInTimeoutMs)
  // The start endpoint checks availability too. A failed lookup is not a disabled provider.
  const showGoogle = googleConfig.data?.enabled !== false
  const isSignup = mode === 'signup'

  useEffect(() => () => {
    activeRequest.current?.abort()
  }, [mode])

  function switchMode(nextMode) {
    activeRequest.current?.abort()
    activeRequest.current = null
    setProgress('')
    setError(null)
    setGoogleProgress('')
    setGoogleError('')
    setPassword('')
    onModeChange(nextMode)
  }

  function handleBack() {
    activeRequest.current?.abort()
    activeRequest.current = null
    onBack()
  }

  async function handleGoogle() {
    if (activeRequest.current) return
    const controller = new AbortController()
    activeRequest.current = controller
    setGoogleProgress('Opening Google...')
    setGoogleError('')
    setError(null)
    const slowTimer = setTimeout(() => {
      if (!controller.signal.aborted) setGoogleProgress('Still connecting to Google...')
    }, SLOW_THRESHOLD)
    try {
      await startGoogleFlow({ mode, returnPath, signal: controller.signal })
    } catch (failure) {
      if (controller.signal.aborted || activeRequest.current !== controller) return
      setGoogleError(googleErrorMessage(failure, 'sign-in'))
      setGoogleProgress('')
      activeRequest.current = null
    } finally {
      clearTimeout(slowTimer)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (activeRequest.current || isSignup) return

    setError(null)
    setGoogleError('')
    const cleanEmail = email.trim()

    const controller = new AbortController()
    const { signal } = controller
    activeRequest.current = controller
    let timedOut = false
    setProgress('Signing in…')

    const slowTimer = setTimeout(() => {
      if (!signal.aborted) setProgress('StudyPilot is taking longer than usual. Still trying…')
    }, SLOW_THRESHOLD)
    const timeout = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, REQUEST_LIMIT)

    try {
      const startedAt = performance.now()
      try {
        await loginUser(cleanEmail, password, { signal })
      } finally {
        performance.measure('StudyPilot login JSON', { start: startedAt, end: performance.now() })
      }
      onLogin()
    } catch (requestError) {
      if (activeRequest.current !== controller || (signal.aborted && !timedOut)) return

      setError({
        message: timedOut ? 'StudyPilot took too long to respond. Try again.' : signInError(requestError),
        retry: timedOut || (requestError.status !== 401 && requestError.status !== 429),
        field: requestError.status === 401 ? 'credentials' : undefined,
      })
    } finally {
      clearTimeout(slowTimer)
      clearTimeout(timeout)
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setProgress('')
      }
    }
  }

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} onBack={handleBack}>
          <h1>{isSignup ? 'Create an account' : 'Sign in'}</h1>
          <p className="sp-muted">{isSignup ? 'Start studying from your own PDFs.' : 'Open your study workspace.'}</p>
          {sessionExpired && (
            <p className="sp-auth-session-notice" role="alert">Your session expired. Sign in to continue.</p>
          )}
          {authNotice && <p className="sp-auth-session-notice" role="status">{authNotice}</p>}
          {showGoogle && (
            <div className="sp-google-sign-in">
              <button className="sp-google-button" type="button" onClick={handleGoogle}
                disabled={googlePending || Boolean(progress)} aria-busy={googlePending}>
                <img src="/images/google-g.png" width="18" height="18" alt="" />
                <span aria-live="polite">{googleProgress || 'Continue with Google'}</span>
              </button>
              {googleError && <p className="sp-error" role="alert">{googleError}</p>}
              <div className="sp-auth-divider" aria-hidden="true">or</div>
            </div>
          )}
          {isSignup ? <EmailRequestForm send={requestRegistration} /> : <form onSubmit={handleSubmit}>
            <label className="sp-field">
              Email address
              <input name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={error?.field === 'credentials'} aria-describedby={error?.field === 'credentials' ? 'auth-error' : undefined} />
            </label>
            <PasswordField key={mode} label="Password" name="password" autoComplete="current-password"
              required value={password} onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error?.field === 'credentials'}
              aria-describedby={error?.field === 'credentials' ? 'auth-error' : undefined} />
            <div className="sp-auth-recovery"><RouteLink className="sp-text-button" to="/forgot-password">Forgot password?</RouteLink></div>
            <div className="sp-form-message">
              <p role="status">{progress}</p>
              {error && <p role="alert" id="auth-error">{error.message}</p>}
            </div>
            <button className="sp-button sp-primary sp-auth-submit" type="submit" disabled={googlePending || Boolean(progress)}>
              {progress ? 'Signing in…' : error?.retry ? 'Try again' : 'Sign in'}
            </button>
          </form>}
          <p className="sp-auth-switch">
            {isSignup ? 'Already have an account?' : 'New to StudyPilot?'}
            {' '}
            <button type="button" className="sp-text-button" onClick={() => switchMode(isSignup ? 'login' : 'signup')}>
              {isSignup ? 'Sign in' : 'Create an account'}
            </button>
          </p>
    </AuthLayout>
  )
}

export default LoginPage
