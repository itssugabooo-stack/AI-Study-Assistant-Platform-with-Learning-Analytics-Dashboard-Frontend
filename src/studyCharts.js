import { sectionStates } from './guidedStudyData.js'

const dayMs = 86_400_000
const uploadDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function overviewDocuments(documents, documentId) {
  if (documentId) return documents.filter(({ id }) => String(id) === String(documentId))
  const rank = (doc) => doc.needs_review ? 0 : doc.in_progress ? 1 : 2
  return [...documents].sort((a, b) => rank(a) - rank(b)).slice(0, 3)
}

export function documentOptions(documents) {
  const names = new Map()
  const dates = new Map()
  const options = documents.map(({ id, title, original_filename, created_at }) => {
    const label = title ?? original_filename
    const day = Number.isFinite(Date.parse(created_at)) ? uploadDate.format(new Date(created_at)) : ''
    const key = JSON.stringify([label, day])
    names.set(label, (names.get(label) ?? 0) + 1)
    dates.set(key, (dates.get(key) ?? 0) + 1)
    return { label, value: String(id), day, key }
  })
  return options.map(({ label, value, day, key }) => ({
    value, label,
    detail: names.get(label) < 2 ? undefined
      : (day ? `Uploaded ${day}${dates.get(key) > 1 ? ` · #${value}` : ''}` : `Upload #${value}`),
  }))
}

export function reviewProgressChart(review) {
  if (review == null) return null
  const { resolved, needs_review: needsReview } = review
  const total = resolved + needsReview
  return { resolved, needsReview, total, recoveredPercentage: total ? 100 * resolved / total : 0 }
}

export function sectionProgress(documents, documentId) {
  return documents.filter(({ id }) => !documentId || String(id) === String(documentId)).map((document) => {
    const states = Object.entries(sectionStates)
    const total = states.reduce((sum, [state]) => sum + (document[state] ?? 0), 0)
    return {
      id: document.id,
      title: document.title,
      total,
      segments: states.map(([state, label]) => ({
        state, label, count: document[state] ?? 0,
        percentage: total ? 100 * (document[state] ?? 0) / total : 0,
      })),
    }
  })
}

export function sevenDays(attempts, timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(now)
  const value = (type) => Number(parts.find((part) => part.type === type).value)
  const today = Date.UTC(value('year'), value('month') - 1, value('day'))
  const entries = new Map(attempts.map((attempt) => [attempt.date, attempt]))
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today - (6 - index) * dayMs).toISOString().slice(0, 10)
    return entries.get(date) ?? { date, initial: 0, retry: 0 }
  })
}
