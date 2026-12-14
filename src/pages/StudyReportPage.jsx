import { useCallback, useState } from 'react'
import { getDocuments } from '../api/documents'
import { getStudyReport } from '../api/studyPlanning'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import StudyPicker from '../components/StudyPicker'
import { workspacePaths } from '../routes'
import { documentOptions } from '../studyCharts'
import { downloadStudyReport } from '../studyReportCsv'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'
import './studyReportPage.css'

const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const timezoneOptions = [
  ...(localTimezone === 'UTC' ? [] : [{ value: localTimezone, label: localTimezone }]),
  { value: 'UTC', label: 'UTC' },
]
const periods = ['7', '30', '90']
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
const formatDate = (day) => dateFormat.format(new Date(`${day}T00:00:00Z`))
const attemptMetrics = [['initial', 'Guided initial'], ['retry', 'Guided retry'], ['document_quiz', 'Whole-document quiz']]
const reviewMetrics = [
  ['opening', 'Needs review at start'], ['newly_missed', 'Newly missed'],
  ['resolved', 'Resolved'], ['needs_review', 'Needs review at end'],
]
const dailyMetrics = [...attemptMetrics, ...reviewMetrics.slice(1)]

function ReportMetrics({ metrics, values }) {
  return (
    <dl className="sp-report-metrics">
      {metrics.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{values[key]}</dd></div>)}
    </dl>
  )
}

export function StudyReportResults({ report }) {
  const total = attemptMetrics.reduce((sum, [key]) => sum + report.attempts[key], 0)
  const hasActivity = total > 0 || report.review_progress.opening > 0

  return (
    <>
      <section className="sp-report-band" aria-labelledby="report-attempts">
        <div className="sp-section-heading">
          <div><h2 id="report-attempts">Submitted attempts</h2>
            <p><time dateTime={report.start_date}>{formatDate(report.start_date)}</time> to <time dateTime={report.end_date}>{formatDate(report.end_date)}</time></p>
          </div>
        </div>
        <ReportMetrics metrics={[['total', 'Total attempts'], ...attemptMetrics]} values={{ ...report.attempts, total }} />
      </section>
      <section className="sp-report-band" aria-labelledby="report-review">
        <div className="sp-section-heading"><h2 id="report-review">Review progress</h2></div>
        <ReportMetrics metrics={reviewMetrics} values={report.review_progress} />
      </section>
      <section className="sp-report-band" aria-labelledby="report-daily">
        <div className="sp-section-heading"><h2 id="report-daily">Daily activity</h2></div>
        {hasActivity ? (
          <div className="sp-report-table-scroll" role="region" aria-labelledby="report-daily" tabIndex={0}>
            <table className="sp-report-table" aria-label="Daily study activity">
              <thead><tr><th scope="col">Date</th>{dailyMetrics.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead>
              <tbody>
                {report.daily.toReversed().map((day) => (
                  <tr key={day.date}>
                    <th scope="row"><time dateTime={day.date}>{formatDate(day.date)}</time></th>
                    {dailyMetrics.map(([key]) => <td key={key}>{day[key]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="sp-muted">No study activity in this period.</p>}
      </section>
    </>
  )
}

export default function StudyReportPage() {
  const [days, setDays] = useState('30')
  const [documentId, setDocumentId] = useState('')
  const [timezone, setTimezone] = useState(localTimezone)
  const documentsResource = useResource(getDocuments)
  const documents = Array.isArray(documentsResource.data) ? documentsResource.data : documentsResource.data?.documents ?? []
  const options = documentOptions(documents)
  const load = useCallback(({ signal }) => getStudyReport({ days, documentId, timezone, signal }), [days, documentId, timezone])
  const resource = useResource(load)
  const report = resource.data
  const attemptExport = useStudyMutation()

  async function downloadAttempts() {
    if (!report || attemptExport.pending) return
    await attemptExport.run(({ signal }) => downloadStudyReport(report, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    }))
  }

  return (
    <div className="sp-page sp-activity-report">
      <header className="sp-page-heading">
        <div><RouteLink className="sp-text-button" to={workspacePaths.dashboard}><span aria-hidden="true">&larr;</span> Dashboard</RouteLink>
          <h1>Activity report</h1>
        </div>
        <button className="sp-button sp-secondary" type="button" disabled={!report || attemptExport.pending}
          onClick={downloadAttempts}>
          <span aria-hidden="true">&darr;</span> {attemptExport.pending ? 'Exporting...' : 'Export attempts'}
        </button>
      </header>
      <div className="sp-report-filters">
        <fieldset className="sp-report-period">
          <legend>Date range</legend>
          <div>
            {periods.map((period) => (
              <label key={period}>
                <input type="radio" name="report-period" value={period} checked={days === period}
                  onChange={() => setDays(period)} />
                <span>{period} days</span>
              </label>
            ))}
          </div>
        </fieldset>
        <StudyPicker label="Document" value={documentId} onChange={setDocumentId}
          options={[{ value: '', label: 'All documents' }, ...options]}
          disabled={documentsResource.status !== 'success' || documents.length === 0} />
        <StudyPicker label="Time zone" value={timezone} onChange={setTimezone} options={timezoneOptions}
          disabled={timezoneOptions.length === 1} />
      </div>
      <ResourceState resource={documentsResource} loading="Loading documents..." failure="Could not load the document filter." />
      <ResourceState resource={resource} loading="Loading activity report..." failure="Could not load your activity report." />
      {attemptExport.error && <p className="sp-error" role="alert">Could not export your attempts. Try again.</p>}
      {report && <StudyReportResults report={report} />}
    </div>
  )
}
