import Logo from '../components/Logo'
import RouteLink from '../components/RouteLink'
import StudyToolPreview from '../components/StudyToolPreview'
import ThemeToggle from '../components/ThemeToggle'
import { authPath } from '../routes'

const workflow = [
  ['Upload your PDF', 'Add lecture notes, slides, or a course reading to your library.'],
  ['Study by section', 'Follow the outline one lesson at a time, or study a short PDF as a whole.'],
  ['Practice and review', 'Retry missed concepts and track your progress on the dashboard.'],
]

function scrollHomeSection(id) {
  const section = document.getElementById(id)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section?.querySelector('h1, h2')?.focus({ preventScroll: true })
  section?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' })
}

function HomePage({ theme, onToggleTheme }) {
  return (
    <div className="sp-home" id="top">
      <header className="sp-home-bar">
        <button type="button" className="sp-brand-button" onClick={() => scrollHomeSection('top')}><Logo /></button>
        <nav aria-label="Site" className="sp-home-nav">
          <button type="button" className="sp-text-button" onClick={() => scrollHomeSection('study-tools')}>Guided study</button>
          <button type="button" className="sp-text-button" onClick={() => scrollHomeSection('how-it-works')}>How it works</button>
          <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />
          <RouteLink className="sp-button sp-secondary" to={authPath('login')}>Sign in</RouteLink>
        </nav>
      </header>
      <main>
        <section className="sp-home-hero" aria-labelledby="home-title">
          <div className="sp-home-hero-inner">
            <div className="sp-home-hero-copy">
              <h1 id="home-title" tabIndex={-1}>StudyPilot</h1>
              <p className="sp-home-promise">Study from the PDFs you already have.</p>
              <p className="sp-muted">Turn your readings into guided lessons, practice what you learned, and track your progress.</p>
              <div className="sp-actions sp-hero-actions">
                <RouteLink className="sp-button sp-primary" to={authPath('signup')}>Create an account <span aria-hidden="true">→</span></RouteLink>
                <button type="button" className="sp-text-button" onClick={() => scrollHomeSection('study-tools')}>Explore a sample <span aria-hidden="true">&darr;</span></button>
              </div>
            </div>
            <div className="sp-home-image" aria-hidden="true"><img src="/images/study-desk.jpg" alt="" decoding="async" /></div>
          </div>
        </section>
        <section className="sp-home-tools" id="study-tools" aria-labelledby="study-tools-title">
          <div className="sp-home-container sp-home-showcase">
            <div className="sp-home-showcase-copy">
              <h2 id="study-tools-title" tabIndex={-1}>Study section by section.</h2>
              <p>Focus on one concept at a time. Come back to the questions you missed and see what you&apos;ve practiced.</p>
            </div>
            <StudyToolPreview />
          </div>
        </section>
        <section className="sp-home-workflow" id="how-it-works" aria-labelledby="workflow-title">
          <div className="sp-home-container">
            <h2 id="workflow-title" tabIndex={-1}>How it works</h2>
            <ol>
              {workflow.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
            </ol>
          </div>
        </section>
        <section className="sp-home-cta" aria-labelledby="home-cta-title">
          <div className="sp-home-container sp-home-cta-inner">
            <div>
              <h2 id="home-cta-title">Bring your first PDF.</h2>
              <p>Start with a reading, a slide deck, or your own notes.</p>
            </div>
            <RouteLink className="sp-button sp-primary" to={authPath('signup')}>Create an account <span aria-hidden="true">→</span></RouteLink>
          </div>
        </section>
      </main>
      <footer className="sp-home-footer">
        <button type="button" className="sp-brand-button" onClick={() => scrollHomeSection('top')}><Logo /></button>
        <button type="button" className="sp-text-button" onClick={() => scrollHomeSection('top')}>Back to top <span aria-hidden="true">&uarr;</span></button>
      </footer>
    </div>
  )
}

export default HomePage
