import { useCallback, useState } from 'react'
import { Search } from 'lucide-react'
import { ADMIN_PAGE_SIZE, getAdminActions, getAdminStudents, updateStudentStatus } from '../api/admin'
import ReleaseDialog from './ReleaseDialog'
import ResourceState from './ResourceState'
import StudyPicker from './StudyPicker'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const joined = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const statuses = [
  { value: '', label: 'All statuses' }, { value: 'active', label: 'Enabled' }, { value: 'inactive', label: 'Deactivated' },
]
const sorting = [
  { value: 'registered:desc', label: 'Newest first' },
  { value: 'registered:asc', label: 'Oldest first' },
  { value: 'name:asc', label: 'Name A to Z' },
  { value: 'name:desc', label: 'Name Z to A' },
  { value: 'status:asc', label: 'Enabled first' },
  { value: 'status:desc', label: 'Deactivated first' },
]
const actions = [
  { value: '', label: 'All actions' },
  { value: 'student_deactivated', label: 'Deactivated' },
  { value: 'student_reactivated', label: 'Reactivated' },
]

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

function StatusDialog({ student, onClose, onSaved }) {
  const mutation = useStudyMutation()
  const active = student.is_active
  const action = active ? 'Deactivate' : 'Reactivate'

  async function submit(event) {
    event.preventDefault()
    const result = await mutation.run(({ signal }) => updateStudentStatus(student.id, !active, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    }))
    if (result) onSaved()
  }

  return (
    <ReleaseDialog title={`${action} student?`} pending={mutation.pending} onClose={onClose}>
      <form className="sp-release-form" onSubmit={submit}>
        <p><strong>{student.full_name}</strong> ({student.email}) {active
          ? 'will be signed out and blocked from signing in.' : 'will be able to sign in again.'}</p>
        {mutation.error && (
          <p className="sp-error" role="alert">
            {mutation.error.status === 404 ? 'This student account is no longer available.' : 'Could not confirm the change. Refresh the list to check.'}
          </p>
        )}
        <div className="sp-actions">
          <button className="sp-button sp-secondary" type="button" onClick={onClose} disabled={mutation.pending}>Cancel</button>
          <button type="submit" className={`sp-button ${active ? 'sp-danger' : 'sp-primary'}`}
            disabled={mutation.pending}>{mutation.pending ? 'Saving...' : action}</button>
        </div>
      </form>
    </ReleaseDialog>
  )
}

