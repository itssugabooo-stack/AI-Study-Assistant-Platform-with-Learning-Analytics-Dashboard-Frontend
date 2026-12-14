import Logo from './Logo'
import ThemeToggle from './ThemeToggle'

export default function AuthLayout({ theme, onToggleTheme, onBack, children }) {
  return (
    <main className="sp-auth">
      <header className="sp-auth-top">
        <button type="button" className="sp-brand-button" onClick={onBack} aria-label="StudyPilot home">
          <Logo />
        </button>
        <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
      </header>
      <div className="sp-auth-layout">
        <section className="sp-auth-form">{children}</section>
        <div className="sp-auth-image" aria-hidden="true" />
      </div>
    </main>
  )
}
