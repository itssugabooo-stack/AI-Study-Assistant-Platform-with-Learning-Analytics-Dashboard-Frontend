import { useState } from 'react'
import { deleteAccount, getCurrentUser } from '../api/auth'
import ChangePasswordForm from '../components/ChangePasswordForm'
import DeleteDialog from '../components/DeleteDialog'
import ResourceState from '../components/ResourceState'
import useResource from '../useResource'

export default function AccountPage({ onDeleted }) {
  const profile = useResource(getCurrentUser)
  const [confirming, setConfirming] = useState(false)

  return (
    <div className="sp-page sp-account-page">
      <header className="sp-page-heading"><h1>Account</h1></header>
      <section className="sp-guided-band" aria-labelledby="account-profile">
        <h2 id="account-profile">Profile</h2>
        <ResourceState resource={profile} loading="Loading profile..." failure="We could not load your profile." />
        {profile.data && (
          <dl className="sp-profile-details">
            <div><dt>Name</dt><dd>{profile.data.full_name}</dd></div>
            <div><dt>Email address</dt><dd>{profile.data.email}</dd></div>
          </dl>
        )}
      </section>
      {profile.status === 'success' && (
        <section className="sp-guided-band" aria-labelledby="account-password-heading">
          <h2 id="account-password-heading">Change password</h2>
          <ChangePasswordForm />
        </section>
      )}
      <section className="sp-guided-band" aria-labelledby="account-delete-heading">
        <h2 id="account-delete-heading">Delete account</h2>
        <p className="sp-muted">Permanently delete your account, PDFs, and study history.</p>
        <button className="sp-button sp-danger-outline" type="button" disabled={profile.status !== 'success'}
          onClick={() => setConfirming(true)}>Delete account</button>
      </section>
      {confirming && (
        <DeleteDialog title="Permanently delete your account?"
          description="Your account, PDFs, flashcards, study materials, and practice history will be permanently deleted. You will be signed out."
          confirmText="Delete account" requiresPassword
          onDelete={({ password, signal }) => deleteAccount(password, { signal })}
          onDeleted={onDeleted} onCancel={() => setConfirming(false)} />
      )}
    </div>
  )
}
