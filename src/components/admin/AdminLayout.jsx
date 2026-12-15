import { Activity, ChartNoAxesCombined, Cpu, History, LayoutDashboard, UsersRound } from 'lucide-react'
import WorkspaceShell from '../WorkspaceShell'
import RouteLink from '../RouteLink'
import { adminPaths } from '../../routes'

const sections = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['students', 'Students', UsersRound],
  ['analytics', 'Platform Analytics', ChartNoAxesCombined],
  ['ai', 'AI Monitoring', Cpu],
  ['health', 'System Health', Activity],
  ['activity', 'Activity Log', History],
]

function AdminNavigation({ currentPage, onNavigate }) {
  return (
    <nav className="sp-navigation" aria-label="Administration">
      {sections.map(([id, name, Icon]) => (
        <RouteLink key={id} to={adminPaths[id]} aria-current={currentPage === id ? 'page' : undefined}
          onNavigate={() => onNavigate(id)}>
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />{name}
        </RouteLink>
      ))}
    </nav>
  )
}

export default function AdminLayout({ view, ...props }) {
  return (
    <WorkspaceShell {...props} currentPage={view} nav={AdminNavigation}
      homePath={adminPaths.dashboard} identity="Administrator" />
  )
}
