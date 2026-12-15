import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import AuthLayout from '../components/AuthLayout'
import EmailRequestForm from '../components/EmailRequestForm'
import PasswordField from '../components/PasswordField'
import PasswordHint from '../components/PasswordHint'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import { checkEmailLink, finishPasswordReset, registerUser, requestPasswordReset } from '../api/auth'
import { readEmailLink } from '../security/emailLink'
import usePasswordPolicy from '../security/usePasswordPolicy'
import useResource from '../useResource'

export default function EmailAccountPage({ page, ...layout }) {
  const recovery = page === 'password-reset'
  const forgot = page === 'password-forgot'
  const [token] = useState(() => readEmailLink(window.location.hash))
  const [completed, setCompleted] = useState(false)
  const [rejected, setRejected] = useState(false)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const inFlight = useRef(null)
  const policy = usePasswordPolicy(password, !forgot)
  const loadLink = useCallback(({ signal }) => {
    if (forgot || !token) return null
    return checkEmailLink(token, recovery ? 'reset' : 'register', { signal })
  }, [token, forgot, recovery])
  const link = useResource(loadLink)
  const mismatch = Boolean(confirmation) && password !== confirmation
  const unavailable = !token || rejected || link.error?.code === 'invalid_email_link'
  const valid = !unavailable && link.status === 'success'
  const restart = recovery ? '/forgot-password' : '/sign-up'

  useLayoutEffect(() => {
    if (!forgot && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname)
    }
    window.scrollTo(0, 0)
  }, [forgot])

  useEffect(() => () => inFlight.current?.abort(), [])

  async function submit(event) {
    event.preventDefault()
    if (inFlight.current || !valid || !policy.allowed || password !== confirmation || (!recovery && !name.trim())) return
    const controller = new AbortController()
    inFlight.current = controller
    const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), 20_000)
    setPending(true)
    setError('')
    try {
      const options = { signal: controller.signal }
      if (recovery) await finishPasswordReset(token, password, options)
      else await registerUser(token, name.trim(), password, options)
      controller.signal.throwIfAborted()
      setPassword('')
      setConfirmation('')
      setCompleted(true)
    } catch (failure) {
      if (controller.signal.reason?.name === 'AbortError') return
      if (failure.code === 'invalid_email_link') {
        setRejected(true)
        setPassword('')
        setConfirmation('')
      }
      else if (failure.code === 'weak_password' || failure.code === 'common_password') setError(failure.message)
      else setError('We could not complete that request. Try again, or sign in if it already succeeded.')
    } finally {
      clearTimeout(timeout)
      if (controller.signal.reason?.name !== 'AbortError') setPending(false)
      inFlight.current = null
    }
  }

  return (
    <AuthLayout {...layout}>
      <h1>{forgot ? 'Forgot password' : completed ? (recovery ? 'Password reset' : 'Account created')
        : unavailable ? 'Link unavailable' : link.status === 'loading' ? 'Checking your link'
          : link.status === 'error' ? 'Could not check your link'
            : recovery ? 'Choose a new password' : 'Finish creating your account'}</h1>
      {forgot ? <EmailRequestForm send={requestPasswordReset} recovery />
        : completed ? <p className="sp-auth-session-notice" role="status">Sign in with your email and password.</p>
          : unavailable ? <>
            <p className="sp-muted">This link has expired, has already been used, or is incomplete.</p>
            <p><RouteLink className="sp-text-button" to={restart}>Request a new link</RouteLink></p>
          </> : !valid ? (
            <ResourceState resource={link} variant="heading" loading="Verifying the link..."
              failure="We could not verify this link right now. Please try again." />
          ) : (
            <form onSubmit={submit}>
              {!recovery && <label className="sp-field">
                Full name
                <input name="full-name" required autoComplete="name" maxLength={150} disabled={pending}
                  value={name} onChange={(event) => setName(event.target.value)} />
              </label>}
              <PasswordField label={recovery ? 'New password' : 'Password'} name="password"
                autoComplete="new-password" required value={password} disabled={pending}
                onChange={(event) => setPassword(event.target.value)} aria-describedby="new-password-hint" />
              <PasswordHint id="new-password-hint" policy={policy} />
              <PasswordField label="Confirm password" name="confirmation" autoComplete="new-password" required
                value={confirmation} disabled={pending} onChange={(event) => setConfirmation(event.target.value)}
                aria-invalid={mismatch} aria-describedby={mismatch ? 'email-password-mismatch' : undefined} />
              {mismatch && <p className="sp-password-hint" id="email-password-mismatch">The passwords do not match.</p>}
              {error && <p className="sp-error" role="alert">{error}</p>}
              <button type="submit" className="sp-button sp-primary sp-auth-submit"
                disabled={pending || !policy.allowed || password !== confirmation || (!recovery && !name.trim())}>
                {pending ? 'Saving...' : recovery ? 'Reset password' : 'Create account'}
              </button>
            </form>
          )}
      <p className="sp-auth-switch"><RouteLink className="sp-text-button" to="/sign-in">
        {completed ? 'Sign in' : 'Back to sign in'}
      </RouteLink></p>
    </AuthLayout>
  )
}
