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

const loadFlow = () => server.ssrLoadModule('/src/security/googleFlow.js')
const origin = 'http://localhost:5173'
const googleUrl = 'https://accounts.google.com/o/oauth2/v2/auth?state=test'
const handoff = 'a'.repeat(43)

function browser(t, initialToken = null) {
  const session = new Map()
  const replacements = []
  const redirects = []
  const location = new URL('/sign-in', origin)
  location.assign = (url) => redirects.push(url)
  let token = initialToken
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => token, setItem: (_, value) => { token = value }, removeItem: () => { token = null } },
  })
  const window = {
    location,
    history: { replaceState: (_, __, path) => { replacements.push(path); location.href = new URL(path, origin).href } },
    sessionStorage: {
      getItem: (key) => session.get(key),
      setItem: (key, value) => session.set(key, value),
      removeItem: (key) => session.delete(key),
    },
  }
  Object.defineProperty(globalThis, 'window', { configurable: true, value: window })
  t.after(() => { delete globalThis.window })
  return { session, replacements, redirects, location, token: () => token }
}

test('sign-in and sign-up offer Google before the availability check returns', async () => {
  const { default: LoginPage } = await server.ssrLoadModule('/src/pages/LoginPage.jsx')
  for (const mode of ['login', 'signup']) {
    const html = renderToStaticMarkup(createElement(LoginPage, { mode, theme: 'day' }))
    assert.match(html, /Continue with Google/)
    assert.match(html, /Email address/)
  }
})

test('Google sign-in allows a slow first response without repeating the start request', async (t) => {
  const ui = browser(t)
  const { startGoogleFlow } = await loadFlow()
  const timeout = t.mock.method(AbortSignal, 'timeout')
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({ authorization_url: googleUrl }))
  await startGoogleFlow()
  assert.ok(timeout.mock.calls[0].arguments[0] >= 60_000)
  assert.equal(request.mock.callCount(), 1)
  assert.deepEqual(ui.redirects, [googleUrl])
})

test('Google callback is a public route', async () => {
  const { readRoute } = await server.ssrLoadModule('/src/routes.js')
  assert.deepEqual(readRoute(new URL('/auth/google/complete', origin)), { page: 'google-complete' })
})

test('Google sign-in scrubs the callback, exchanges once, and restores the original destination', async (t) => {
  const ui = browser(t)
  const { startGoogleFlow, finishGoogleFlow, challengeFor } = await loadFlow()
  let challenge
  let exchanges = 0
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, undefined)
    const body = JSON.parse(request.body)
    if (new URL(url).pathname === '/auth/google/start') {
      challenge = body.browser_challenge
      assert.match(challenge, /^[\w-]{43}$/)
      return Response.json({ authorization_url: googleUrl })
    }
    assert.equal(new URL(url).pathname, '/auth/google/finish')
    assert.equal(body.code, handoff)
    assert.equal(await challengeFor(body.browser_verifier), challenge)
    assert.equal(ui.location.hash, '')
    assert.equal(ui.session.size, 0)
    exchanges += 1
    return Response.json({ access_token: 'new-token' })
  })
  await startGoogleFlow({ mode: 'signup', returnPath: '/library/3?tool=quiz' })
  assert.deepEqual(ui.redirects, [googleUrl])
  ui.location.href = `${origin}/auth/google/complete#code=${handoff}`
  assert.deepEqual(await finishGoogleFlow(), {
    path: '/library/3?tool=quiz',
  })
  assert.deepEqual(ui.replacements, ['/auth/google/complete'])
  assert.equal(ui.token(), 'new-token')
  assert.equal((await finishGoogleFlow()).error, 'This Google confirmation expired. Please start again.')
  assert.equal(exchanges, 1)
})

test('Google link uses the current password exactly and refuses to finish under another session', async (t) => {
  const ui = browser(t, 'original-token')
  const { startGoogleFlow, finishGoogleFlow } = await loadFlow()
  const password = ' exact password '
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(new URL(url).pathname, '/users/me/google/start')
    assert.equal(request.headers.Authorization, 'Bearer original-token')
    const body = JSON.parse(request.body)
    assert.equal(body.intent, 'link')
    assert.equal(body.current_password, password)
    return Response.json({ authorization_url: googleUrl })
  })
  await startGoogleFlow({ intent: 'link', password })
  const pending = [...ui.session.values()][0]
  assert.ok(!pending.includes(password) && !pending.includes('original-token'))
  ui.location.href = `${origin}/auth/google/complete#code=${handoff}`
  localStorage.setItem('access_token', 'different-token')
  assert.equal((await finishGoogleFlow()).error, 'Your StudyPilot session changed. Please start again.')
  assert.equal(ui.token(), 'different-token')
})

