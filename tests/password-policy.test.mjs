import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

const {
  getPasswordPolicy, loadPasswordBlocklist, passwordRequirements, isCommonPassword,
} = await server.ssrLoadModule('/src/security/passwordPolicy.js')
const { changePassword } = await server.ssrLoadModule('/src/api/auth.js')

const meets = (password, rule) =>
  passwordRequirements(password).find(({ id }) => id === rule).met

test('password length counts Unicode characters and bcrypt bytes separately', () => {
  assert.equal(meets('A1!a😀😀', 'length'), false)
  assert.equal(meets('Ab3!' + 'é'.repeat(34), 'bytes'), true)
  assert.equal(meets('Ab3!' + 'é'.repeat(34) + 'x', 'bytes'), false)
})

test('spaces and non-ASCII letters do not satisfy the ASCII rules', () => {
  assert.equal(meets('Ab3 word', 'symbol'), false)
  assert.equal(meets('Äbcdef3!', 'upper'), false)
  assert.equal(meets('Ab3! test ', 'symbol'), true)
})

test('the shared common password list is case-insensitive and does not trim', async () => {
  const blocklist = await loadPasswordBlocklist()
  assert.equal(isCommonPassword('Password123!', blocklist), true)
  assert.equal(isCommonPassword('Paſsword123!', blocklist), true)
  assert.equal(isCommonPassword('Password123! ', blocklist), false)
  assert.equal(isCommonPassword('OrbitQuiz7!Moon', blocklist), false)
})

test('password feedback gives one actionable hint and switches to success', async () => {
  const blocklist = { status: 'ready', data: await loadPasswordBlocklist() }

  const initial = getPasswordPolicy('', blocklist)
  assert.equal(initial.allowed, false)
  assert.equal(initial.tone, 'neutral')
  assert.match(initial.hint, /at least 8 characters/i)

  const incomplete = getPasswordPolicy('OrbitQuiz', blocklist)
  assert.equal(incomplete.allowed, false)
  assert.equal(incomplete.tone, 'error')
  assert.equal(incomplete.hint, 'Add a number and a symbol.')

  assert.deepEqual(getPasswordPolicy('OrbitQuiz7Moon', blocklist), {
    allowed: false, tone: 'error', hint: 'Add a symbol, such as ! or #.',
  })

  const ready = getPasswordPolicy('OrbitQuiz7!Moon', blocklist)
  assert.deepEqual(ready, {
    allowed: true, tone: 'success', hint: 'Password meets requirements.',
  })
})

test('password feedback explains rejection without exposing internal limits', async () => {
  const blocklist = { status: 'ready', data: await loadPasswordBlocklist() }

  assert.deepEqual(getPasswordPolicy('Ab3!' + 'é'.repeat(35), blocklist), {
    allowed: false, tone: 'error', hint: 'Your password is too long.',
  })
  assert.deepEqual(getPasswordPolicy('Password123!', blocklist), {
    allowed: false, tone: 'error', hint: 'Choose a less common password.',
  })

  const pending = getPasswordPolicy('OrbitQuiz7!Moon', { status: 'loading' })
  assert.equal(pending.allowed, false)
  assert.equal(pending.tone, 'neutral')
  const unavailable = getPasswordPolicy('OrbitQuiz7!Moon', { status: 'unavailable' })
  assert.equal(unavailable.allowed, true)
  assert.equal(unavailable.tone, 'neutral')
})

function useToken(initialToken) {
  let token = initialToken
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => token,
      setItem: (_key, value) => { token = value },
      removeItem: () => { token = null },
    },
  })
  return () => token
}

test('password change submits exact values and replaces the current session token', async (t) => {
  const getToken = useToken('old-token')
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(new URL(url).pathname, '/users/me/password')
    assert.equal(request.method, 'POST')
    assert.equal(request.headers.Authorization, 'Bearer old-token')
    assert.deepEqual(JSON.parse(request.body), {
      current_password: 'old password ',
      new_password: ' OrbitQuiz7!Moon ',
    })
    return Response.json({ access_token: 'new-token' })
  })
  await changePassword('old password ', ' OrbitQuiz7!Moon ')
  assert.equal(getToken(), 'new-token')
})

test('an incorrect current password leaves the session alone', async (t) => {
  const getToken = useToken('old-token')
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ detail: { code: 'incorrect_password', message: 'That password is incorrect.' } }, { status: 403 }))
  await assert.rejects(changePassword('wrong', 'OrbitQuiz7!Moon'), { status: 403 })
  assert.equal(getToken(), 'old-token')
})

test('a late password-change response does not restore a signed-out session', async (t) => {
  const getToken = useToken('old-token')
  t.mock.method(globalThis, 'fetch', async () => {
    localStorage.removeItem('access_token')
    return Response.json({ access_token: 'new-token' })
  })
  await changePassword('old', 'OrbitQuiz7!Moon')
  assert.equal(getToken(), null)
})
