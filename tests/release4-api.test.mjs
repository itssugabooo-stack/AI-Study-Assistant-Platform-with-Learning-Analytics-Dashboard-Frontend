import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

const api = await server.ssrLoadModule('/src/api/admin.js')

test('admin and reporting requests match the authenticated Release 4 contract', async (t) => {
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
  const report = { document_id: 12, category: 'other', note: 'Check this' }
  assert.deepEqual(await api.createReport(report, { signal }), ['POST', '/reports', report])
  assert.deepEqual(await api.getMyReports({ signal }), ['GET', '/reports/me', null])
  assert.deepEqual(await api.getAdminStats({ signal }), ['GET', '/admin/stats', null])
  assert.deepEqual(await api.getAdminStudents({ signal, query: 'Ada & Co', offset: 20 }),
    ['GET', '/admin/students?limit=20&offset=20&q=Ada+%26+Co', null])
  assert.deepEqual(await api.updateStudentStatus(12, false, { signal }),
    ['PATCH', '/admin/students/12/status', { is_active: false }])
  assert.deepEqual(await api.getAdminReports({ signal, status: 'pending' }),
    ['GET', '/admin/reports?limit=20&offset=0&status=pending', null])
  assert.deepEqual(await api.decideReport(10, 'dismissed', 'Duplicate', { signal }),
    ['PATCH', '/admin/reports/10', { status: 'dismissed', reason: 'Duplicate' }])
})
