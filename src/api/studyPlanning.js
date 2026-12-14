import { apiGet } from './client'

export function getStudyPlan({ documentId, signal } = {}) {
  const query = new URLSearchParams()
  if (documentId) query.set('document_id', documentId)
  return apiGet(query.size ? `/study/plan?${query}` : '/study/plan', { signal })
}
