import { useState } from 'react'
import RouteLink from './RouteLink'
import { publicDocumentId, studyPath } from '../routes'
import { documentOptions, overviewDocuments, reviewProgressChart, sectionProgress, sevenDays } from '../studyCharts'

const dayDate = (value) => new Date(`${value}T00:00:00Z`)
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' })

function useChartDetail() {
  const [hovered, setHovered] = useState(null)
  const [focused, setFocused] = useState(null)
  const [pinned, setPinned] = useState(null)
  const hover = (key) => ({
    onPointerEnter: (event) => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') setHovered(key) },
    onPointerLeave: () => setHovered((current) => current === key ? null : current),
  })
  const toggle = (key) => setPinned((current) => current === key ? null : key)
  const control = (key) => ({
    ...hover(key),
    onFocus: (event) => { if (event.currentTarget.matches(':focus-visible')) setFocused(key) },
    onBlur: () => setFocused(null),
    onClick: () => toggle(key),
    onKeyDown: (event) => {
      if (event.key !== 'Escape') return
      setHovered(null)
      setFocused(null)
      setPinned(null)
    },
    'aria-pressed': pinned === key,
  })
  return { active: hovered ?? focused ?? pinned, hover, toggle, control }
}

function ChartTooltip({ label, children, state }) {
  return (
    <div className="sp-study-chart-tooltip" data-state={state} aria-hidden="true">
      <strong>{label}</strong>
      <span>{children}</span>
    </div>
  )
}

function chartShare(count, total, noun) {
  const percentage = total ? Math.round(count * 100 / total) : 0
  return `${count} of ${total} ${noun}${total === 1 ? '' : 's'} (${percentage}%)`
}

