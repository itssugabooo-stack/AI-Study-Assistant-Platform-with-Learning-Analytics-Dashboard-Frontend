import assert from 'node:assert/strict'
import test from 'node:test'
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
