import { useState } from 'react'
import { BookOpenCheck, FileText, GraduationCap, UsersRound } from 'lucide-react'
import { AdminMetrics, Timeline } from './admin/AdminCharts'
import { decimal } from './admin/metrics'
import { adminPaths } from '../routes'
import RouteLink from './RouteLink'

const metrics = [
  { field: 'attempts', label: 'Quiz attempts', noun: 'quiz attempt' },
  { field: 'uploads', label: 'PDF uploads', noun: 'PDF upload' },
  { field: 'registrations', label: 'Registrations', noun: 'registration', kind: 'line' },
]

function Accounts({ stats }) {
  const [focused, focus] = useState(null)
  const total = stats.students
  const enabled = stats.active_students
  const groups = [['Enabled', enabled], ['Deactivated', total - enabled]]
  return (
    <section className="adm-access">
      <h2>Student accounts</h2>
      <div className="adm-access-chart">
        <div className="adm-donut" aria-hidden="true"
          style={{ '--amount': total ? enabled / total * 100 + '%' : '0%' }} data-empty={!total} data-focus={focused}>
          <div><strong>{focused == null ? total.toLocaleString() : decimal.format(groups[focused][1] * 100 / (total || 1)) + '%'}</strong>
            {focused == null ? 'Students' : groups[focused][0]}</div>
        </div>
        <div className="adm-key">
          {groups.map(([label, value], index) => (
            <RouteLink to={adminPaths.students + '?status=' + (index === 0 ? 'active' : 'inactive')} key={label}
              onPointerEnter={() => focus(index)} onPointerLeave={() => focus(null)}
              onFocus={() => focus(index)} onBlur={() => focus(null)}>
              {label}<b>{value.toLocaleString()}</b>
            </RouteLink>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function AdminOverview({ stats }) {
  const [metric, setMetric] = useState(metrics[0])
  const days = stats.daily_activity
  return (
    <>
      <AdminMetrics values={[
        ['Total students', stats.students, UsersRound, 'All accounts'],
        ['Active learners', stats.active_learners ?? 'N/A', GraduationCap, 'Last ' + days.length + ' days'],
        ['Uploaded PDFs', stats.documents, FileText, 'All time'],
        ['Quiz attempts', stats.quiz_attempts, BookOpenCheck, 'All time'],
      ]} />
      <div className="adm-split adm-feature">
        <section aria-labelledby="admin-activity-heading">
          <div className="sp-admin-activity-heading">
            <h2 id="admin-activity-heading">Platform activity</h2>
            <div className="sp-admin-segments" role="group" aria-label="Activity metric">
              {metrics.map(item => (
                <button key={item.field} type="button" aria-pressed={item === metric}
                  onClick={() => setMetric(item)}>{item.label}</button>
              ))}
            </div>
          </div>
          <Timeline days={days} {...metric} key={metric.field} />
        </section>
        <Accounts stats={stats} />
      </div>
    </>
  )
}
