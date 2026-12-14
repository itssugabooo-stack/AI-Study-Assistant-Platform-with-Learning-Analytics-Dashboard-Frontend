import { useEffect, useRef, useState } from 'react'
import { getPasswordEmailConfig } from '../api/auth'
import useResource from '../useResource'

export default function EmailRequestForm({ send, recovery = false }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [resendKey, setResendKey] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [retryAt, setRetryAt] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const inFlight = useRef(null)
  const config = useResource(getPasswordEmailConfig)

  useEffect(() => () => inFlight.current?.abort(), [])

  useEffect(() => {
    if (!retryAt) return
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))
      setRemaining(seconds)
      if (!seconds) window.clearInterval(timer)
    }, 300)
    return () => window.clearInterval(timer)
  }, [retryAt])

  async function submit(event) {
    event.preventDefault()
    if (inFlight.current || config.data?.enabled !== true || (sentTo === email.trim() && remaining)) return
    const controller = new AbortController()
    inFlight.current = controller
    const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), 20_000)
    setPending(true)
    setError('')
    const address = email.trim()
    try {
      const reply = await send(address, { signal: controller.signal, resendKey: address === sentTo ? resendKey : null })
      controller.signal.throwIfAborted()
      setSentTo(address)
      setResendKey(reply?.resend_key ?? null)
      setRemaining(60)
      setRetryAt(Date.now() + 60_000)
    } catch (failure) {
      if (controller.signal.reason?.name === 'AbortError') return
      setError(failure.code === 'unsupported_email' ? 'Use an email address where you can receive mail.'
        : failure.status === 429 ? 'Too many email requests. Try again later.'
        : 'We could not request an email right now. Please try again.')
    } finally {
      clearTimeout(timeout)
      if (controller.signal.reason?.name !== 'AbortError') setPending(false)
      inFlight.current = null
    }
  }

  const waiting = sentTo && sentTo === email.trim()
  return (
    <form onSubmit={submit}>
      {waiting && <div className="sp-auth-session-notice" role="status">
        <strong>Check your inbox</strong>
        <p>{recovery
          ? 'If this email has a password account, a reset link is on its way.'
          : 'If this email is available, a link to finish signing up is on its way.'}</p>
      </div>}
      <label className="sp-field">
        Email address
        <input type="email" name="email" autoComplete="email" maxLength={255} required value={email}
          disabled={pending} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {error && <p className="sp-error" role="alert">{error}</p>}
      {config.status === 'loading' && <p className="sp-muted" role="status">Checking email availability...</p>}
      {config.status === 'error' && <p className="sp-error" role="status">Email is temporarily unavailable.{' '}
        <button type="button" className="sp-text-button" onClick={config.retry}>Try again</button></p>}
      {config.status === 'success' && !config.data?.enabled &&
        <p className="sp-muted">Email is temporarily unavailable. You can still use Google sign-in.</p>}
      <button type="submit" className="sp-button sp-primary sp-auth-submit"
        disabled={pending || config.data?.enabled !== true || !email.trim() || Boolean(waiting && remaining)}>
        {pending ? 'Requesting link...' : waiting
          ? (remaining ? `Resend in ${remaining}s` : 'Resend link')
          : recovery ? 'Send reset link' : 'Send verification link'}
      </button>
    </form>
  )
}
