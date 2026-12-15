import { AdminMetrics, Timeline } from '../../components/admin/AdminCharts'
import { decimal } from '../../components/admin/metrics'
import RouteLink from '../../components/RouteLink'
import { adminPaths } from '../../routes'

const operationLabels = {
  summary: 'Summaries', flashcards: 'Flashcards', quiz: 'Quizzes', roadmap: 'Roadmaps',
  study_outline: 'Study outlines', study_lesson: 'Study lessons', study_quiz: 'Study quizzes',
}

function latency(value) {
  return value == null ? 'N/A' : decimal.format(value) + ' ms'
}

export default function AdminAIPage({ ai, compact = false }) {
  const successes = ai.calls - ai.failures
  const rate = ai.calls ? decimal.format(100 * successes / ai.calls) + '%' : 'N/A'
  if (compact) {
    return (
      <section>
        <div className="adm-section-title"><h2>AI performance</h2>
          <RouteLink to={adminPaths.ai}>View details</RouteLink></div>
        <dl className="adm-facts">
          <div><dt>Success rate</dt><dd>{rate}</dd></div>
          <div><dt>Total requests</dt><dd>{ai.calls.toLocaleString()}</dd></div>
          <div><dt>Failed requests</dt><dd>{ai.failures.toLocaleString()}</dd></div>
          <div><dt>Average response time</dt><dd>{latency(ai.average_latency_ms)}</dd></div>
        </dl>
      </section>
    )
  }

  return (
    <>
      <AdminMetrics values={[
        ['Total requests', ai.calls], ['Successful', successes], ['Failed', ai.failures],
        ['Success rate', rate], ['Avg. response time', latency(ai.average_latency_ms)],
      ]} />
      {ai.calls > 0 && ai.daily?.length > 0 && (
        <div className="adm-split adm-analytics">
          <section>
            <h2>Request volume</h2>
            <Timeline days={ai.daily} field="calls" label="AI requests" noun="request" />
          </section>
          <section>
            <h2>Request failures</h2>
            <Timeline days={ai.daily} field="failures" label="failures" noun="failure" kind="line" allowZero />
          </section>
        </div>
      )}
      {ai.operations.length > 0 ? (
        <section>
          <h2>Usage by feature</h2>
          <table className="sp-admin-table sp-admin-ai" aria-label="AI usage by operation">
            <thead><tr><th>Feature</th><th>Requests</th><th>Failures</th><th>Avg. response time</th></tr></thead>
            <tbody>
              {ai.operations.map(row => (
                <tr key={row.operation}>
                  <th scope="row">{operationLabels[row.operation] ?? row.operation}</th>
                  <td data-label="Requests">{row.calls.toLocaleString()}</td>
                  <td data-label="Failures">{row.failures.toLocaleString()}</td>
                  <td data-label="Avg. response time">{latency(row.average_latency_ms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : <p className="sp-admin-empty">No recorded AI requests in the last {ai.window_days} days.</p>}
    </>
  )
}
