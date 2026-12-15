import { useId, useState } from 'react'
import { sum } from './metrics'

const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })
const count = new Intl.NumberFormat()
const axis = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })

export function AdminMetrics({ values }) {
  return (
    <dl className="sp-admin-metrics">
      {values.map(([label, value, Icon, note]) => (
        <div key={label}>
          <dt>{Icon && <Icon size={16} aria-hidden="true" />}{label}</dt>
          <dd>{typeof value === 'number' ? count.format(value) : value}</dd>
          {note && <dd className="adm-note">{note}</dd>}
        </div>
      ))}
    </dl>
  )
}

function interaction(index, last, select) {
  function locate(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    select(Math.max(0, Math.min(last, Math.floor((event.clientX - left) / width * (last + 1)))))
  }

  return {
    onPointerMove: event => {
      if (event.pointerType === 'mouse' || event.buttons) locate(event)
    },
    onPointerDown: locate,
    onKeyDown: event => {
      const next = { ArrowLeft: index - 1, ArrowRight: index + 1, ArrowDown: index - 1,
        ArrowUp: index + 1, Home: 0, End: last }[event.key]
      if (next == null) return
      event.preventDefault()
      select(Math.max(0, Math.min(next, last)))
    },
  }
}

function Trend({ values, ceiling, index }) {
  const id = useId()
  const points = values.map((value, i) => [
    (i + .5) * 1000 / values.length, 200 - value * 200 / ceiling,
  ])
  const path = 'M' + points.map(point => point.join(',')).join(' L')
  return (
    <svg className="adm-trend" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".24" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
        </linearGradient>
      </defs>
      <path d={path + ' V200 H' + points[0][0] + ' Z'} fill={'url(#' + id + ')'} />
      <path d={path} stroke="currentColor" strokeWidth="2.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" fill="none" />
      <line x1={points[index][0]} x2={points[index][0]} y1="0" y2="200" stroke="currentColor" strokeDasharray="4 4" />
    </svg>
  )
}

export function Timeline({ days, field, label, noun, kind = 'bar', split, format, total, allowZero = false }) {
  const [selected, setSelected] = useState(null)
  const [pointing, setPointing] = useState(false)
  const values = days.map(day => day[field])
  const peak = Math.max(0, ...values)
  if (!days.length || (!peak && !allowZero)) {
    return <p className="sp-admin-empty">No {noun}s in the last {days.length} days.</p>
  }
  const last = days.length - 1
  const index = Math.min(last, selected ?? Math.max(0, values.findLastIndex(v => v > 0)))
  const step = Math.max(1, Math.ceil(peak / 4))
  const ceiling = 4 * step
  const date = fullDate.format(new Date(days[index].date))
  const display = (value) => format ? format(value) : count.format(value) + ' ' + noun + (value === 1 ? '' : 's')
  const readout = display(values[index])
  const amount = total ?? sum(days, field)
  const detail = split?.map(([key, name]) => name + ': ' + count.format(days[index][key])).join(' / ')
  const tickIndices = [...new Set([0, .25, .5, .75, 1].map(x => Math.round(x * last)))]
  return (
    <figure className="sp-admin-plot">
      <figcaption>
        <strong>{format ? format(amount) : <><b>{count.format(amount)}</b> {noun}{amount === 1 ? '' : 's'}</>}</strong>
        <span className="sp-admin-readout">{date}<b>{readout}</b></span>
      </figcaption>
      <div className="sp-admin-graph">
        <div className="sp-admin-scale" aria-hidden="true">
          {[4, 3, 2, 1, 0].map(n => <span key={n}>{format ? format(n * step) : axis.format(n * step)}</span>)}
        </div>
        <div className="sp-admin-columns" role="slider" tabIndex={0} aria-label={'Daily ' + label}
          aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={index + 1}
          aria-valuetext={date + ': ' + readout + (detail ? ', ' + detail : '')}
          onPointerEnter={() => setPointing(true)} onPointerLeave={() => setPointing(false)}
          onPointerCancel={() => setPointing(false)} onFocus={() => setPointing(true)} onBlur={() => setPointing(false)}
          {...interaction(index, last, setSelected)}>
          {kind === 'line' ? <>
            <Trend values={values} ceiling={ceiling} index={index} />
            <i className="adm-point" style={{ left: 'clamp(6px, ' + (index + .5) / days.length * 100 + '%, 100% - 6px)', bottom: values[index] / ceiling * 100 + '%' }} />
          </> : days.map((day, i) => (
            <span key={day.date} aria-hidden="true" data-active={i === index}>
              {(split ?? [[field]]).map(([key]) =>
                <i key={key} style={{ height: day[key] / ceiling * 100 + '%' }} />)}
            </span>
          ))}
          {pointing && <div aria-hidden="true" className="adm-tip"
            style={{ left: 'clamp(86px, ' + (index + .5) / days.length * 100 + '%, 100% - 86px)' }}>
            <b>{date}</b>{detail || readout}
          </div>}
        </div>
        <div className="sp-admin-dates" aria-hidden="true">
          {tickIndices.map(i => <span key={i}>{shortDate.format(new Date(days[i].date))}</span>)}
        </div>
      </div>
      {split && <div className="adm-key">{split.map(([key, name]) =>
        <span key={key}>{name} <b>{count.format(sum(days, key))}</b></span>)}</div>}
    </figure>
  )
}

export function Engagement({ days }) {
  const [selected, setSelected] = useState(null)
  const peak = Math.max(0, ...days.map(day => day.active_learners))
  if (!peak) return <p className="sp-admin-empty">No learning activity in this period.</p>
  const index = Math.min(selected ?? days.length - 1, days.length - 1)
  const day = days[index]
  const first = (new Date(days[0].date).getUTCDay() + 6) % 7
  const label = fullDate.format(new Date(day.date)) + ': ' + day.active_learners + ' active, ' + day.attempts + ' attempts'
  return (
    <div className="adm-engagement">
      <div className="adm-calendar" role="slider" tabIndex={0} aria-label="Learning activity"
        aria-valuemin={1} aria-valuemax={days.length} aria-valuenow={index + 1} aria-valuetext={label}
        onKeyDown={interaction(index, days.length - 1, setSelected).onKeyDown}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, i) => <span key={i} aria-hidden="true">{name}</span>)}
        {days.map((item, i) => (
          <i key={item.date} aria-hidden="true" data-current={i === index}
            style={{ gridColumn: i === 0 ? first + 1 : undefined,
              '--density': Math.ceil(item.active_learners / peak * 4) * 25 + '%' }}
            onPointerEnter={() => setSelected(i)} onPointerDown={() => setSelected(i)}
            title={fullDate.format(new Date(item.date)) + ': ' + item.active_learners + ' active learners'} />
        ))}
      </div>
      <p className="sp-muted">{label}</p>
    </div>
  )
}
