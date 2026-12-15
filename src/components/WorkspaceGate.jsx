import { useEffect } from 'react'
import { getCurrentUser } from '../api/auth'
import { navigateTo, roleHome, workspaceRedirect } from '../routes'
import useResource from '../useResource'
import ResourceState from './ResourceState'
import Skeleton from './Skeleton'
import AdminLayout from './admin/AdminLayout'
import WorkspaceShell from './WorkspaceShell'

// Never mount a workspace (or issue its requests) before the server confirms the role.
export default function WorkspaceGate({ route, children, onLogout, ...shell }) {
  const session = useResource(getCurrentUser)
  const role = session.data?.role
  const home = roleHome(role)
  const redirect = route.workspace ? workspaceRedirect(role, route) : home
  useEffect(() => {
    if (redirect) navigateTo(redirect, { replace: true })
  }, [redirect])

  if (!home || redirect || session.data?.is_active === false) {
    return (
      <main className="sp-page">
        {session.status === 'loading' || redirect ? <Skeleton label="Opening workspace..." variant="metrics" /> : (
          <>
            <ResourceState resource={session} failure="We could not check your account. Please try again." />
            {session.status === 'success' && <p role="alert">Your account does not have workspace access.</p>}
            <button className="sp-text-button" type="button" onClick={onLogout}>Sign out</button>
          </>
        )}
      </main>
    )
  }

  const Layout = role === 'admin' ? AdminLayout : WorkspaceShell
  return (
    <Layout {...shell} currentPage={route.page} view={route.adminView ?? route.page} onLogout={onLogout}>
      {children(home)}
    </Layout>
  )
}
