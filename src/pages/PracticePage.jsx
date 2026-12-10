import { useCallback, useState } from 'react'
import { getQuizAttempts } from '../api/quizzes'
import { getDocuments } from '../api/documents'
import { getStudyAttempts } from '../api/study'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import StudyAttemptList from '../components/StudyAttemptList'
import StudyPicker from '../components/StudyPicker'
import { guidedStudyEnabled } from '../guidedStudyFlag'
import { navigateTo, practicePath, publicDocumentId, workspacePaths } from '../routes'
import { documentOptions } from '../studyCharts'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'

const filters = [['all', 'All attempts'], ['review', 'Needs review'], ['strong', 'Strong scores']]
const scoreFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const reviewThreshold = 80

function GuidedAttemptResults({ documentId, kind }) {
  const load = useCallback((options) => getStudyAttempts({ ...options, documentId, kind }), [documentId, kind])
  const resource = useResource(load)
  const more = useStudyMutation()
  const [previousPages, setPreviousPages] = useState(null)
  const cursor = previousPages ? previousPages.next_cursor : resource.data?.next_cursor
  const attempts = [...(resource.data?.items ?? []), ...(previousPages?.items ?? [])]

  async function loadMore() {
    if (!cursor) return
    const result = await more.run((options) => getStudyAttempts({ ...options, documentId, kind, cursor }))
    if (result) setPreviousPages((previous) => ({
      next_cursor: result.next_cursor,
      items: [...(previous?.items ?? []), ...result.items],
    }))
  }

  return (
    <>
      <ResourceState resource={resource} loading="Loading guided attempts..." failure="Could not load your guided attempts." />
      {resource.status === 'success' && (
        <>
          {attempts.length ? <StudyAttemptList attempts={attempts} /> : (
            <div className="sp-empty">
              <h3>{documentId || kind ? 'No attempts match these filters' : 'No guided attempts yet'}</h3>
              <p>{documentId || kind ? 'Choose another PDF or attempt type.' : 'Finish a practice quiz in Guided study to see it here.'}</p>
            </div>
          )}
          {cursor && (
            <div className="sp-study-history-more">
              {more.error && <p className="sp-error" role="alert">Could not load more attempts.</p>}
              <button className="sp-button sp-secondary" type="button" onClick={loadMore} disabled={more.pending}>
                {more.pending ? 'Loading...' : more.error ? 'Try again' : 'Load more attempts'}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}

function GuidedHistory({ documents, documentId, kind }) {
  const options = documentOptions(documents)
  if (documentId && !options.some(({ value }) => value === documentId)) {
    options.push({ value: documentId, label: `Document #${documentId}` })
  }
  return (
    <section className="sp-guided-band" aria-labelledby="guided-attempts">
      <div className="sp-section-heading"><h2 id="guided-attempts">Guided attempts</h2></div>
      <div className="sp-study-history-filters">
        <StudyPicker label="Document" value={documentId ?? ''}
          options={[{ value: '', label: 'All documents' }, ...options]}
          onChange={(value) => navigateTo(practicePath({ documentId: value, kind }))} />
        <StudyPicker label="Attempt type" value={kind ?? ''} options={[
          { value: '', label: 'All attempts' }, { value: 'initial', label: 'First attempts' }, { value: 'retry', label: 'Retries' },
        ]} onChange={(value) => navigateTo(practicePath({ documentId, kind: value }))} />
      </div>
      <GuidedAttemptResults key={`${documentId ?? 'all'}:${kind ?? 'all'}`} documentId={documentId} kind={kind} />
    </section>
  )
}

function DocumentQuizHistory({ materials, loadingDocuments, onOpenDocument }) {
  const resource = useResource(getQuizAttempts)
  const [filter, setFilter] = useState('all')
  const entries = Array.isArray(resource.data) ? resource.data : resource.data?.attempts ?? []
  const files = new Map(materials.map((doc) => [String(doc.id), doc]))
  const attempts = [...entries].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  const visible = attempts.filter((item) => filter === 'all' || (Number(item.score_percentage) < reviewThreshold) === (filter === 'review'))

  return (
      <section className="sp-section" aria-labelledby="practice-attempts">
        <div className="sp-section-heading">
          <div><h2 id="practice-attempts">Quiz attempts</h2>{resource.status === 'success' && <p>{attempts.length} {attempts.length === 1 ? 'recorded attempt' : 'recorded attempts'}</p>}</div>
          {attempts.length > 0 && (
            <StudyPicker label="Result" value={filter} onChange={setFilter}
              options={filters.map(([value, label]) => ({ value, label }))} />
          )}
        </div>
        <ResourceState resource={resource} loading="Loading practice history…" failure="We couldn’t load your quiz attempts." />
        {resource.status === 'success' && visible.length === 0 && (
          <div className="sp-empty">
            <h3>{attempts.length ? 'No attempts match this filter' : 'No quiz attempts yet'}</h3>
            <p>{attempts.length ? 'Select another filter to see more attempts.' : 'Take a quiz from a PDF workspace to see your score here.'}</p>
          </div>
        )}
        <ul className="sp-attempt-list">
          {visible.map((attempt) => (
            <li key={attempt.id}>
              <div className="sp-document-info">
                <h3>{files.get(String(attempt.document_id))?.original_filename ?? (attempt.document_id == null ? 'Quiz' : `Document #${attempt.document_id}`)}</h3>
                {attempt.created_at && Number.isFinite(Date.parse(attempt.created_at)) && <time dateTime={attempt.created_at}>{dateFormat.format(new Date(attempt.created_at))}</time>}
              </div>
              <div className="sp-attempt-score">
                <strong>{Number.isFinite(Number(attempt.score_percentage)) && attempt.score_percentage != null ? `${scoreFormat.format(attempt.score_percentage)}%` : '—'}</strong>
                <span>{attempt.correct_answers} of {attempt.total_questions} correct</span>
              </div>
              {attempt.document_id != null && <button className="sp-button sp-secondary" type="button"
                disabled={loadingDocuments}
                onClick={() => onOpenDocument(publicDocumentId(files.get(String(attempt.document_id)) ?? { id: attempt.document_id }))}>Review PDF</button>}
            </li>
          ))}
        </ul>
      </section>
  )
}

function PracticePage({ view, documentId, kind, onOpenDocument }) {
  const documents = useResource(getDocuments)
  const materials = Array.isArray(documents.data) ? documents.data : documents.data?.documents ?? []
  return (
    <div className="sp-page sp-study-history">
      <header className="sp-page-heading">
        <div><h1>Practice history</h1><p>Review scores and return to your study material.</p></div>
        <RouteLink className="sp-button sp-secondary" to={workspacePaths.library}>Find a PDF <span aria-hidden="true">&rarr;</span></RouteLink>
      </header>
      {guidedStudyEnabled && (
        <nav className="sp-study-history-tabs" aria-label="Practice history views">
          <RouteLink to={practicePath({ documentId: view === 'guided' ? documentId : undefined, kind: view === 'guided' ? kind : undefined })}
            aria-current={view === 'guided' ? 'page' : undefined}>Guided study</RouteLink>
          <RouteLink to={practicePath({ view: 'document-quizzes' })}
            aria-current={view === 'document-quizzes' ? 'page' : undefined}>Document quizzes</RouteLink>
        </nav>
      )}
      {view === 'guided'
        ? <GuidedHistory documents={materials} documentId={documentId} kind={kind} />
        : <DocumentQuizHistory materials={materials} loadingDocuments={documents.status === 'loading'} onOpenDocument={onOpenDocument} />}
    </div>
  )
}

export default PracticePage
