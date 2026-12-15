export default function PasswordHint({ id, policy }) {
  return (
    <p className="sp-password-feedback" data-tone={policy.tone} id={id} role="status">
      {policy.tone === 'error' && (
        // Lucide Circle Alert; see DeleteIconButton.jsx for the license.
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4m0 4h.01" />
        </svg>
      )}
      {policy.tone === 'success' && (
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )}
      {policy.hint}
    </p>
  )
}
