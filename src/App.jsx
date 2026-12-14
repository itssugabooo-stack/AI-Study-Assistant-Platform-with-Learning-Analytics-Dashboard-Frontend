import { useEffect, useState, useSyncExternalStore } from 'react'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import GoogleCompletePage from './pages/GoogleCompletePage'
import EmailAccountPage from './pages/EmailAccountPage'
import DashboardPage from './pages/DashboardPage'
import DocumentsPage from './pages/DocumentsPage'
import DocumentWorkspacePage from './pages/DocumentWorkspacePage'
import GuidedStudyPage from './pages/GuidedStudyPage'
import StudyDashboardPage from './pages/StudyDashboardPage'
import PracticePage from './pages/PracticePage'
import StudyPlanPage from './pages/StudyPlanPage'
import StudyReportPage from './pages/StudyReportPage'
import AITutorPage from './pages/AITutorPage'
import AdminPage from './pages/AdminPage'
import AccountPage from './pages/AccountPage'
import ErrorPage from './pages/ErrorPage'
import PageBoundary from './components/PageBoundary'
import WorkspaceShell from './components/WorkspaceShell'
import { logoutUser } from './api/auth'
import { getToken, sessionExpiredEvent } from './api/client'
import { guidedStudyEnabled } from './guidedStudyFlag'
import { authPath, documentPath, getLocation, navigateTo, readReturnPath, readRoute, subscribeToLocation, workspacePaths } from './routes'

function redirectToSignIn(state = null) {
  const url = new URL(getLocation())
  if (readRoute(url).workspace) {
    navigateTo(authPath('login', url.pathname + url.search), { replace: true, state })
  }
}

function App() {
  const location = useSyncExternalStore(subscribeToLocation, getLocation)
  const url = new URL(location)
  const pageAddress = url.pathname + url.search
  const route = readRoute(url)
  const currentPage = route.page
  const requiresSignIn = route.workspace && !getToken()
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('studypilot-theme')
    return savedTheme === 'day' || savedTheme === 'night' ? savedTheme : 'day'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('studypilot-theme', theme)
  }, [theme])

  useEffect(() => {
    if (requiresSignIn) redirectToSignIn()
  }, [requiresSignIn, location])

  useEffect(() => {
    if (currentPage !== 'home' && currentPage !== 'login') return
    const hash = window.location.hash
    const legacyHomeLink = currentPage === 'home' && ['#top', '#study-tools', '#how-it-works'].includes(hash)
    if (legacyHomeLink) {
      const scroll = window.setTimeout(() => {
        window.history.replaceState(window.history.state, '', pageAddress)
        document.getElementById(hash.slice(1))?.scrollIntoView()
      })
      return () => window.clearTimeout(scroll)
    }
    window.scrollTo(0, 0)
  }, [currentPage, pageAddress])

  useEffect(() => {
    function handleSessionExpired() {
      redirectToSignIn({ sessionExpired: true })
    }

    function handleStorage(event) {
      if ((event.key === 'access_token' || event.key === null) && !getToken()) redirectToSignIn()
    }

    window.addEventListener(sessionExpiredEvent, handleSessionExpired)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(sessionExpiredEvent, handleSessionExpired)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  function toggleTheme() {
    setTheme((current) => current === 'day' ? 'night' : 'day')
  }

  function openHome() {
    navigateTo('/', { replace: currentPage === 'not-found' })
  }

  function navigate(page) {
    navigateTo(workspacePaths[page])
  }

  function openUpload() {
    navigateTo(workspacePaths.library, { state: { showUpload: true } })
  }

  function openDocument(id, tool) {
    navigateTo(documentPath(id, tool))
  }

  function handleLogout() {
    logoutUser()
    navigateTo('/', { replace: true })
  }

  const themeControls = { theme, onToggleTheme: toggleTheme }
  const publicRecovery = { ...themeControls, onBack: openHome }

  if (requiresSignIn) return <main className="sp-page"><p role="status">Opening sign in…</p></main>

  if (currentPage === 'not-found') {
    return <ErrorPage {...publicRecovery} title="Page not found" description="This address doesn’t match a page in StudyPilot." />
  }

  if (currentPage === 'google-complete') {
    return <GoogleCompletePage {...themeControls} />
  }

  if (['email-verify', 'password-forgot', 'password-reset'].includes(currentPage)) {
    return <EmailAccountPage key={currentPage} {...themeControls} onBack={openHome} page={currentPage} />
  }

  if (currentPage === 'home' || currentPage === 'login') {
    const returnPath = readReturnPath(url)
    const destination = returnPath ?? workspacePaths.dashboard
    function finishLogin() {
      if (readRoute(new URL(destination, url.origin)).page === 'dashboard') {
        performance.mark('StudyPilot token received')
      }
      navigateTo(destination, { replace: true })
    }
    return (
      <PageBoundary key={currentPage} recovery={publicRecovery}>
        {currentPage === 'home'
          ? <HomePage {...themeControls} />
          : <LoginPage
              {...themeControls}
              mode={route.mode}
              returnPath={returnPath}
              authNotice={window.history.state?.googleNotice}
              sessionExpired={route.mode === 'login' && window.history.state?.sessionExpired === true}
              onBack={openHome}
              onModeChange={(mode, options) => navigateTo(authPath(mode, returnPath), options)}
              onLogin={finishLogin}
            />}
      </PageBoundary>
    )
  }

  const routeKey = route.documentId ? `${currentPage}-${route.documentId}` : currentPage
  let content
  switch (currentPage) {
    case 'dashboard':
      content = guidedStudyEnabled ? <StudyDashboardPage onUpload={openUpload} /> : <DashboardPage onNavigate={navigate} onUpload={openUpload} />
      break
    case 'library':
      content = <DocumentsPage showUploadInitially={Boolean(window.history.state?.showUpload)} />
      break
    case 'document-workspace':
      content = route.tool === 'study' ? <GuidedStudyPage
        documentId={route.documentId}
        sectionId={route.sectionId}
        partId={route.partId}
        onUpload={openUpload}
      /> : <DocumentWorkspacePage
        documentId={route.documentId}
        activeTool={route.tool}
        onSelectTool={(tool) => openDocument(route.documentId, tool)}
        onNavigate={navigate}
        onUpload={openUpload}
      />
      break
    case 'practice':
      content = <PracticePage view={route.practiceView} documentId={route.practiceDocumentId} kind={route.practiceKind}
        onOpenDocument={(id) => openDocument(id, 'quiz')} />
      break
    case 'study-plan':
      content = <StudyPlanPage onNavigate={navigate} onOpenDocument={openDocument} />
      break
    case 'activity-report':
      content = <StudyReportPage />
      break
    case 'ai-tutor':
      content = <AITutorPage documentId={route.documentId} onNavigate={navigate} onOpenDocument={openDocument} />
      break
    case 'admin':
      content = <AdminPage />
      break
    case 'account':
      content = <AccountPage onDeleted={handleLogout} googleNotice={window.history.state?.googleNotice} />
      break
  }

  function recoverWorkspace() {
    if (currentPage === 'dashboard') handleLogout()
    else navigate('dashboard')
  }

  return (
    <WorkspaceShell {...themeControls} currentPage={currentPage} routeKey={routeKey} onLogout={handleLogout}>
      <PageBoundary key={routeKey} recovery={{
        embedded: true,
        onBack: recoverWorkspace,
        backLabel: currentPage === 'dashboard' ? 'Back to sign-in entry' : 'Back to overview',
      }}>
        {content}
      </PageBoundary>
    </WorkspaceShell>
  )
}

export default App
