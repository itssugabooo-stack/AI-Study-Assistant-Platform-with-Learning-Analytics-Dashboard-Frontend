import { useCallback, useId, useState } from 'react'
import { getDocuments } from '../api/documents'
import { askTutorQuestion, clearTutorHistory, getTutorHistory } from '../api/tutor'
import DeleteDialog from '../components/DeleteDialog'
import ResourceState from '../components/ResourceState'
import StudyPicker from '../components/StudyPicker'
import { navigateTo, tutorPath } from '../routes'
import { documentOptions } from '../studyCharts'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'
import TutorTranscript from './TutorTranscript'
import './AITutorPage.css'

const emptyTurns = []
const MAX_TUTOR_QUESTION_LENGTH = 1000

function askError(error) {
  if (error.name === 'TimeoutError') return 'The answer took too long. Check the conversation before sending again.'
  if (error.status === 429) return 'Question limit reached. Try again later.'
  if (error.status === 404) return 'This PDF is no longer available.'
  return error.message
}

function TutorConversation({ documentId }) {
  const load = useCallback((options) => getTutorHistory(documentId, options), [documentId])
  const resource = useResource(load)
  const questionId = useId()
  const mutation = useStudyMutation()
  const [draft, setDraft] = useState('')
  const [updatedTurns, setUpdatedTurns] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [notice, setNotice] = useState('')
  const ready = resource.status === 'success'
  const turns = updatedTurns ?? resource.data?.turns ?? emptyTurns
  const question = draft.trim()

  async function submit(event) {
    event.preventDefault()
    if (!question || !ready || mutation.pending || confirmClear) return
    setNotice('')
    const turn = await mutation.run(async ({ signal }) => {
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(65_000)])
      try {
        return await askTutorQuestion(documentId, question, { signal: requestSignal })
      } catch (error) {
        if (!signal.aborted && (error.code === 'tutor_history_changed' || error.name === 'TimeoutError')) {
          setUpdatedTurns(null)
          resource.retry()
        }
        throw error
      }
    })
    if (turn) {
      setUpdatedTurns([...turns, turn])
      setDraft('')
    }
  }

  return (
    <section className="sp-tutor-conversation" aria-label="PDF conversation">
      <header className="sp-tutor-bar">
        <h2>Conversation</h2>
        <button className="sp-text-button" type="button" disabled={!ready || !turns.length || mutation.pending}
          onClick={() => setConfirmClear(true)}>Clear conversation</button>
      </header>
      <ResourceState resource={resource} loading="Loading conversation..."
        failure={resource.error?.status === 404 ? 'This PDF is not available to your account.' : 'Could not load this conversation.'} />
      {ready && (
        <TutorTranscript documentId={documentId} turns={turns} pending={mutation.pending} />
      )}
      {notice && <p className="sp-muted" role="status">{notice}</p>}
      {!notice && mutation.error && <p className="sp-error" role="alert">{askError(mutation.error)}</p>}
      {ready && (
        <form className="sp-tutor-composer" onSubmit={submit}>
          <label htmlFor={questionId}>Question</label>
          <textarea id={questionId} rows={3} value={draft} placeholder="Ask about this PDF"
            maxLength={MAX_TUTOR_QUESTION_LENGTH} readOnly={mutation.pending} required
            onChange={(event) => setDraft(event.target.value)} />
          <div className="sp-tutor-composer-actions">
            <span className="sp-muted">{draft.length}/{MAX_TUTOR_QUESTION_LENGTH}</span>
            <button className="sp-button sp-primary" type="submit" disabled={mutation.pending || !question}>
              {mutation.pending ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      )}
      {confirmClear && (
        <DeleteDialog title="Clear this conversation?"
          description="This removes the questions and answers for this PDF. The PDF and other study materials are kept."
          confirmText="Clear conversation" pendingText="Clearing..."
          onDelete={(options) => clearTutorHistory(documentId, options)}
          onCancel={() => setConfirmClear(false)}
          onDeleted={() => {
            setUpdatedTurns(emptyTurns)
            setConfirmClear(false)
            setNotice('Conversation cleared.')
          }} />
      )}
    </section>
  )
}

export default function AITutorPage({ documentId, onNavigate, onOpenDocument }) {
  const documents = useResource(getDocuments)
  const materials = Array.isArray(documents.data) ? documents.data : documents.data?.documents ?? []
  const options = documentOptions(materials)
  const selected = documentId == null ? '' : String(documentId)
  const selectedPDF = options.find(({ value }) => value === selected)

  return (
    <div className="sp-page sp-tutor">
      <header className="sp-page-heading">
        <h1>AI Tutor</h1>
      </header>
      <div className="sp-tutor-selector">
        <StudyPicker label="Study PDF" value={selected} options={options}
          placeholder={selected ? `PDF #${selected}` : 'Choose a PDF'}
          onChange={(value) => navigateTo(tutorPath(value))} />
        {selectedPDF && (
          <button className="sp-button sp-secondary" type="button" onClick={() => onOpenDocument(selected)}>
            Open document
          </button>
        )}
      </div>
      <ResourceState resource={documents} loading="Loading PDFs..." failure="Could not load your PDFs." />
      {selected ? <TutorConversation key={selected} documentId={selected} /> : (
        documents.status === 'success' && options.length === 0 && (
          <div className="sp-tutor-empty">
            <h2>No PDFs yet</h2>
            <button className="sp-button sp-secondary" type="button" onClick={() => onNavigate('library')}>
              Open library
            </button>
          </div>
        )
      )}
    </div>
  )
}
