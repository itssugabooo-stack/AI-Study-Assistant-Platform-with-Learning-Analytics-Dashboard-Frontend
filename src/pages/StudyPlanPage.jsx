import { useCallback, useState } from 'react'
import { getDocuments } from '../api/documents'
import { getStudyPlan } from '../api/studyPlanning'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import StudyPicker from '../components/StudyPicker'
import { documentPath, studyPath, workspacePaths } from '../routes'
import { documentOptions } from '../studyCharts'
import useResource from '../useResource'
import './studyPlanPage.css'

const labels = {
  resume: ['Unsubmitted quiz', 'Resume quiz'],
  review: ['Needs review', 'Review concepts'],
  start: ['Unfinished', 'Open section'],
}

export function StudyPlanActions({ actions }) {
  return (
    <ol className="sp-adaptive-actions" role="list">
      {actions.map((action, index) => (
        <li key={`${action.section_id}:${action.part_id ?? ''}`} className={index === 0 ? 'sp-adaptive-first' : undefined}>
          <span className="sp-adaptive-rank" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <div className="sp-adaptive-context">
            <div className="sp-adaptive-meta">
              {index === 0 && <span className="sp-adaptive-next">Up next</span>}
              <span className="sp-adaptive-kind" data-kind={action.kind}>{labels[action.kind][0]}</span>
            </div>
            <h3>{action.section_title}</h3>
            <p className="sp-adaptive-document">
              {action.document_title}{action.part_number != null && <> <span className="sp-adaptive-part">
                <span aria-hidden="true">&middot;</span> Part {action.part_number}
              </span></>}
            </p>
            {action.kind !== 'start' && <p className="sp-adaptive-reason">{action.reason}</p>}
            {action.missed_topics.length > 0 && (
              <ul className="sp-adaptive-topics" aria-label="Missed concepts">
                {action.missed_topics.map((topic, topicIndex) => <li key={topicIndex}>{topic}</li>)}
              </ul>
            )}
          </div>
          <RouteLink className={`sp-button sp-adaptive-link ${index === 0 ? 'sp-primary' : 'sp-secondary'}`}
            to={studyPath(action.document_id, action.section_id, action.part_id)}
            aria-label={`${labels[action.kind][1]}: ${action.section_title}${action.part_number != null ? `, part ${action.part_number}` : ''}`}>
            {labels[action.kind][1]} <span aria-hidden="true">&rarr;</span>
          </RouteLink>
        </li>
      ))}
    </ol>
  )
}

export default function StudyPlanPage({ onNavigate, onOpenDocument }) {
  const documentsResource = useResource(getDocuments)
  const documents = Array.isArray(documentsResource.data) ? documentsResource.data : documentsResource.data?.documents ?? []
  const [documentId, setDocumentId] = useState('')
  const load = useCallback(({ signal }) => getStudyPlan({ documentId, signal }), [documentId])
  const plan = useResource(load)
  const actions = plan.data?.actions

  return (
    <div className="sp-page sp-adaptive-plan">
      <header className="sp-page-heading">
        <div><h1>Study plan</h1></div>
        <RouteLink className="sp-button sp-secondary" to={workspacePaths.library} onNavigate={() => onNavigate?.('library')}>
          Browse library <span aria-hidden="true">&rarr;</span>
        </RouteLink>
      </header>
      <div className="sp-adaptive-filter">
        <StudyPicker label="Document" value={documentId} onChange={setDocumentId}
          options={[{ value: '', label: 'All documents' }, ...documentOptions(documents)]}
          disabled={documentsResource.status !== 'success' || documents.length === 0} />
        {documentId && (
          <RouteLink className="sp-button sp-secondary" to={documentPath(documentId, 'roadmap')}
            onNavigate={() => onOpenDocument?.(documentId, 'roadmap')}>
            Open Roadmap <span aria-hidden="true">&rarr;</span>
          </RouteLink>
        )}
      </div>
      <ResourceState resource={documentsResource} loading="Loading documents..." failure="Could not load your documents." />
      <section className="sp-adaptive-band" aria-labelledby="adaptive-plan-title">
        <div className="sp-section-heading"><h2 id="adaptive-plan-title">Next actions</h2></div>
        <ResourceState resource={plan} loading="Loading your study plan..." failure="Could not load your study plan." />
        {actions?.length > 0 && <StudyPlanActions actions={actions} />}
        {actions?.length === 0 && (
          <div className="sp-empty">
            <h3>No study actions queued</h3>
            {documentId ? (
              <RouteLink to={studyPath(documentId)} className="sp-text-button">Open guided study <span aria-hidden="true">&rarr;</span></RouteLink>
            ) : (
              <RouteLink to={workspacePaths.library} className="sp-text-button">Open library <span aria-hidden="true">&rarr;</span></RouteLink>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
