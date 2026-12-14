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

test('release requests preserve authentication, cancellation and optional document filters', async (t) => {
  const { getStudyPlan, getStudyReport } = await server.ssrLoadModule('/src/api/studyPlanning.js')
  const { signal } = new AbortController()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'fixture-token' },
  })
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer fixture-token')
    assert.equal(request.signal, signal)
    const parsed = new URL(url)
    return Response.json(parsed.pathname + parsed.search)
  })
  assert.equal(await getStudyPlan({ signal }), '/study/plan')
  assert.equal(await getStudyPlan({ documentId: '14', signal }), '/study/plan?document_id=14')
  assert.equal(await getStudyReport({ days: 90, timezone: 'Asia/Bangkok', documentId: '14', signal }),
    '/analytics/study/report?days=90&timezone=Asia%2FBangkok&document_id=14')
  assert.equal(await getStudyReport({ signal }), '/analytics/study/report?days=30&timezone=UTC')
})

test('adaptive plan renders reasons, missed topics and exact guided destinations', async () => {
  const { StudyPlanActions } = await server.ssrLoadModule('/src/pages/StudyPlanPage.jsx')
  const common = { document_id: 8, document_title: 'Notes.pdf', section_title: 'Signals' }
  const actions = [
    { ...common, kind: 'resume', section_id: 3, part_id: 9, part_number: 2, missed_topics: [], reason: 'Not submitted.' },
    { ...common, kind: 'review', section_id: 5, part_id: 11, part_number: 1, missed_topics: ['A & B'], reason: 'Missed in practice.' },
    { ...common, kind: 'start', section_id: 7, part_id: null, missed_topics: [], reason: 'Ready to study.' },
  ]
  const html = renderToStaticMarkup(createElement(StudyPlanActions, { actions }))
  assert.match(html, /Resume quiz/)
  assert.match(html, /Not submitted\./)
  assert.match(html, /A &amp; B/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=3&amp;part=9"/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=5&amp;part=11"/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=7"/)
})

test('CSV download fetches raw attempt rows using the displayed report filters', async (t) => {
  const { downloadStudyReport } = await server.ssrLoadModule('/src/studyReportCsv.js')
  const { signal } = new AbortController()
  const report = {
    days: 7, timezone: 'Asia/Bangkok', document_id: 14, start_date: '2026-12-07', end_date: '2026-12-13',
  }
  const csv = 'attempt_id,kind\r\n17,retry\r\n18,document_quiz\r\n'
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'fixture-token' },
  })
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    const parsed = new URL(url)
    assert.equal(parsed.pathname + parsed.search,
      '/analytics/study/report/export?days=7&timezone=Asia%2FBangkok&document_id=14')
    assert.equal(request.headers.Authorization, 'Bearer fixture-token')
    assert.equal(request.signal, signal)
    return new Response(csv, { headers: { 'Content-Type': 'text/csv' } })
  })
  const link = { click: t.mock.fn(), remove: t.mock.fn() }
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => link, body: { append: t.mock.fn() } },
  })
  t.after(() => { delete globalThis.document })
  let downloaded
  t.mock.method(URL, 'createObjectURL', (blob) => { downloaded = blob; return 'blob:test' })
  await downloadStudyReport(report, { signal })
  assert.equal(await downloaded.text(), csv)
  assert.equal(link.download, 'study-attempts-2026-12-07-2026-12-13.csv')
  assert.equal(link.href, 'blob:test')
  assert.equal(link.click.mock.callCount(), 1)
})

test('activity report exposes all three submission types and review balances', async () => {
  const { StudyReportResults } = await server.ssrLoadModule('/src/pages/StudyReportPage.jsx')
  const report = {
    start_date: '2026-12-07', end_date: '2026-12-13',
    attempts: { initial: 2, retry: 1, document_quiz: 4 },
    review_progress: { opening: 1, newly_missed: 3, resolved: 2, needs_review: 2 },
    daily: [{ date: '2026-12-13', initial: 2, retry: 1, document_quiz: 4, newly_missed: 3, resolved: 2, needs_review: 2 }],
  }
  const html = renderToStaticMarkup(createElement(StudyReportResults, { report }))
  assert.match(html, /Guided initial/)
  assert.match(html, /Guided retry/)
  assert.match(html, /Whole-document quiz/)
  assert.match(html, /Needs review at start/)
  assert.match(html, /Needs review at end/)
  assert.match(html, /<time dateTime="2026-12-13"/)
})
