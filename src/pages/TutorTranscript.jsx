import { useEffect, useRef, useSyncExternalStore } from 'react'
import ReportIssue from '../components/ReportIssue.jsx'
import { StudySource } from '../components/StudyPdfLinks'

const wideQuery = '(min-width: 1100px)'
const isWide = () => window.matchMedia(wideQuery).matches
const serverWidth = () => false
function watchWidth(onChange) {
  const query = window.matchMedia(wideQuery)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export default function TutorTranscript({ documentId, turns, pending = false }) {
  const scroller = useRef(null)
  const wide = useSyncExternalStore(watchWidth, isWide, serverWidth)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [turns, pending])

  return (
    <div className="sp-tutor-log" ref={scroller} role="log" aria-label="Conversation transcript"
      tabIndex={turns.length ? 0 : undefined}>
      {turns.length === 0 && !pending && <p className="sp-muted sp-tutor-empty">No questions yet.</p>}
      {turns.map((turn) => (
        <article className="sp-tutor-turn" key={turn.id}>
          <div className="sp-tutor-question">
            <h3>You</h3>
            <p>{turn.question}</p>
          </div>
          <div className="sp-tutor-answer">
            <header className="sp-tutor-turn-heading">
              <h3>AI Tutor</h3>
              <ReportIssue documentId={documentId} tutorTurn={turn} />
            </header>
            {turn.status === 'insufficient_evidence' && <strong className="sp-tutor-insufficient">Insufficient evidence</strong>}
            <p>{turn.answer}</p>
          </div>
          {turn.sources.length > 0 && (
            <details className="sp-tutor-sources" open={wide}>
              <summary>PDF sources ({turn.sources.length})</summary>
              {turn.sources.map((source) => (
                <StudySource key={`${source.page}:${source.quote}`} source={source} documentId={documentId} />
              ))}
            </details>
          )}
        </article>
      ))}
      {pending && <p className="sp-tutor-waiting sp-muted" role="status">Finding evidence in this PDF...</p>}
    </div>
  )
}
