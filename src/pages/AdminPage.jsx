import { useCallback, useId, useRef, useState } from 'react'
import {
  ADMIN_PAGE_SIZE, decideReport, getAdminReports, getAdminStats, getAdminStudents, updateStudentStatus,
} from '../api/admin'
import ReleaseDialog from '../components/ReleaseDialog'
import ResourceState from '../components/ResourceState'
import { reportCategories, reportStatuses } from '../reportIssue'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'
import '../release4.css'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const views = [['reports', 'Reports'], ['students', 'Students'], ['ai', 'AI activity']]
const operationLabels = {
  summary: 'Summaries', flashcards: 'Flashcards', quiz: 'Quizzes', roadmap: 'Roadmaps',
  study_outline: 'Study outlines', study_lesson: 'Study lessons', study_quiz: 'Study quizzes', tutor: 'Tutor',
}

function Metrics({ values }) {
  return (
    <dl className="sp-admin-metrics">
      {values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}

function Paging({ page, offset, onOffset }) {
  if (!page || (!offset && !page.has_more)) return null
  return (
    <nav className="sp-admin-paging" aria-label="List pagination">
      <button className="sp-button sp-secondary" type="button" disabled={offset === 0}
        onClick={() => onOffset(Math.max(0, offset - ADMIN_PAGE_SIZE))}>Previous</button>
      <span>Page {Math.floor(offset / ADMIN_PAGE_SIZE) + 1}</span>
      <button className="sp-button sp-secondary" type="button" disabled={!page.has_more}
        onClick={() => onOffset(offset + ADMIN_PAGE_SIZE)}>Next</button>
    </nav>
  )
}

function ActionDialog({ title, description, action, needsReason, danger, perform, onClose, onSaved }) {
  const [reason, setReason] = useState('')
  const mutation = useStudyMutation()

  async function submit(event) {
    event.preventDefault()
    if (mutation.pending || (needsReason && !reason.trim())) return
    const result = await mutation.run(({ signal }) => perform(
      reason.trim(), { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) },
    ))
    if (result) onSaved()
  }

  return (
    <ReleaseDialog title={title} pending={mutation.pending} onClose={onClose}>
      <form className="sp-release-form" onSubmit={submit}>
        <p>{description}</p>
        {needsReason && (
          <label className="sp-field">
            Reason
            <textarea rows={3} maxLength={1000} required value={reason} onChange={(event) => setReason(event.target.value)}
              disabled={mutation.pending} />
          </label>
        )}
        {mutation.error && (
          <p className="sp-error" role="alert">
            {mutation.error.name === 'TimeoutError' ? 'Could not confirm the change. Refresh the list to check.' : mutation.error.message}
          </p>
        )}
        <div className="sp-release-actions">
          <button className="sp-button sp-secondary" type="button" onClick={onClose} disabled={mutation.pending}>Cancel</button>
          <button type="submit" className={`sp-button ${danger ? 'sp-danger' : 'sp-primary'}`}
            disabled={mutation.pending || (needsReason && !reason.trim())}>{mutation.pending ? 'Saving...' : action}</button>
        </div>
      </form>
    </ReleaseDialog>
  )
}

function ReportRow({ report, onAction }) {
  return (
    <li className="sp-admin-report">
      <div className="sp-admin-row-header">
        <div>
          <h3>#{report.id} · {reportCategories[report.category]}</h3>
          <p className="sp-muted">Student #{report.reporter_id} · {date.format(new Date(report.created_at))}</p>
        </div>
        <span className="sp-release-state" data-state={report.status}>{reportStatuses[report.status]}</span>
      </div>
      <p className="sp-admin-note">{report.note}</p>
      {report.evidence_text && (
        <details className="sp-admin-evidence">
          <summary>{report.evidence_choice === 'answer' ? 'Shared tutor answer' : `Shared source quote · Page ${report.evidence_page}`}</summary>
          <blockquote className="sp-release-quote" tabIndex={0} aria-label="Shared evidence">{report.evidence_text}</blockquote>
        </details>
      )}
      {report.status === 'pending' ? (
        <div className="sp-release-actions sp-admin-report-actions">
          <button className="sp-button sp-secondary" type="button" onClick={() => onAction(report, 'dismissed')}>Dismiss</button>
          <button className="sp-button sp-primary" type="button" onClick={() => onAction(report, 'reviewed')}>Mark reviewed</button>
        </div>
      ) : (
        <div className="sp-admin-decision">
          <strong>Decision reason</strong>
          <p className="sp-admin-note">{report.decision_reason}</p>
          <small className="sp-muted">{date.format(new Date(report.decided_at))}</small>
        </div>
      )}
    </li>
  )
}

function ReportsView({ onChanged }) {
  const [status, setStatus] = useState('pending')
  const [offset, setOffset] = useState(0)
  const [decision, setDecision] = useState(null)
  const load = useCallback((options) => getAdminReports({ ...options, status, offset }), [status, offset])
  const resource = useResource(load)
  const label = decision?.status === 'reviewed' ? 'Mark reviewed' : 'Dismiss report'

  function saved() {
    setDecision(null)
    if (offset && status === 'pending' && resource.data?.items.length === 1) {
      setOffset(Math.max(0, offset - ADMIN_PAGE_SIZE))
    } else {
      resource.retry()
    }
    onChanged()
  }

  return (
    <>
      <div className="sp-admin-controls">
        <label className="sp-field">
          Status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setOffset(0) }}>
            {Object.entries(reportStatuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            <option value="">All statuses</option>
          </select>
        </label>
        <button className="sp-button sp-secondary" type="button" onClick={resource.retry}>Refresh</button>
      </div>
      <ResourceState resource={resource} loading="Loading reports..." failure="Could not load the report queue." />
      {resource.data?.items.length === 0 && <p className="sp-muted sp-admin-empty">No reports in this view.</p>}
      {resource.data?.items.length > 0 && (
        <ul className="sp-admin-list">
          {resource.data.items.map((report) => (
            <ReportRow key={report.id} report={report} onAction={(item, next) => setDecision({ report: item, status: next })} />
          ))}
        </ul>
      )}
      <Paging page={resource.data} offset={offset} onOffset={setOffset} />
      {decision && (
        <ActionDialog title={label} action={label} description={`Report #${decision.report.id} · ${reportCategories[decision.report.category]}`}
          needsReason onClose={() => setDecision(null)} onSaved={saved}
          perform={(reason, options) => decideReport(decision.report.id, decision.status, reason, options)} />
      )}
    </>
  )
}

function StudentsView({ onChanged }) {
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [target, setTarget] = useState(null)
  const load = useCallback((options) => getAdminStudents({ ...options, query, offset }), [query, offset])
  const resource = useResource(load)
  const action = target?.is_active ? 'Deactivate' : 'Reactivate'

  function search(event) {
    event.preventDefault()
    if (offset === 0 && query === draft.trim()) resource.retry()
    setQuery(draft.trim())
    setOffset(0)
  }

  return (
    <>
      <form className="sp-admin-controls" role="search" onSubmit={search}>
        <label className="sp-field">
          Name or email
          <input type="search" value={draft} maxLength={255} onChange={(event) => setDraft(event.target.value)} />
        </label>
        <button className="sp-button sp-secondary" type="submit">Search</button>
        {query && (
          <button className="sp-text-button" type="button" onClick={() => { setDraft(''); setQuery(''); setOffset(0) }}>Clear</button>
        )}
      </form>
      <ResourceState resource={resource} loading="Loading students..." failure="Could not load students." />
      {resource.data?.items.length === 0 && <p className="sp-muted sp-admin-empty">No students matched.</p>}
      {resource.data?.items.length > 0 && (
        <ul className="sp-admin-list">
          {resource.data.items.map((student) => (
            <li className="sp-admin-student" key={student.id}>
              <div className="sp-admin-student-name">
                <h3>{student.full_name}</h3>
                <p className="sp-muted">{student.email} · #{student.id}</p>
              </div>
              <span className="sp-release-state" data-state={student.is_active ? 'active' : 'inactive'}>
                {student.is_active ? 'Active' : 'Inactive'}
              </span>
              <button className={`sp-button ${student.is_active ? 'sp-danger-outline' : 'sp-secondary'}`} type="button"
                aria-haspopup="dialog" aria-label={`${student.is_active ? 'Deactivate' : 'Reactivate'} ${student.full_name}`}
                onClick={() => setTarget(student)}>{student.is_active ? 'Deactivate' : 'Reactivate'}</button>
            </li>
          ))}
        </ul>
      )}
      <Paging page={resource.data} offset={offset} onOffset={setOffset} />
      {target && (
        <ActionDialog title={`${action} student`} action={action} danger={target.is_active}
          description={target.is_active ? `${target.full_name} will be signed out and blocked from signing in.`
            : `${target.full_name} will be able to sign in again.`}
          onClose={() => setTarget(null)}
          onSaved={() => { setTarget(null); resource.retry(); onChanged() }}
          perform={(_, options) => updateStudentStatus(target.id, !target.is_active, options)} />
      )}
    </>
  )
}

function latency(value) {
  return value == null ? 'N/A' : `${number.format(value)} ms`
}

function AIView({ ai, refreshing, refresh }) {
  return (
    <>
      <div className="sp-admin-row-header">
        <h2>Last {ai.window_days} days</h2>
        <button className="sp-button sp-secondary" type="button" onClick={refresh} disabled={refreshing}>Refresh</button>
      </div>
      <Metrics values={[
        ['Provider calls', number.format(ai.calls)],
        ['Failures', number.format(ai.failures)],
        ['Average latency', latency(ai.average_latency_ms)],
      ]} />
      {ai.operations.length > 0 ? (
        <table className="sp-admin-ai">
          <thead><tr><th scope="col">Operation</th><th scope="col">Calls</th><th scope="col">Failures</th><th scope="col">Avg. latency</th></tr></thead>
          <tbody>
            {ai.operations.map((row) => (
              <tr key={row.operation}>
                <th scope="row">{operationLabels[row.operation] ?? row.operation}</th>
                <td>{number.format(row.calls)}</td>
                <td>{number.format(row.failures)}</td>
                <td>{latency(row.average_latency_ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="sp-muted sp-admin-empty">No provider calls recorded.</p>}
    </>
  )
}

function AdminWorkspace({ initialStats }) {
  const [stats, setStats] = useState(initialStats)
  const [view, setView] = useState('reports')
  const refresh = useStudyMutation()
  const tabsId = useId()
  const tabs = useRef([])

  async function refreshStats() {
    const next = await refresh.run(({ signal }) => getAdminStats({
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    }))
    if (next) setStats(next)
  }

  function navigate(event, index) {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    const next = direction ? (views.length + index + direction) % views.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 : null
    if (next === null) return
    event.preventDefault()
    setView(views[next][0])
    tabs.current[next]?.focus()
  }

  return (
    <>
      <Metrics values={[
        ['Students', number.format(stats.students)], ['Active students', number.format(stats.active_students)],
        ['Documents', number.format(stats.documents)], ['Pending reports', number.format(stats.pending_reports)],
      ]} />
      {refresh.error && <p className="sp-error" role="alert">Could not refresh statistics. <button className="sp-text-button" type="button" onClick={refreshStats}>Retry</button></p>}
      <div className="sp-admin-tabs" role="tablist" aria-label="Administration views">
        {views.map(([name, label], index) => (
          <button type="button" role="tab" id={`${tabsId}-${name}`} key={name}
            ref={(element) => { tabs.current[index] = element }}
            tabIndex={view === name ? 0 : -1} aria-selected={view === name} aria-controls={`${tabsId}-panel-${name}`}
            onKeyDown={(event) => navigate(event, index)} onClick={() => setView(name)}>{label}</button>
        ))}
      </div>
      {views.map(([name]) => (
        <section className="sp-admin-view" key={name} role="tabpanel" id={`${tabsId}-panel-${name}`}
          aria-labelledby={`${tabsId}-${name}`} hidden={view !== name}>
          {view === name && (name === 'reports' ? <ReportsView onChanged={refreshStats} />
            : name === 'students' ? <StudentsView onChanged={refreshStats} />
              : <AIView ai={stats.ai} refreshing={refresh.pending} refresh={refreshStats} />)}
        </section>
      ))}
    </>
  )
}

export default function AdminPage() {
  const resource = useResource(getAdminStats)

  return (
    <div className="sp-page sp-admin">
      <header className="sp-page-heading">
        <div><h1>Administration</h1></div>
      </header>
      {resource.error?.status === 403
        ? <p className="sp-error" role="alert">Administrator access required.</p>
        : <ResourceState resource={resource} loading="Loading administration..." failure="Could not load administration." />}
      {resource.data && <AdminWorkspace initialStats={resource.data} />}
    </div>
  )
}
