import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

const documents = await server.ssrLoadModule('/src/api/documents.js')
const flashcards = await server.ssrLoadModule('/src/api/flashcards.js')
const auth = await server.ssrLoadModule('/src/api/auth.js')
const { readRoute } = await server.ssrLoadModule('/src/routes.js')

test('deletion sends authenticated, cancellable DELETE requests without bodies', async (t) => {
  const { signal } = new AbortController()
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.method, 'DELETE')
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    assert.equal(request.signal, signal)
    assert.equal(request.body, undefined)
    calls.push(new URL(url).pathname)
    return new Response(null, { status: 204 })
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'test-token' },
  })
  for (const request of [
    () => documents.deleteDocument(12, { signal }),
    () => flashcards.deleteFlashcard(4, { signal }),
  ]) assert.equal(await request(), null)
  assert.deepEqual(calls, ['/documents/12', '/flashcards/4'])
})

test('account deletion sends the current password in the authenticated request body', async (t) => {
  const { signal } = new AbortController()
  const password = ' test password '
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(new URL(url).pathname, '/users/me/delete')
    assert.equal(new URL(url).search, '')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers.Authorization, 'Bearer test-token')
    assert.equal(request.signal, signal)
    assert.deepEqual(JSON.parse(request.body), { password })
    return Response.json({}, { status: 200 })
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'test-token' },
  })
  assert.deepEqual(await auth.deleteAccount(password, { signal }), {})
})

test('the account page requires a workspace session', () => {
  assert.deepEqual(readRoute(new URL('https://example.test/account')), { page: 'account', workspace: true })
})
