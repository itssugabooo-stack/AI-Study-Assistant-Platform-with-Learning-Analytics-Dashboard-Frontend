import assert from 'node:assert/strict'
import { test } from 'node:test'
import { documentPath, practicePath, readRoute, readReturnPath } from '../src/routes.js'

const url = (path) => new URL(path, 'https://study.test')

test('plain document opening changes default only when guided study is enabled', () => {
  assert.equal(documentPath(7), '/library/7')
  assert.equal(readRoute(url(documentPath(7)), true).tool, 'study')
  assert.equal(readRoute(url(documentPath(7)), false).tool, 'summary')
  assert.equal(documentPath(7, 'summary', true), '/library/7?tool=summary')
  assert.equal(documentPath(7, 'summary', false), '/library/7')
})

test('legacy document deep links stay on the requested tool in both modes', () => {
  for (const enabled of [true, false]) {
    for (const tool of ['summary', 'flashcards', 'quiz', 'roadmap']) {
      assert.equal(readRoute(url('/library/7?tool=' + tool), enabled).tool, tool)
    }
    assert.equal(readRoute(url('/library/7?tool=text'), enabled).tool, 'summary')
    assert.equal(readRoute(url('/library/7/text?tool=study'), enabled).tool, 'summary')
    assert.equal(readRoute(url('/library/7?tool=unknown'), enabled).tool, 'summary')
  }
})

test('workspace links prefer a public UUID and preserve legacy IDs and the sign-in destination', async () => {
  const { publicDocumentId, studyPath } = await import('../src/routes.js')
  const publicId = 'f2303b34-44e7-4311-8269-c984951746c4'
  assert.equal(publicDocumentId({ id: 7, public_id: publicId }), publicId)
  assert.equal(publicDocumentId({ id: 7 }), 7)
  const path = studyPath(publicId, 3, 29)
  assert.deepEqual(readRoute(url(path), true), {
    page: 'document-workspace', workspace: true, documentId: publicId, tool: 'study', sectionId: '3', partId: '29',
  })
  assert.equal(readRoute(url(`/library/${publicId}/text`), true).tool, 'summary')
  assert.equal(readReturnPath(url('/sign-in?' + new URLSearchParams({ next: path }))), path)
  assert.equal(readRoute(url('/library/7'), true).documentId, '7')
  assert.equal(readRoute(url('/library/not-a-uuid'), true).page, 'not-found')
})

test('study targets round-trip, ignoring invalid or orphaned part identifiers', async () => {
  const { studyPath } = await import('../src/routes.js')
  const path = studyPath(7, 3, 29)
  assert.equal(path, '/library/7?tool=study&section=3&part=29')
  assert.deepEqual(readRoute(url(path), true), {
    page: 'document-workspace', workspace: true, documentId: '7', tool: 'study', sectionId: '3', partId: '29',
  })
  assert.equal(readRoute(url(path), false).tool, 'summary')
  assert.equal(readRoute(url('/library/7?tool=study&part=29'), true).partId, null)
  assert.equal(readRoute(url('/library/7?tool=study&section=3&part=-1'), true).partId, null)
  assert.equal(readReturnPath(url('/sign-in?' + new URLSearchParams({ next: path }))), path)
})

test('guided flag is explicitly enabled in production and defaults on in development', async () => {
  const { isGuidedStudyEnabled } = await import('../src/guidedStudyFlag.js')
  assert.equal(isGuidedStudyEnabled({}), false)
  assert.equal(isGuidedStudyEnabled({ DEV: false, VITE_GUIDED_STUDY_ENABLED: 'true' }), true)
  assert.equal(isGuidedStudyEnabled({ DEV: true }), true)
  assert.equal(isGuidedStudyEnabled({ DEV: true, VITE_GUIDED_STUDY_ENABLED: 'false' }), false)
})

test('practice links preserve the PDF and attempt kind, with a separate document quiz view', () => {
  const path = practicePath({ documentId: 7, kind: 'retry' })
  assert.equal(path, '/practice?document=7&kind=retry')
  assert.deepEqual(readRoute(url(path), true), {
    page: 'practice', workspace: true, practiceView: 'guided', practiceDocumentId: '7', practiceKind: 'retry',
  })
  assert.equal(readRoute(url(practicePath({ view: 'document-quizzes' })), true).practiceView, 'document-quizzes')
  assert.equal(readRoute(url('/practice?document=-1&kind=other'), true).practiceDocumentId, null)
  assert.equal(readRoute(url('/practice?document=-1&kind=other'), true).practiceKind, null)
  assert.equal(readRoute(url(path), false).practiceView, 'document-quizzes')
})
