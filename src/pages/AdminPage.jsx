import { useCallback, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { getAdminStats } from '../api/admin'
import { getLocation } from '../routes'
import AdminDirectory from '../components/AdminDirectory'
import AdminOverview from '../components/AdminOverview'
import ResourceState from '../components/ResourceState'
import useResource from '../useResource'
import AdminHealthPage from './admin/AdminHealthPage'
import AdminAnalyticsPage from './admin/AdminAnalyticsPage'
import AIView from './admin/AdminAIPage'
import '../release4.css'
import '../admin.css'

export { AIView }

const titles = {
  dashboard: 'Dashboard', students: 'Students', activity: 'Activity Log',
  ai: 'AI Monitoring', health: 'System Health', analytics: 'Platform Analytics',
}
const recentDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })

function RecentActivity({ days }) {
  const recent = days.filter(day => day.registrations || day.uploads || day.attempts).slice(-5).reverse()
  return (
    <section>
      <h2>Recent platform activity</h2>
      {!recent.length ? <p className="sp-admin-empty">No student activity in this period.</p> : (
        <table className="sp-admin-table sp-admin-ai" aria-label="Recent platform activity">
          <thead><tr><th>Date</th><th>Registrations</th><th>PDF uploads</th><th>Quiz attempts</th></tr></thead>
          <tbody>{recent.map(day => (
            <tr key={day.date}>
              <th scope="row">{recentDate.format(new Date(day.date))}</th>
              <td data-label="Registrations">{day.registrations.toLocaleString()}</td>
              <td data-label="PDF uploads">{day.uploads.toLocaleString()}</td>
              <td data-label="Quiz attempts">{day.attempts.toLocaleString()}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </section>
  )
}

function Statistics({ view, days }) {
  const load = useCallback(({ signal }) => getAdminStats({ signal, days }), [days])
  const resource = useResource(load)
  const stats = resource.data
  if (!stats) return <ResourceState resource={resource} variant="metrics" loading="Loading metrics..." failure="Could not load platform metrics." />
  if (view === 'analytics') return <AdminAnalyticsPage stats={stats} days={days} />
  if (view === 'ai') return <AIView ai={stats.ai} />
  return (
    <>
      <AdminOverview stats={stats} />
      <div className="adm-split adm-operations">
        <AdminHealthPage compact />
        <AIView compact ai={stats.ai} />
      </div>
      <RecentActivity days={stats.daily_activity} />
    </>
  )
}

export default function AdminPage({ view = 'dashboard' }) {
  const [days, setDays] = useState(30)
  const [refresh, setRefresh] = useState(0)
  const directory = view === 'students' || view === 'activity'
  const period = !directory && view !== 'health'
  const status = view === 'students' ? new URL(getLocation()).searchParams.get('status') : null
  return (
    <div className="sp-page sp-admin">
      <header className="sp-page-heading">
        <h1>{titles[view]}</h1>
        {!directory && <div className="adm-toolbar">
          {period && <div className="sp-admin-segments" role="group" aria-label="Reporting period">
            {[7, 30, 90].map(n => (
              <button key={n} type="button" aria-pressed={n === days} onClick={() => setDays(n)}>{n} days</button>
            ))}
          </div>}
          <button type="button" className="sp-button sp-secondary sp-admin-refresh" title="Refresh data"
            aria-label="Refresh data" onClick={() => setRefresh(n => n + 1)}>
            <RefreshCw size={17} aria-hidden="true" />
          </button>
        </div>}
      </header>
      <div key={view + ':' + refresh + ':' + status} className="sp-admin-view">
        {directory ? <AdminDirectory log={view === 'activity'} initialStatus={status} />
          : view === 'health' ? <AdminHealthPage /> : <Statistics view={view} days={days} />}
      </div>
    </div>
  )
}