function ChartLegend({ className, segments, detail, describe }) {
  return (
    <ul className={className}>
      {segments.map(({ state, label, count }) => (
        <li key={state} data-state={state}>
          <button className="sp-study-legend-button" type="button" data-active={detail.active === state}
            aria-label={`${label}: ${describe(count)}`} {...detail.control(state)}>
            <span><i aria-hidden="true" />{label}</span><strong>{count}</strong>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function StudyReviewProgress({ review }) {
  const progress = reviewProgressChart(review)
  const detail = useChartDetail()
  const segments = progress ? [
    { state: 'practiced', label: 'Recovered', count: progress.resolved },
    { state: 'needs_review', label: 'Needs review', count: progress.needsReview },
  ] : []
  const active = segments.find(({ state }) => state === detail.active)
  const describe = (count) => chartShare(count, progress.total, 'concept')

  return (
    <section className="sp-guided-band sp-study-metric" aria-labelledby="review-progress-title">
      <div className="sp-section-heading">
        <div><h2 id="review-progress-title">Review progress</h2><p>Previously missed concepts</p></div>
      </div>
      {!progress && <p className="sp-muted">Review data is not available yet.</p>}
      {progress?.total === 0 && <p className="sp-muted">No missed concepts to review yet.</p>}
      {progress?.total > 0 && (
        <div className="sp-study-review-chart sp-study-chart-anchor">
          <div className="sp-study-review-ring" aria-hidden="true">
            <svg viewBox="0 0 120 120" fill="none">
              {progress.needsReview > 0 && (
                <circle className="sp-study-review-track" cx="60" cy="60" r="50" pathLength="100" transform="rotate(-90 60 60)"
                  strokeDasharray={`${100 - progress.recoveredPercentage} ${progress.recoveredPercentage}`}
                  strokeDashoffset={-progress.recoveredPercentage}
                  data-active={detail.active === 'needs_review'} {...detail.hover('needs_review')} onClick={() => detail.toggle('needs_review')} />
              )}
              {progress.resolved > 0 && (
                <circle className="sp-study-review-recovered" cx="60" cy="60" r="50" pathLength="100" transform="rotate(-90 60 60)"
                  strokeDasharray={`${progress.recoveredPercentage} ${100 - progress.recoveredPercentage}`}
                  data-active={detail.active === 'practiced'} {...detail.hover('practiced')} onClick={() => detail.toggle('practiced')} />
              )}
            </svg>
            <div><strong>{progress.resolved}</strong><span>of {progress.total}</span></div>
          </div>
          <ChartLegend className="sp-study-review-values" segments={segments} detail={detail} describe={describe} />
          {active && <ChartTooltip label={active.label} state={active.state}>{describe(active.count)}</ChartTooltip>}
        </div>
      )}
    </section>
  )
}

export function StudyReviewFocus({ targets, documents }) {
  const max = Math.max(1, ...(targets ?? []).map(({ missed_concepts }) => missed_concepts))
  const labels = new Map(documentOptions(documents).map(({ value, detail }) => [value, detail]))

  return (
    <section className="sp-guided-band sp-study-metric" aria-labelledby="study-focus-title">
      <div className="sp-section-heading">
        <div><h2 id="study-focus-title">Where to focus</h2><p>Concepts still missed by section</p></div>
      </div>
      {!targets ? <p className="sp-muted">Review details are not available yet.</p>
        : !targets.length ? <p className="sp-muted">No concepts need review.</p> : (
          <ol className="sp-study-focus-list">
            {targets.map((target, index) => {
              const count = target.missed_concepts
              const upload = labels.get(String(target.document_id))
              const documentLabel = upload ? `${target.document_title} / ${upload}` : target.document_title
              return (
                <li key={target.section_id}>
                  <RouteLink className="sp-study-focus-link" to={studyPath(target.document_public_id ?? target.document_id, target.section_id, target.part_id)}>
                    <span className="sp-study-focus-rank" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="sp-study-focus-context">
                      <strong title={target.section_title}>{target.section_title}</strong>
                      <small title={documentLabel}>{documentLabel}</small>
                    </span>
                    <span className="sp-study-focus-value">
                      <span><strong>{count}</strong> {count === 1 ? 'concept' : 'concepts'}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </span>
                    <span className="sp-study-focus-track" aria-hidden="true">
                      <span style={{ width: `${100 * count / max}%` }} />
                    </span>
                  </RouteLink>
                </li>
              )
            })}
          </ol>
        )}
    </section>
  )
}

function SectionProgressRow({ documentId, title, detailLabel, total, segments }) {
  const detail = useChartDetail()
  const active = segments.find(({ state }) => state === detail.active)
  const describe = (count) => chartShare(count, total, 'section')

  return (
    <li>
      <div className="sp-study-progress-title">
        <div>
          <RouteLink to={studyPath(documentId)} title={title}>{title}</RouteLink>
          {detailLabel && <small>{detailLabel}</small>}
        </div>
        <span>{total} {total === 1 ? 'section' : 'sections'}</span>
      </div>
      <div className="sp-study-chart-anchor">
        <div className="sp-study-segments" aria-hidden="true">
          {segments.filter(({ count }) => count > 0).map(({ state, percentage }) => (
            <span data-state={state} key={state} style={{ flexBasis: `${percentage}%` }}
              data-active={detail.active === state} {...detail.hover(state)} onClick={() => detail.toggle(state)} />
          ))}
        </div>
        {active && <ChartTooltip label={active.label} state={active.state}>{describe(active.count)}</ChartTooltip>}
      </div>
      <ChartLegend className="sp-study-progress-values" segments={segments} detail={detail} describe={describe} />
    </li>
  )
}

export function StudySectionProgress({ documents, documentId }) {
  const rows = sectionProgress(overviewDocuments(documents, documentId), documentId)
  const labels = new Map(documentOptions(documents).map(({ value, detail }) => [value, detail]))
  const documentIds = new Map(documents.map((doc) => [doc.id, publicDocumentId(doc)]))
  return (
    <section className="sp-guided-band sp-study-metric" aria-labelledby="section-progress-title">
      <div className="sp-section-heading"><div><h2 id="section-progress-title">Section progress</h2></div></div>
      {rows.length === 0 ? <p className="sp-muted">No prepared outlines yet.</p> : (
        <ul className="sp-study-progress-list">
          {rows.map((row) => (
            <SectionProgressRow key={row.id} {...row} documentId={documentIds.get(row.id)} detailLabel={labels.get(String(row.id))} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function StudyDailyAttempts({ attempts, timeZone }) {
  const days = sevenDays(attempts, timeZone)
  const detail = useChartDetail()
  const active = days.find(({ date }) => date === detail.active)
  const totals = days.map(({ initial, retry }) => initial + retry)
  const total = totals.reduce((sum, count) => sum + count, 0)
  const step = Math.max(1, Math.ceil(Math.max(...totals) / 4))
  const selected = active ?? days.findLast(({ initial, retry }) => initial + retry > 0) ?? days.at(-1)
  const fullDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })
  const formatDate = (date) => fullDate.format(dayDate(date))
  const firstAttempts = (count) => `${count} first ${count === 1 ? 'attempt' : 'attempts'}`
  const retries = (count) => `${count} ${count === 1 ? 'retry' : 'retries'}`
  return (
    <section className="sp-guided-band sp-study-metric" aria-labelledby="daily-attempts-title">
      <div className="sp-section-heading">
        <div><h2 id="daily-attempts-title">Daily attempts</h2><p>Last 7 days</p></div>
        <div className="sp-study-daily-total"><strong>{total}</strong><span>Total attempts</span></div>
      </div>
      <figure className="sp-study-daily">
        <div className="sp-study-chart-anchor sp-study-day-plot">
          <div className="sp-study-day-axis" aria-hidden="true">
            {[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{tick * step}</span>)}
          </div>
          <div className="sp-study-days" role="group" aria-label="Attempts by day">
            <div className="sp-study-day-grid" aria-hidden="true"><i /><i /><i /><i /><i /></div>
            {days.map(({ date, initial, retry }) => (
              <button key={date} type="button" data-active={selected.date === date}
                aria-label={`${formatDate(date)}: ${firstAttempts(initial)}, ${retries(retry)}`} {...detail.control(date)}>
                <span className="sp-study-day-track" aria-hidden="true">
                  <span className="sp-study-day-stack" style={{ height: `${100 * (initial + retry) / (4 * step)}%` }}>
                    <span className="sp-study-initial" style={{ flexGrow: initial }} />
                    <span className="sp-study-retry" style={{ flexGrow: retry }} />
                  </span>
                </span>
                <span aria-hidden="true">{weekday.format(dayDate(date)).slice(0, 2)}</span>
              </button>
            ))}
          </div>
          {active && <ChartTooltip label={formatDate(active.date)}>{firstAttempts(active.initial)} / {retries(active.retry)}</ChartTooltip>}
        </div>
        <figcaption className="sp-study-chart-readout">
          <strong>{formatDate(selected.date)}</strong>
          <div className="sp-study-daily-key">
            <span><i className="sp-study-initial" aria-hidden="true" />{firstAttempts(selected.initial)}</span>
            <span><i className="sp-study-retry" aria-hidden="true" />{retries(selected.retry)}</span>
          </div>
        </figcaption>
      </figure>
    </section>
  )
}
