import { useEffect, useId, useRef, useState } from 'react'
import useStudyMutation from '../useStudyMutation'
import PasswordField from './PasswordField'

function deleteError(error) {
  if (error.code === 'incorrect_password') return 'That password is incorrect. Try again.'
  if (error.status === 429) return 'Too many requests. Wait a moment and try again.'
  if (error.status === 404) return 'This item is no longer available. Refresh the page to check.'
  if (error.status === 409) return 'Linked study records prevent deletion.'
  if (error.name === 'TimeoutError') return 'We could not confirm deletion. Refresh the page to check.'
  return 'We could not complete the deletion. Please try again.'
}

export default function DeleteDialog({
  title, description, confirmText, requiresPassword = false, onDelete, onCancel, onDeleted,
  pendingText = 'Deleting...', formatError = deleteError,
}) {
  const titleId = useId()
  const descriptionId = useId()
  const dialog = useRef(null)
  const cancel = useRef(null)
  const mutation = useStudyMutation()
  const [password, setPassword] = useState('')
  const confirmed = !requiresPassword || password.length > 0

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    cancel.current.focus()
    return () => { element.close() }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (!confirmed || mutation.pending) return
    const deleted = await mutation.run(async ({ signal }) => {
      await onDelete({ signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]), ...(requiresPassword && { password }) })
      return true
    })
    if (deleted) onDeleted?.()
    else if (requiresPassword) setPassword('')
  }

  return (
    <dialog className="sp-delete-dialog" ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); if (!mutation.pending) onCancel() }}>
      <form onSubmit={submit}>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        {requiresPassword && (
          <PasswordField label="Current password" name="current-password" value={password}
            onChange={(event) => setPassword(event.target.value)} autoComplete="current-password"
            required disabled={mutation.pending} />
        )}
        {mutation.error && <p className="sp-error" role="alert">{formatError(mutation.error)}</p>}
        {mutation.pending && <span className="sp-visually-hidden" role="status">{pendingText}</span>}
        <div className="sp-actions">
          <button className="sp-button sp-secondary" ref={cancel} type="button" onClick={onCancel} disabled={mutation.pending}>Cancel</button>
          <button className="sp-button sp-danger" type="submit" disabled={!confirmed || mutation.pending}>
            {mutation.pending ? pendingText : confirmText}
          </button>
        </div>
      </form>
    </dialog>
  )
}
