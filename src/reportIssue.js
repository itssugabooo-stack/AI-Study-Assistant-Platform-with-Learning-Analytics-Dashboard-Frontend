export const reportCategories = {
  incorrect_answer: 'Incorrect answer',
  incorrect_source: 'Incorrect source',
  inappropriate_content: 'Inappropriate content',
  document_issue: 'Document issue',
  other: 'Other',
}

export const reportStatuses = {
  pending: 'Pending',
  reviewed: 'Reviewed',
  dismissed: 'Dismissed',
}

function hasId(id) {
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647
}

export function reportEvidence(tutorTurn, choice, index) {
  if (!hasId(tutorTurn?.id)) return null
  if (choice === 'answer' && typeof tutorTurn.answer === 'string' && tutorTurn.answer.trim()) {
    return { text: tutorTurn.answer, page: null }
  }
  if (choice === 'source' && Number.isInteger(index) && index >= 0 && Array.isArray(tutorTurn.sources)) {
    const source = tutorTurn.sources[index]
    if (hasId(source?.page) && typeof source.quote === 'string' && source.quote.trim()) {
      return { text: source.quote, page: source.page }
    }
  }
  return null
}

export function buildReportRequest({
  documentId, tutorTurn, category, note, evidenceChoice = 'none', evidenceIndex,
}) {
  const id = typeof documentId === 'string' && /^\d+$/.test(documentId) ? Number(documentId) : documentId
  if (!hasId(id)) throw new Error('The document is unavailable.')
  if (!Object.hasOwn(reportCategories, category)) throw new Error('Choose a category.')
  if (!note.trim() || note.trim().length > 2000) throw new Error('Enter a note of 1 to 2,000 characters.')

  const body = { document_id: id, category, note: note.trim() }
  if (hasId(tutorTurn?.id)) body.tutor_turn_id = tutorTurn.id
  if (evidenceChoice !== 'none') {
    if (!reportEvidence(tutorTurn, evidenceChoice, evidenceIndex)) {
      throw new Error('The selected evidence is unavailable.')
    }
    body.evidence_choice = evidenceChoice
    if (evidenceChoice === 'source') body.evidence_index = evidenceIndex
  }
  return body
}