test('Google-only deletion clears the local session only after authenticated confirmation', async (t) => {
  const ui = browser(t, 'original-token')
  const { startGoogleFlow, finishGoogleFlow } = await loadFlow()
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer original-token')
    const body = JSON.parse(request.body)
    assert.equal(body.intent, 'delete')
    assert.equal(body.current_password, undefined)
    if (new URL(url).pathname === '/users/me/google/start') return Response.json({ authorization_url: googleUrl })
    assert.equal(new URL(url).pathname, '/users/me/google/finish')
    assert.equal(body.code, handoff)
    return Response.json({ action: 'deleted' })
  })
  await startGoogleFlow({ intent: 'delete' })
  assert.equal(ui.token(), 'original-token')
  ui.location.href = `${origin}/auth/google/complete#code=${handoff}`
  assert.equal((await finishGoogleFlow()).path, '/sign-in')
  assert.equal(ui.token(), null)
})

test('Google linking refreshes Account without replacing its token', async (t) => {
  const ui = browser(t, 'original-token')
  const { startGoogleFlow, finishGoogleFlow } = await loadFlow()
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer original-token')
    if (new URL(url).pathname === '/users/me/google/start') return Response.json({ authorization_url: googleUrl })
    assert.equal(new URL(url).pathname, '/users/me/google/finish')
    assert.equal(JSON.parse(request.body).intent, 'link')
    return Response.json({ action: 'linked' })
  })
  await startGoogleFlow({ intent: 'link', password: 'local-test-only' })
  ui.location.href = `${origin}/auth/google/complete#code=${handoff}`
  assert.equal((await finishGoogleFlow()).path, '/account')
  assert.equal(ui.token(), 'original-token')
})

test('a Google sign-in cannot overwrite a session established during the final request', async (t) => {
  const ui = browser(t)
  const { startGoogleFlow, finishGoogleFlow } = await loadFlow()
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (new URL(url).pathname === '/auth/google/start') return Response.json({ authorization_url: googleUrl })
    localStorage.setItem('access_token', 'other-session')
    return Response.json({ access_token: 'google-token' })
  })
  await startGoogleFlow()
  ui.location.href = `${origin}/auth/google/complete#code=${handoff}`
  assert.equal((await finishGoogleFlow()).error, 'Your StudyPilot session changed. Please start again.')
  assert.equal(ui.token(), 'other-session')
})

test('a canceled flow returns to the original form without making a finish request', async (t) => {
  const ui = browser(t)
  const { startGoogleFlow, finishGoogleFlow } = await loadFlow()
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/auth/google/start')
    return Response.json({ authorization_url: googleUrl })
  })
  await startGoogleFlow({ mode: 'signup' })
  ui.location.href = `${origin}/auth/google/complete#${new URLSearchParams({ error: 'google_canceled' })}`
  assert.deepEqual(await finishGoogleFlow(), {
    backPath: '/sign-up', error: 'Google sign-in was canceled.',
  })
  assert.equal(ui.session.size, 0)
  assert.equal(ui.location.hash, '')
})

test('Google availability is public and an unexpected redirect never leaves StudyPilot', async (t) => {
  const ui = browser(t, 'original-token')
  const { startGoogleFlow } = await loadFlow()
  const { getGoogleAuthConfig } = await server.ssrLoadModule('/src/api/auth.js')
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(request.headers.Authorization, undefined)
    return new URL(url).pathname === '/auth/google/config'
      ? Response.json({ enabled: false })
      : Response.json({ authorization_url: 'https://example.test/redirect' })
  })
  assert.deepEqual(await getGoogleAuthConfig(), { enabled: false })
  await assert.rejects(startGoogleFlow(), /Google did not return a valid sign-in address/)
  assert.deepEqual(ui.redirects, [])
  assert.equal(ui.session.size, 0)
})
