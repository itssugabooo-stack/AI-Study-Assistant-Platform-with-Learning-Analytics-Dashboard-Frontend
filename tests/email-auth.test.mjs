import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { readEmailLink } from '../src/security/emailLink.js'
import { readRoute } from '../src/routes.js'

test('email actions are public and never accept tokens from search parameters', () => {
  const secret = 'A'.repeat(43)
  const link = new URL(`https://study.test/verify-email#token=${secret}`)
  assert.equal(readRoute(link).page, 'email-verify')
  assert.equal(readEmailLink(link.hash), secret)
  assert.equal(readEmailLink(''), null)
  assert.equal(readEmailLink('#token=invalid'), null)
  assert.equal(readEmailLink(`#token=${secret}&token=${secret}`), null)
  assert.equal(readRoute(new URL('https://study.test/reset-password')).page, 'password-reset')
  assert.equal(readRoute(new URL('https://study.test/forgot-password')).page, 'password-forgot')
})

test('the email link check sends the token only in an unauthenticated POST body', async (t) => {
  const server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false },
  })
  t.after(() => server.close())
  const { checkEmailLink } = await server.ssrLoadModule('/src/api/auth.js')
  const { signal } = new AbortController()
  const token = 'B'.repeat(43)
  const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
    const address = new URL(url)
    assert.equal(address.pathname, '/auth/email-link/check')
    assert.equal(address.search, '')
    assert.equal(address.hash, '')
    assert.equal(options.method, 'POST')
    assert.equal(options.signal, signal)
    assert.equal(options.headers.Authorization, undefined)
    assert.deepEqual(JSON.parse(options.body), { token, purpose: 'reset' })
    return new Response(null, { status: 204 })
  })
  assert.equal(await checkEmailLink(token, 'reset', { signal }), null)
  assert.equal(request.mock.callCount(), 1)
})
