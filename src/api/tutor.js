import { apiDelete, apiGet, apiPost } from './client'

const conversation = (documentId) => `/documents/${encodeURIComponent(documentId)}/tutor`

export function getTutorHistory(documentId, options) {
  return apiGet(conversation(documentId), options)
}

export function askTutorQuestion(documentId, question, options) {
  return apiPost(conversation(documentId), { question }, options)
}

export function clearTutorHistory(documentId, options) {
  return apiDelete(conversation(documentId), options)
}
