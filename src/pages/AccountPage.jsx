import { useEffect, useRef, useState } from 'react'
import { deleteAccount, getCurrentUser, getGoogleAuthConfig, updateProfileName } from '../api/auth'
import ChangePasswordForm from '../components/ChangePasswordForm'
import DeleteDialog from '../components/DeleteDialog'
import PasswordField from '../components/PasswordField'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import { googleErrorMessage, startGoogleFlow } from '../security/googleFlow'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'

function EditProfileName({ name, onSave, onCancel }) {
  const [draft, setDraft] = useState(name)
  const mutation = useStudyMutation()
  const input = useRef(null)
  const trimmed = draft.trim()
  const tooLong = Array.from(trimmed).length > 150
  const canSave = Boolean(trimmed && trimmed !== name && !tooLong && !mutation.pending)

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])

  async function save(event) {
    event.preventDefault()
    if (!canSave) return
    const updated = await mutation.run(({ signal }) => updateProfileName(trimmed, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    }))
    if (updated) onSave(updated.full_name)
  }

  return (
    <form className="sp-profile-editor" onSubmit={save} onKeyDown={(event) => {
      if (event.key === 'Escape' && !mutation.pending) {
        event.preventDefault()
        onCancel()
      }
    }}>
      <label className="sp-field">
        Display name
        <input ref={input} name="name" autoComplete="name" value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-invalid={tooLong || undefined} aria-describedby={tooLong ? 'profile-name-limit' : undefined}
          readOnly={mutation.pending} required />
      </label>
      {tooLong && <p className="sp-error" id="profile-name-limit">Use 150 characters or fewer.</p>}
      {mutation.error && <p className="sp-error" role="alert">
        {mutation.error.status === 422 ? 'Enter a valid name.' : 'Could not save your name. Please try again.'}
      </p>}
      <div className="sp-actions">
        <button className="sp-button sp-secondary" type="button" disabled={mutation.pending} onClick={onCancel}>Cancel</button>
        <button className="sp-button sp-primary" type="submit" disabled={!canSave}>
          {mutation.pending ? 'Saving...' : 'Save name'}
        </button>
      </div>
    </form>
  )
}

function ProfileDetails({ profile }) {
  const [name, setName] = useState(profile.full_name)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const editButton = useRef(null)
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false
      editButton.current?.focus()
    }
  }, [editing])

  function closeEditor(message = '') {
    restoreFocus.current = true
    setNotice(message)
    setEditing(false)
  }

  return (
    <div className="sp-profile">
      {editing ? (
        <EditProfileName name={name} onCancel={() => closeEditor()} onSave={(savedName) => {
          setName(savedName)
          closeEditor('Name updated.')
        }} />
      ) : (
        <div className="sp-profile-row">
          <dl className="sp-profile-details">
            <div><dt>Display name</dt><dd>{name}</dd></div>
          </dl>
          <button className="sp-button sp-secondary" type="button" ref={editButton} onClick={() => {
            setNotice('')
            setEditing(true)
          }}>Edit name</button>
        </div>
      )}
      <p className="sp-profile-notice" role="status">{notice}</p>
      <dl className="sp-profile-details">
        <div><dt>Email address</dt><dd>{profile.email}</dd></div>
      </dl>
    </div>
  )
}

function ConnectGoogleForm({ onCancel }) {
  const [password, setPassword] = useState('')
  const mutation = useStudyMutation()
  const passwordInput = useRef(null)

  useEffect(() => { passwordInput.current?.focus() }, [])

  async function submit(event) {
    event.preventDefault()
    if (!password || mutation.pending) return
    await mutation.run(({ signal }) => startGoogleFlow({ intent: 'link', password, signal }))
    setPassword('')
  }

  return (
    <form className="sp-google-link-form" aria-label="Confirm password to connect Google" onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !mutation.pending) {
          event.preventDefault()
          onCancel()
        }
      }}>
      <PasswordField label="Current password" name="current-password" autoComplete="current-password"
        ref={passwordInput} value={password} onChange={(event) => setPassword(event.target.value)} required disabled={mutation.pending} />
      {mutation.error && <p className="sp-error" role="alert">{googleErrorMessage(mutation.error, 'link')}</p>}
      <div className="sp-actions">
        <button className="sp-button sp-secondary" type="button" onClick={onCancel} disabled={mutation.pending}>Cancel</button>
        <button className="sp-button sp-primary" type="submit" disabled={!password || mutation.pending}>
          {mutation.pending ? 'Opening Google...' : 'Continue with Google'}
        </button>
      </div>
    </form>
  )
}

