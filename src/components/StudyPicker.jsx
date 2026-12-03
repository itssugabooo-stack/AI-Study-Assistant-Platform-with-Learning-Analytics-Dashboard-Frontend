import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

export default function StudyPicker({
  label, value, options, onChange, className = '', hideLabel = false, disabled = false, placeholder,
}) {
  const id = useId()
  const root = useRef(null)
  const trigger = useRef(null)
  const panel = useRef(null)
  const firstFocus = useRef(null)
  const [placement, setPlacement] = useState(null)
  const selected = options.find((option) => option.value === value) ?? (placeholder ? undefined : options[0])
  const currentLabel = selected?.label ?? placeholder

  function open() {
    const rect = trigger.current.getBoundingClientRect()
    const above = rect.top
    const below = window.innerHeight - rect.bottom
    const upward = below < 240 && above > below
    firstFocus.current = Math.max(0, options.indexOf(selected))
    setPlacement({ upward, height: Math.min(304, Math.max(100, (upward ? above : below) - 14)) })
  }

  useLayoutEffect(() => {
    if (!placement) return
    const target = panel.current.querySelectorAll('button')[firstFocus.current]
    target?.focus()
  }, [placement])

  useEffect(() => {
    if (!placement) return
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setPlacement(null)
    }
    window.addEventListener('pointerdown', dismiss)
    return () => window.removeEventListener('pointerdown', dismiss)
  }, [placement])

  function close() {
    setPlacement(null)
    trigger.current.focus({ preventScroll: true })
  }

  function handleKeys(event) {
    if (event.key === 'Escape' && placement) {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (!placement) {
      open()
      return
    }
    const buttons = [...panel.current.querySelectorAll('button')]
    const current = buttons.indexOf(document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : Math.min(buttons.length - 1, Math.max(0, current + (event.key === 'ArrowDown' ? 1 : -1)))
    buttons[next]?.focus()
  }

  return (
    <div className={`sp-field sp-study-picker ${className}`} ref={root} onKeyDown={handleKeys}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setPlacement(null)
      }}>
      <span id={`${id}-label`} className={hideLabel ? 'sp-visually-hidden' : undefined}>{label}</span>
      <div className="sp-study-picker-anchor">
        <button ref={trigger} className="sp-study-picker-trigger" type="button"
          title={currentLabel} disabled={disabled || options.length === 0}
          aria-expanded={!!placement} aria-controls={`${id}-choices`}
          aria-labelledby={`${id}-label ${id}-value`} onClick={() => placement ? close() : open()}>
          <span className="sp-study-picker-value" id={`${id}-value`}>
            <span>{currentLabel}</span>{selected?.detail && <small>{selected.detail}</small>}
          </span>
          <span className="sp-study-picker-chevron" aria-hidden="true" />
        </button>
        <div ref={panel} id={`${id}-choices`} className="sp-study-picker-options"
          hidden={!placement} role="group" aria-labelledby={`${id}-label`}
          data-upward={placement?.upward} style={{ maxHeight: placement?.height }}>
          {options.map((option) => (
            <button key={option.value} type="button" aria-pressed={option.value === selected?.value}
              onClick={() => { close(); onChange(option.value) }}>
              <span>{option.label}{option.detail && <small>{option.detail}</small>}</span>
              <span className="sp-study-picker-check" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
