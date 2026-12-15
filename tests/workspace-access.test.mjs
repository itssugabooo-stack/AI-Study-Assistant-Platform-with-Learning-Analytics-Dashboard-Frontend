import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as routes from '../src/routes.js'

const origin = 'http://localhost:5173'
const route = path => routes.readRoute(new URL(path, origin))

test('all admin views are directly addressable and role restricted', () => {
  for (const section of ['dashboard', 'students', 'analytics', 'ai', 'health', 'activity']) {
    const path = section === 'dashboard' ? '/admin' : '/admin/' + section
    const target = route(path)
    assert.equal(target.adminView, section)
    assert.equal(target.workspace, true)
    assert.equal(routes.workspaceRedirect('student', target), '/dashboard')
    assert.equal(routes.workspaceRedirect('admin', target), null)
  }
  assert.equal(route('/admin/bogus').page, 'not-found')
})

test('login and restoration restrict deep links and support shared account settings', () => {
  assert.equal(routes.roleHome('student'), '/dashboard')
  assert.equal(routes.roleHome('admin'), '/admin')
  for (const path of ['/library/7?tool=study', '/library', '/dashboard', '/study-plan', '/practice']) {
    assert.equal(routes.workspaceRedirect('admin', route(path)), '/admin')
    assert.equal(routes.workspaceRedirect('student', route(path)), null)
  }
  for (const role of ['admin', 'student']) {
    assert.equal(routes.workspaceRedirect(role, route('/account')), null)
  }
  assert.equal(routes.roleHome('other'), null)
  assert.equal(routes.readReturnPath(new URL('/sign-in?next=//example.org', origin)), null)
})
