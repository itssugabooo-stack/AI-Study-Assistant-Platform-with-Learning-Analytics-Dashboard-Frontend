import assert from 'node:assert/strict'
import { test } from 'node:test'

test('overview shows three PDFs, with review and active work first, without hiding a selected PDF', async () => {
  const { overviewDocuments } = await import('../src/studyCharts.js')
  const documents = [
    { id: 4, not_started: 1 }, { id: 3, practiced: 1 },
    { id: 2, in_progress: 1 }, { id: 1, needs_review: 1 },
  ]
  assert.deepEqual(overviewDocuments(documents).map(({ id }) => id), [1, 2, 4])
  assert.deepEqual(overviewDocuments(documents, '3').map(({ id }) => id), [3])
  assert.deepEqual(documents.map(({ id }) => id), [4, 3, 2, 1])
})

test('PDF options preserve full titles and disambiguate identical names', async () => {
  const { documentOptions } = await import('../src/studyCharts.js')
  const options = documentOptions([
    { id: 1, title: 'Lecture.pdf', created_at: '2026-12-01T12:00:00Z' },
    { id: 2, title: 'Lecture.pdf', created_at: '2026-12-01T12:00:00Z' },
    { id: 3, original_filename: 'Workshop Notes.pdf', created_at: '2026-12-01T12:00:00Z' },
  ])
  assert.deepEqual(options.map(({ value, label }) => [value, label]), [
    ['1', 'Lecture.pdf'], ['2', 'Lecture.pdf'], ['3', 'Workshop Notes.pdf'],
  ])
  assert.match(options[0].detail, /Uploaded .* #1/)
  assert.match(options[1].detail, /Uploaded .* #2/)
  assert.equal(options[2].detail, undefined)
})

test('review chart shows the share of missed concepts recovered', async () => {
  const { reviewProgressChart } = await import('../src/studyCharts.js')
  assert.deepEqual(reviewProgressChart({ resolved: 3, needs_review: 2 }), {
    resolved: 3, needsReview: 2, total: 5, recoveredPercentage: 60,
  })
  assert.equal(reviewProgressChart({ resolved: 0, needs_review: 2 }).recoveredPercentage, 0)
  assert.equal(reviewProgressChart({ resolved: 3, needs_review: 0 }).recoveredPercentage, 100)
})

test('review chart distinguishes no missed concepts from missing analytics', async () => {
  const { reviewProgressChart } = await import('../src/studyCharts.js')
  assert.deepEqual(reviewProgressChart({ resolved: 0, needs_review: 0 }), {
    resolved: 0, needsReview: 0, total: 0, recoveredPercentage: 0,
  })
  assert.equal(reviewProgressChart(undefined), null)
})

test('section segments retain actual counts and filter only the selected document', async () => {
  const { sectionProgress } = await import('../src/studyCharts.js')
  const rows = sectionProgress([
    { id: 1, not_started: 2, in_progress: 1, needs_review: 1, practiced: 4 },
    { id: 2, not_started: 0, in_progress: 0, needs_review: 0, practiced: 0 },
  ], '1')
  assert.equal(rows.length, 1)
  assert.equal(rows[0].total, 8)
  assert.deepEqual(rows[0].segments.map(({ state, count, percentage }) => [state, count, percentage]), [
    ['practiced', 4, 50], ['needs_review', 1, 12.5], ['in_progress', 1, 12.5], ['not_started', 2, 25],
  ])
  assert.ok(sectionProgress([{ id: 2 }])[0].segments.every(({ percentage }) => percentage === 0))
})

test('daily attempts fill calendar gaps across months in the requested timezone', async () => {
  const { sevenDays } = await import('../src/studyCharts.js')
  const rows = sevenDays([
    { date: '2026-10-28', initial: 2, retry: 1 },
    { date: '2026-11-02', initial: 1, retry: 0 },
    { date: '2026-10-26', initial: 10, retry: 0 },
  ], 'Asia/Bangkok', new Date('2026-11-01T19:00:00Z'))
  assert.equal(rows.length, 7)
  assert.deepEqual(rows[0], { date: '2026-10-27', initial: 0, retry: 0 })
  assert.deepEqual(rows[1], { date: '2026-10-28', initial: 2, retry: 1 })
  assert.deepEqual(rows[6], { date: '2026-11-02', initial: 1, retry: 0 })
})
