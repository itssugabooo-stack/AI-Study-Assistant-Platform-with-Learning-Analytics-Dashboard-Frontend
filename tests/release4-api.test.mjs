import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

const api = await server.ssrLoadModule('/src/api/admin.js')

test('admin requests remain authenticated and pass through filters', async (t) => {
  const { signal } = new AbortController()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'test-token' },
  })
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    assert.equal(request.signal, signal)
    const parsed = new URL(url)
    return Response.json([
      request.method ?? 'GET', parsed.pathname + parsed.search, request.body ? JSON.parse(request.body) : null,
    ])
  })
  assert.deepEqual(await api.getAdminStats({ signal, timezone: 'Asia/Bangkok' }), ['GET', '/admin/stats?timezone=Asia%2FBangkok', null])
  assert.deepEqual(await api.getAdminStudents({ signal, query: 'Ada & Co', status: 'inactive', offset: 20 }),
    ['GET', '/admin/students?limit=20&offset=20&q=Ada+%26+Co&status=inactive', null])
  assert.deepEqual(await api.updateStudentStatus(12, false, { signal }),
    ['PATCH', '/admin/students/12/status', { is_active: false }])
  assert.deepEqual(await api.getAdminActions({
    signal, timezone: 'Asia/Bangkok', query: '#4', action: 'student_deactivated',
    fromDate: '2026-12-01', toDate: '2026-12-15', offset: 20,
  }), ['GET', '/admin/actions?limit=20&offset=20&q=%234&action=student_deactivated&from_date=2026-12-01&to_date=2026-12-15&timezone=Asia%2FBangkok', null])
  assert.equal('getAdminReports' in api, false)
  assert.equal('decideReport' in api, false)
  assert.equal((await api.getAdminStats({ days: 90, timezone: 'UTC', signal }))[1], '/admin/stats?timezone=UTC&days=90')
  assert.equal((await api.getAdminStudents({ sort: 'name', order: 'asc', signal }))[1],
    '/admin/students?limit=20&offset=0&sort=name&order=asc')
  assert.equal((await api.getAdminHealth({ signal }))[1], '/admin/health')
  assert.equal((await api.getAdminStorage({ days: 7, signal }))[1], '/admin/storage?days=7')
})

test('admin layout replaces the student navigation including on Account', async () => {
  const { default: Layout } = await server.ssrLoadModule('/src/components/admin/AdminLayout.jsx')
  const html = renderToStaticMarkup(createElement(Layout, { view: 'account', theme: 'day' }))
  for (const path of ['/admin','/admin/students','/admin/analytics','/admin/ai','/admin/health','/admin/activity','/account']) {
    assert.ok(html.includes('href="' + path + '"'), path)
  }
  assert.match(html, /Administrator/)
  assert.doesNotMatch(html, /href="\/(library|dashboard|practice|study-plan)"/)
})

test('student rows reveal only available sign-in methods and status', async () => {
  const { StudentRows } = await server.ssrLoadModule('/src/components/AdminDirectory.jsx')
  const html = renderToStaticMarkup(createElement(StudentRows, { students: [{
    id: 8, full_name: 'Student', email: 'a@example.test', is_active: true, created_at: '2026-10-10',
    has_password: true, google_connected: true,
  }] }))
  assert.match(html, /Google/)
  assert.match(html, /Password/)
  assert.match(html, /Enabled/)
})

test('overview shows totals, accessible daily data and an honest empty state', async () => {
  const { default: Overview } = await server.ssrLoadModule('/src/components/AdminOverview.jsx')
  const days = Array.from({ length: 30 }, (_, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, '0')}`, registrations: 1, uploads: 0, attempts: 0,
  }))
  const stats = { students: 120, active_students: 106, documents: 84, quiz_attempts: 307, daily_activity: days }
  const render = () => renderToStaticMarkup(createElement(Overview, { stats }))
  assert.match(render(), /No quiz attempts/)
  days[29].attempts = 7
  days[0].attempts = 8
  const html = render()
  assert.match(html, /307/)
  assert.match(html, />15</)
  assert.match(html, /aria-valuetext="[^"]*7 quiz attempts"/)
  assert.match(html, /Registrations/)
  assert.match(html, /PDF uploads/)
  assert.doesNotMatch(html, /NaN|undefined|Reports|Tutor/)
})

test('AI activity distinguishes failed requests from missing data', async () => {
  const { AIView } = await server.ssrLoadModule('/src/pages/AdminPage.jsx')
  const ai = { calls: 0, failures: 0, average_latency_ms: null, window_days: 30, operations: [] }
  const render = () => renderToStaticMarkup(createElement(AIView, { ai }))
  assert.doesNotMatch(render(), /NaN|Infinity|100%|0%/)
  Object.assign(ai, { calls: 40, failures: 3, average_latency_ms: 875 })
  assert.match(render(), /92\.5%/)
  assert.match(render(), />37</)
  assert.match(render(), /875 ms/)
})

test('period metrics use distinct learners, not summed daily users or all-time totals', async () => {
  const { default: Analytics } = await server.ssrLoadModule('/src/pages/admin/AdminAnalyticsPage.jsx')
  const daily_activity = Array.from({ length: 7 }, (_, i) => ({
    date: '2026-12-0' + (i + 1), active_learners: 1, attempts: 2, guided_attempts: 1,
    document_attempts: 1, uploads: 0, registrations: 0,
  }))
  const html = renderToStaticMarkup(createElement(Analytics, {
    stats: { daily_activity, active_learners: 2, quiz_attempts: 400 }, days: 7,
  }))
  assert.match(html, /Attempts per learner/)
  assert.match(html, />7</)
  assert.match(html, /Guided/)
  assert.match(html, /Document/)
  assert.doesNotMatch(html, /400|NaN|undefined|Infinity/)
})

test('health uses evidence and storage never implies a missing quota or history', async () => {
  const { Services } = await server.ssrLoadModule('/src/pages/admin/AdminHealthPage.jsx')
  const { StorageUsage } = await server.ssrLoadModule('/src/components/admin/StorageUsage.jsx')
  const services = [{ key: 'brevo', status: 'unknown', checked_at: null, detail: 'No recent requests.' }]
  const health = renderToStaticMarkup(createElement(Services, { services }))
  assert.match(health, /Brevo/)
  assert.match(health, /Unknown/)
  assert.doesNotMatch(health, /Healthy|1970/)
  const report = { file_count: 5, measured_count: 2, measured_bytes: 2048, used_bytes: null, average_bytes: null,
    quota_bytes: null, utilization_percent: null, history: [], measured_at: null }
  const render = () => renderToStaticMarkup(createElement(StorageUsage, { report }))
  assert.match(render(), /2 of 5/)
  assert.match(render(), /Measured files only/)
  assert.match(render(), /2 KiB/)
  assert.doesNotMatch(render(), /%|NaN|undefined|1970|<progress|Warning|Critical/)
  Object.assign(report, { measured_count: 5, used_bytes: 2048, quota_bytes: 2560, utilization_percent: 80 })
  assert.match(render(), /Warning/)
  Object.assign(report, { used_bytes: 2304, utilization_percent: 90 })
  assert.match(render(), /Critical/)
})