export default function AccountPage({ onDeleted, googleNotice }) {
  const profile = useResource(getCurrentUser)
  const googleConfig = useResource(getGoogleAuthConfig)
  const [confirming, setConfirming] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const connectButton = useRef(null)
  const hasPassword = profile.data?.has_password !== false
  const connected = profile.data?.google_connected === true
  const googleEnabled = googleConfig.data?.enabled === true

  function cancelConnecting() {
    setConnecting(false)
    requestAnimationFrame(() => connectButton.current?.focus())
  }

  return (
    <div className="sp-page sp-account-page">
      <header className="sp-page-heading">
        <h1>Account</h1>
        {profile.data?.role === 'admin' && <RouteLink className="sp-button sp-secondary" to="/admin">Administration</RouteLink>}
      </header>
      <section className="sp-guided-band" aria-labelledby="account-profile">
        <h2 id="account-profile">Profile</h2>
        <ResourceState resource={profile} loading="Loading profile..." failure="We could not load your profile." />
        {profile.data && <ProfileDetails key={profile.data.id} profile={profile.data} />}
      </section>
      {profile.status === 'success' && (connected || (googleEnabled && hasPassword)) && (
        <section className="sp-guided-band sp-connected-account" aria-labelledby="account-google-heading">
          <h2 id="account-google-heading">Connected accounts</h2>
          <div className="sp-account-provider">
            <div className="sp-account-provider-identity">
              <span className="sp-account-provider-mark" aria-hidden="true">
                <img src="/images/google-g.png" width="20" height="20" alt="" />
              </span>
              <div>
                <h3>Google</h3>
                <p>{connected ? (hasPassword ? 'Additional sign-in method' : 'Only sign-in method') : 'Not connected'}</p>
              </div>
            </div>
            {connected ? (
              <span className="sp-account-provider-status">
                {/* Lucide Circle Check, ISC license in DeleteIconButton.jsx. */}
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" />
                </svg>
                Connected
              </span>
            ) : !connecting && (
              <button className="sp-button sp-secondary" type="button" ref={connectButton}
                onClick={() => setConnecting(true)}>Connect Google</button>
            )}
          </div>
          {connected && googleNotice && <p className="sp-visually-hidden" role="status">{googleNotice}</p>}
          {!connected && connecting && <ConnectGoogleForm onCancel={cancelConnecting} />}
        </section>
      )}
      {profile.status === 'success' && hasPassword && (
        <section className="sp-guided-band" aria-labelledby="account-password-heading">
          <h2 id="account-password-heading">Change password</h2>
          <ChangePasswordForm />
        </section>
      )}
      <section className="sp-guided-band" aria-labelledby="account-delete-heading">
        <h2 id="account-delete-heading">Delete account</h2>
        <p className="sp-muted">Permanently delete your account, PDFs, and study history.</p>
        {profile.status === 'success' && !hasPassword && !googleEnabled && (
          <p className="sp-muted" role="status">
            {googleConfig.status === 'loading' ? 'Checking Google availability...' : 'Google confirmation is currently unavailable.'}
            {googleConfig.status !== 'loading' && <button type="button" className="sp-text-button" onClick={googleConfig.retry}>Check again</button>}
          </p>
        )}
        <button className="sp-button sp-danger-outline" type="button" disabled={profile.status !== 'success' || (!hasPassword && !googleEnabled)}
          onClick={() => setConfirming(true)}>Delete account</button>
      </section>
      {confirming && (
        <DeleteDialog title="Permanently delete your account?"
          description="Your account, PDFs, flashcards, study materials, and practice history will be permanently deleted. You will be signed out."
          confirmText={hasPassword ? 'Delete account' : 'Continue with Google'} requiresPassword={hasPassword}
          pendingText={hasPassword ? undefined : 'Opening Google...'}
          formatError={hasPassword ? undefined : (error) => googleErrorMessage(error, 'delete')}
          onDelete={({ password, signal }) => hasPassword ? deleteAccount(password, { signal }) : startGoogleFlow({ intent: 'delete', signal })}
          onDeleted={hasPassword ? onDeleted : undefined} onCancel={() => setConfirming(false)} />
      )}
    </div>
  )
}
