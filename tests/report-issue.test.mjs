import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReportRequest, reportEvidence } from '../src/reportIssue.js'

const tutorTurn = {
  id: 34,
  answer: ' Exact answer\n',
  sources: [
    { page: 2, quote: 'Unshared source' },
    { page: 7, quote: ' Exact quote\n' },
  ],
}
const input = { documentId: '12', tutorTurn, category: 'incorrect_source', note: ' Please check. ' }

test('report evidence is off by default even when the current turn contains private content', () => {
  assert.equal(reportEvidence(tutorTurn, 'none', 0), null)
  assert.deepEqual(buildReportRequest({ ...input, evidenceIndex: 0 }), {
    document_id: 12, tutor_turn_id: 34, category: 'incorrect_source', note: 'Please check.',
  })
  assert.deepEqual(buildReportRequest({ ...input, tutorTurn: undefined }), {
    document_id: 12, category: 'incorrect_source', note: 'Please check.',
  })
})

test('preview shows exactly the selected evidence, but the request sends only the selection', () => {
  assert.deepEqual(reportEvidence(tutorTurn, 'source', 1), { text: ' Exact quote\n', page: 7 })
  assert.deepEqual(reportEvidence(tutorTurn, 'answer'), { text: ' Exact answer\n', page: null })
  const base = buildReportRequest(input)
  assert.deepEqual(buildReportRequest({ ...input, evidenceChoice: 'source', evidenceIndex: 1 }), {
    ...base, evidence_choice: 'source', evidence_index: 1,
  })
  assert.deepEqual(buildReportRequest({ ...input, evidenceChoice: 'answer', evidenceIndex: 1 }), {
    ...base, evidence_choice: 'answer',
  })
})

test('a missing or stale evidence choice cannot silently submit a different snapshot', () => {
  assert.equal(reportEvidence(tutorTurn, 'source', 9), null)
  assert.equal(reportEvidence({ ...tutorTurn, id: null }, 'answer'), null)
  assert.throws(() => buildReportRequest({ ...input, evidenceChoice: 'source', evidenceIndex: 9 }), /evidence/)
  assert.throws(() => buildReportRequest({ ...input, tutorTurn: null, evidenceChoice: 'answer' }), /evidence/)
  assert.throws(() => buildReportRequest({ ...input, note: '   ' }), /note/)
})
