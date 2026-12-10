import RouteLink from './RouteLink'
import { studyPath } from '../routes'

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

export default function StudyAttemptList({ attempts }) {
  return (
    <ul className="sp-study-recent">
      {attempts.map((attempt) => (
        <li key={attempt.id}>
          <div>
            <h3>
              {attempt.section_id && attempt.part_id
                ? <RouteLink to={studyPath(attempt.document_public_id ?? attempt.document_id, attempt.section_id, attempt.part_id)}>{attempt.section_title}</RouteLink>
                : attempt.section_title}
            </h3>
            <p>{attempt.document_title} / Part {attempt.part_number}</p>
          </div>
          <div>
            <span>{attempt.kind === 'retry' ? 'Retry' : 'First attempt'}</span>
            <time dateTime={attempt.created_at}>{dateFormat.format(new Date(attempt.created_at))}</time>
          </div>
          <div className="sp-study-recent-score">
            <strong>{numberFormat.format(attempt.score_percentage)}%</strong>
            <span>{attempt.correct_answers}/{attempt.total_questions} correct</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
