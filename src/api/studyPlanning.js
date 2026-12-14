import { apiGet, apiGetBlob } from './client'

export function getStudyPlan({ documentId, signal } = {}) {
  const query = new URLSearchParams()
  if (documentId) query.set('document_id', documentId)
  return apiGet(query.size ? `/study/plan?${query}` : '/study/plan', { signal })
}

function reportQuery({ days = 30, timezone = 'UTC', documentId } = {}) {
  const query = new URLSearchParams({ days, timezone })
  if (documentId) query.set('document_id', documentId)
  return query
}

export function getStudyReport(options = {}) {
  return apiGet(`/analytics/study/report?${reportQuery(options)}`, { signal: options.signal })
}

export function getStudyAttemptExport(options = {}) {
  return apiGetBlob(`/analytics/study/report/export?${reportQuery(options)}`, { signal: options.signal })
}
