import { useId, useState } from 'react'
import { createReport, getMyReports } from '../api/admin'
import { buildReportRequest, reportCategories, reportEvidence, reportStatuses } from '../reportIssue'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'
import ReleaseDialog from './ReleaseDialog'
import ResourceState from './ResourceState'
import '../release4.css'

function RecentReports() {
  const resource = useResource(getMyReports)
  return (
    <>
      <ResourceState resource={resource} loading="Loading reports..." failure="Could not load recent reports." />
      {resource.data?.length === 0 && <p className="sp-muted">No reports submitted yet.</p>}
      {resource.data?.length > 0 && (
        <ul className="sp-report-history">
          {resource.data.map((report) => (
            <li key={report.id}>
              <span>#{report.id} · {reportCategories[report.category]}</span>
              <span className="sp-release-state" data-state={report.status}>{reportStatuses[report.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function reportError(error) {
  if (error.status === 404) return 'This document or tutor turn is no longer available.'
  if (error.status === 422) return 'Check your category, note, and evidence selection.'
  if (error.name === 'TimeoutError') return 'Submission could not be confirmed. Check recent reports before retrying.'
  return error.message || 'The report could not be submitted.'
}

function ReportDialog({ documentId, tutorTurn, onClose }) {
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [evidenceChoice, setEvidenceChoice] = useState('none')
  const [evidenceIndex, setEvidenceIndex] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [submitted, setSubmitted] = useState(null)
  const fieldName = useId()
  const mutation = useStudyMutation()

  const hasAnswer = Boolean(reportEvidence(tutorTurn, 'answer'))
  const sources = Array.isArray(tutorTurn?.sources)
    ? tutorTurn.sources.flatMap((_, index) => {
      const evidence = reportEvidence(tutorTurn, 'source', index)
      return evidence ? [{ index, page: evidence.page }] : []
    })
    : []
  const index = evidenceIndex === '' ? undefined : Number(evidenceIndex)
  const preview = reportEvidence(tutorTurn, evidenceChoice, index)
  const complete = category && note.trim() && (evidenceChoice === 'none' || preview)

  async function submit(event) {
    event.preventDefault()
    if (!complete || mutation.pending) return
    const report = await mutation.run(({ signal }) => createReport(
      buildReportRequest({ documentId, tutorTurn, category, note, evidenceChoice, evidenceIndex: index }),
      { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) },
    ))
    if (report) setSubmitted(report)
  }

  return (
    <ReleaseDialog title="Report an issue" pending={mutation.pending} onClose={onClose}>
      {submitted ? (
        <div className="sp-release-form">
          <p role="status">Report #{submitted.id} submitted. Status: {reportStatuses[submitted.status]}.</p>
          <div className="sp-release-actions">
            <button className="sp-button sp-primary" type="button" onClick={onClose}>Done</button>
          </div>
        </div>
      ) : (
        <form className="sp-release-form" onSubmit={submit}>
          <label className="sp-field">
            Category
            <select required value={category} onChange={(event) => setCategory(event.target.value)} disabled={mutation.pending}>
              <option value="">Choose a category</option>
              {Object.entries(reportCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="sp-field">
            Note
            <textarea required rows={3} maxLength={2000} value={note}
              onChange={(event) => setNote(event.target.value)} disabled={mutation.pending} />
          </label>
          {(hasAnswer || sources.length > 0) && (
            <fieldset className="sp-report-evidence" disabled={mutation.pending}>
              <legend>Share evidence (optional)</legend>
              {[
                ['none', 'No evidence'],
                ...(hasAnswer ? [['answer', 'Tutor answer']] : []),
                ...(sources.length ? [['source', 'One source quote']] : []),
              ].map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name={fieldName} value={value} checked={evidenceChoice === value}
                    onChange={() => setEvidenceChoice(value)} />
                  {label}
                </label>
              ))}
              {evidenceChoice === 'source' && (
                <label className="sp-field">
                  Source
                  <select value={evidenceIndex} required onChange={(event) => setEvidenceIndex(event.target.value)}>
                    <option value="">Choose a quote</option>
                    {sources.map(({ index: sourceIndex, page }) => (
                      <option key={sourceIndex} value={sourceIndex}>Source {sourceIndex + 1} · Page {page}</option>
                    ))}
                  </select>
                </label>
              )}
              {preview && <blockquote className="sp-release-quote" tabIndex={0} aria-label="Evidence preview">{preview.text}</blockquote>}
            </fieldset>
          )}
          <p className="sp-muted">Your note and any selected evidence are shared with administrators. Your PDF and other chat content are not attached.</p>
          {mutation.error && <p className="sp-error" role="alert">{reportError(mutation.error)}</p>}
          <div className="sp-release-actions">
            <button className="sp-button sp-secondary" type="button" disabled={mutation.pending} onClick={onClose}>Cancel</button>
            <button className="sp-button sp-primary" type="submit" disabled={!complete || mutation.pending}>
              {mutation.pending ? 'Submitting...' : 'Submit report'}
            </button>
          </div>
        </form>
      )}
      <details className="sp-report-recent" onToggle={(event) => setShowHistory(event.currentTarget.open)}>
        <summary>Recent reports</summary>
        {showHistory && <RecentReports key={submitted?.id ?? 'history'} />}
      </details>
    </ReleaseDialog>
  )
}

function ReportTrigger({ documentId, tutorTurn }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="sp-text-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>Report issue</button>
      {open && <ReportDialog documentId={documentId} tutorTurn={tutorTurn} onClose={() => setOpen(false)} />}
    </>
  )
}

export default function ReportIssue({ documentId, tutorTurn }) {
  if (!documentId) return null
  return <ReportTrigger key={`${documentId}:${tutorTurn?.id ?? 'document'}`} documentId={documentId} tutorTurn={tutorTurn} />
}
