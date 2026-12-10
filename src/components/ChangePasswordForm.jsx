import { useRef, useState } from 'react'
import { changePassword } from '../api/auth'
import usePasswordPolicy from '../security/usePasswordPolicy'
import PasswordField from './PasswordField'
import PasswordHint from './PasswordHint'

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState('')
  const [formVersion, setFormVersion] = useState(0)
  const pending = useRef(false)
  const policy = usePasswordPolicy(newPassword)
  const mismatch = Boolean(confirmation) && newPassword !== confirmation
  const unchanged = Boolean(newPassword) && newPassword === currentPassword
  const canSave = Boolean(currentPassword) && policy.allowed && newPassword === confirmation && !unchanged

  function edit(setValue) {
    return (event) => {
      setValue(event.target.value)
      setError(null)
      setStatus('')
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (pending.current || !canSave) return

    pending.current = true
    setSubmitting(true)
    setError(null)
    setStatus('')
    const signal = AbortSignal.timeout(25_000)
    try {
      await changePassword(currentPassword, newPassword, { signal })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setFormVersion((version) => version + 1)
      setStatus('Password updated. You are still signed in on this device.')
    } catch (requestError) {
      setError({
        current: requestError.code === 'incorrect_password',
        message: signal.aborted
          ? 'We could not confirm the change. If you are signed out, try signing in with your new password.'
          : requestError.status === 404 || requestError.status === 405
            ? 'Password changes are not available right now.'
            : requestError.message,
      })
    } finally {
      pending.current = false
      setSubmitting(false)
    }
  }

  return (
    <form className="sp-password-change-form" onSubmit={submit} aria-labelledby="account-password-heading">
      <PasswordField key={`current-${formVersion}`} label="Current password" name="current_password"
        autoComplete="current-password" required disabled={submitting} value={currentPassword}
        onChange={edit(setCurrentPassword)} aria-invalid={Boolean(error?.current)}
        aria-describedby={error?.current ? 'change-password-error' : undefined} />
      <PasswordField key={`new-${formVersion}`} label="New password" name="new_password"
        autoComplete="new-password" required disabled={submitting} value={newPassword}
        onChange={edit(setNewPassword)} aria-invalid={unchanged || policy.tone === 'error'}
        aria-describedby={unchanged ? 'change-password-hint change-password-unchanged' : 'change-password-hint'} />
      <PasswordHint id="change-password-hint" policy={policy} />
      {unchanged && <p className="sp-password-hint" id="change-password-unchanged">Choose a different password.</p>}
      <PasswordField key={`confirm-${formVersion}`} label="Confirm new password" name="confirm_password"
        autoComplete="new-password" required disabled={submitting} value={confirmation}
        onChange={edit(setConfirmation)} aria-invalid={mismatch}
        aria-describedby={mismatch ? 'change-password-mismatch' : undefined} />
      {mismatch && <p className="sp-password-hint" id="change-password-mismatch">The passwords do not match.</p>}
      <div className="sp-password-change-actions" aria-busy={submitting}>
        <button className="sp-button sp-primary" type="submit" disabled={!canSave || submitting}>
          {submitting ? 'Saving password...' : 'Save password'}
        </button>
      </div>
      <p className="sp-password-change-status" role="status">{status}</p>
      {error && <p className="sp-password-hint" id="change-password-error" role="alert">{error.message}</p>}
    </form>
  )
}
