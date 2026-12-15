import { useCallback } from 'react'
import { getAdminStorage } from '../../api/admin'
import { AdminMetrics, Engagement, Timeline } from '../../components/admin/AdminCharts'
import { decimal, sum } from '../../components/admin/metrics'
import { StorageUsage } from '../../components/admin/StorageUsage'
import ResourceState from '../../components/ResourceState'
import useResource from '../../useResource'

const attempts = [['guided_attempts', 'Guided'], ['document_attempts', 'Document']]

export default function AdminAnalyticsPage({ stats, days }) {
  const storage = useResource(useCallback(({ signal }) => getAdminStorage({ days, signal }), [days]))
  const series = stats.daily_activity
  const active = stats.active_learners
  const submissions = sum(series, 'attempts')
  return (
    <>
      <AdminMetrics values={[
        ['Active learners', active], ['Quiz attempts', submissions],
        ['Attempts per learner', active ? decimal.format(submissions / active) : 'N/A'],
        ['PDF uploads', sum(series, 'uploads')],
      ]} />
      <div className="adm-split adm-analytics">
        <section>
          <h2>Active learners</h2>
          <p>Students who submitted a quiz or guided practice attempt.</p>
          <Timeline days={series} field="active_learners" label="active learners" noun="learner" total={active} kind="line" />
        </section>
        <section>
          <h2>Quiz participation</h2>
          <p>First attempts and retries by quiz type.</p>
          <Timeline days={series} field="attempts" label="quiz attempts" noun="attempt" split={attempts} />
        </section>
        <section>
          <h2>Student registrations</h2>
          <Timeline days={series} field="registrations" label="registrations" noun="registration" kind="line" />
        </section>
        <section>
          <h2>PDF uploads</h2>
          <Timeline days={series} field="uploads" label="uploads" noun="upload" />
        </section>
      </div>
      <div className="adm-split adm-bottom">
        <section>
          <h2>Learning activity</h2>
          <p>Daily active learners</p>
          <Engagement days={series} />
        </section>
        <section>
          <h2>PDF storage</h2>
          <ResourceState resource={storage} loading="Checking PDF storage..." failure="Storage measurements could not be loaded." />
          {storage.data && <StorageUsage report={storage.data} />}
        </section>
      </div>
    </>
  )
}