export function StudentRows({ students, onSelect }) {
  return (
    <table className="sp-admin-table sp-admin-students" aria-label="Students">
      <thead><tr><th>Student</th><th>Registered</th><th>Sign-in methods</th><th>Status</th><th>Access</th></tr></thead>
      <tbody>
        {students.map(student => (
          <tr key={student.id}>
            <th scope="row">{student.full_name}<small>{student.email} &middot; #{student.id}</small></th>
            <td data-label="Registered"><time dateTime={student.created_at}>{joined.format(new Date(student.created_at))}</time></td>
            <td data-label="Sign-in methods"><span>{[student.has_password && 'Password', student.google_connected && 'Google'].filter(Boolean).join(' + ') || 'Unknown'}</span></td>
            <td data-label="Status">
              <span className="sp-admin-status" data-active={student.is_active}>{student.is_active ? 'Enabled' : 'Deactivated'}</span>
            </td>
            <td>
              <button className={`sp-button ${student.is_active ? 'sp-danger-outline' : 'sp-secondary'}`} type="button"
                aria-haspopup="dialog" aria-label={`${student.is_active ? 'Deactivate' : 'Reactivate'} ${student.full_name}`}
                onClick={() => onSelect(student)}>{student.is_active ? 'Deactivate' : 'Reactivate'}</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ActionRows({ entries }) {
  return (
    <table className="sp-admin-table sp-admin-log" aria-label="Account activity">
      <thead><tr><th>Administrator</th><th>Action</th><th>Student</th><th>Date and time</th></tr></thead>
      <tbody>
        {entries.map(item => (
          <tr key={item.id}>
            <th scope="row" data-label="Administrator">
              <span>{item.admin_name ?? 'Deleted administrator'}{item.admin_id != null && <small>#{item.admin_id}</small>}</span>
            </th>
            <td data-label="Action">
              <span className="sp-admin-status" data-active={item.action === 'student_reactivated'}>
                {actions.find(action => action.value === item.action)?.label}
              </span>
            </td>
            <td data-label="Student"><span>{item.student_name ?? 'Deleted student'}<small>#{item.student_id}</small></span></td>
            <td data-label="Date and time"><time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const emptyFilters = { query: '', filter: '', fromDate: '', toDate: '', offset: 0, sorting: 'registered:desc' }

export default function AdminDirectory({ log, initialStatus }) {
  const [target, setTarget] = useState(null)
  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState(() => ({
    ...emptyFilters, filter: statuses.some(s => s.value === initialStatus) ? initialStatus : '',
  }))
  const { filter, query, fromDate, toDate, offset } = filters
  const [sort, order] = filters.sorting.split(':')
  const load = useCallback(({ signal }) => log
    ? getAdminActions({ query, action: filter, fromDate, toDate, offset, signal })
    : getAdminStudents({ query, status: filter, offset, signal, sort, order }),
  [log, query, filter, fromDate, toDate, offset, sort, order])
  const resource = useResource(load)
  const items = resource.data?.items
  const filtered = !!(filter || query || fromDate || toDate)

  function update(change) {
    setFilters({ ...filters, offset: 0, ...change })
  }

  function search(event) {
    event.preventDefault()
    if (!offset && query === draft.trim()) resource.retry()
    else update({ query: draft.trim() })
  }

  function saved() {
    setTarget(null)
    if (filter && offset && items?.length === 1) update({ offset: offset - ADMIN_PAGE_SIZE })
    else resource.retry()
  }

  return (
    <>
      <form className="sp-admin-controls" role="search" onSubmit={search}>
        <label className="sp-field sp-admin-query">
          {log ? 'Name or account ID' : 'Name or email'}
          <input type="search" value={draft} maxLength={255} onChange={event => setDraft(event.target.value)} />
        </label>
        <StudyPicker label={log ? 'Action' : 'Status'} value={filter} options={log ? actions : statuses}
          onChange={value => update({ filter: value })} />
        {!log && <StudyPicker label="Sort by" value={filters.sorting} options={sorting}
          onChange={value => update({ sorting: value })} />}
        {log && (
          <div className="sp-admin-range">
            <label className="sp-field">From
              <input type="date" value={fromDate} max={toDate || undefined}
                onChange={event => update({ fromDate: event.target.value })} />
            </label>
            <label className="sp-field">To
              <input type="date" value={toDate} min={fromDate}
                onChange={event => update({ toDate: event.target.value })} />
            </label>
          </div>
        )}
        <div className="sp-actions">
          <button className="sp-button sp-primary" type="submit"><Search size={16} aria-hidden="true" />Search</button>
          {(filtered || draft) && (
            <button className="sp-text-button" type="button" onClick={() => { setDraft(''); setFilters(emptyFilters) }}>Clear</button>
          )}
        </div>
      </form>
      <ResourceState resource={resource} loading={log ? 'Loading activity...' : 'Loading students...'}
        failure={resource.error?.status === 422 ? 'Check the filters and date range.' : log ? 'Could not load activity.' : 'Could not load students.'} />
      {items?.length === 0 && <p className="sp-admin-empty">
        {filtered ? 'No matches for these filters.' : log ? 'No account status changes yet.' : 'No students yet.'}
      </p>}
      {items?.length > 0 && (log ? <ActionRows entries={items} /> : <StudentRows students={items} onSelect={setTarget} />)}
      <Paging page={resource.data} offset={offset} onOffset={offset => update({ offset })} />
      {target && <StatusDialog student={target} onClose={() => setTarget(null)} onSaved={saved} />}
    </>
  )
}
