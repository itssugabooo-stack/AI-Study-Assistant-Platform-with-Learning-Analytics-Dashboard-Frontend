import { useEffect, useRef, useState } from 'react'
import Logo from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import { navigateTo } from '../routes'
import { finishGoogleFlow } from '../security/googleFlow'

export default function GoogleCompletePage({ theme, onToggleTheme }) {
  const exchange = useRef(null)
  const [failure, setFailure] = useState(null)

  useEffect(() => {
    // Strict Mode can re-run this effect. Redeem the one-time code only once.
    exchange.current ??= finishGoogleFlow()
    let current = true
    exchange.current.then((result) => {
      if (!current) return
      if (result.path) {
        navigateTo(result.path, { replace: true, state: result.notice ? { googleNotice: result.notice } : null })
      } else {
        setFailure(result)
      }
    }, () => {
      if (current) setFailure({ backPath: '/sign-in', error: 'Google confirmation could not be completed. Please start again.' })
    })
    return () => { current = false }
  }, [])

  return (
    <main className="sp-auth">
      <header className="sp-auth-top">
        <span className="sp-brand-button"><Logo /></span>
        <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
      </header>
      <div className="sp-auth-layout">
        <section className="sp-auth-form">
          <h1>{failure ? 'Google confirmation' : 'Connecting to StudyPilot'}</h1>
          {failure ? (
            <>
              <p className="sp-error" role="alert">{failure.error}</p>
              <button className="sp-button sp-primary sp-google-return" type="button"
                onClick={() => navigateTo(failure.backPath, { replace: true })}>
                {failure.backPath === '/account' ? 'Back to Account' : 'Back to StudyPilot'}
              </button>
            </>
          ) : <p className="sp-muted" role="status">Finishing your Google confirmation...</p>}
        </section>
        <div className="sp-auth-image" aria-hidden="true" />
      </div>
    </main>
  )
}
