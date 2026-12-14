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

test('plan requests preserve authentication, cancellation and optional document filters', async (t) => {
  const { getStudyPlan } = await server.ssrLoadModule('/src/api/studyPlanning.js')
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
  assert.equal((html.match(/>Up next</g) ?? []).length, 1)
  assert.equal((html.match(/sp-adaptive-link sp-primary/g) ?? []).length, 1)
  assert.match(html, /Resume quiz/)
  assert.match(html, /Not submitted\./)
  assert.doesNotMatch(html, /Ready to study\./)
  assert.match(html, /A &amp; B/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=3&amp;part=9"/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=5&amp;part=11"/)
  assert.match(html, /href="\/library\/8\?tool=study&amp;section=7"/)
})

test('retired features are no longer workspace routes', async () => {
  const { readRoute } = await server.ssrLoadModule('/src/routes.js')
  const route = (path) => readRoute(new URL(path, 'http://localhost'), true)
  assert.equal(route('/ai-tutor?document=7').page, 'not-found')
  assert.equal(route('/activity-report').page, 'not-found')
  assert.equal(route('/dashboard').page, 'dashboard')
  assert.equal(route('/study-plan').page, 'study-plan')
})
