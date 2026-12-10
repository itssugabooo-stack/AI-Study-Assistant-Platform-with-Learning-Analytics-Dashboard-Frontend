import { useState } from 'react'

const tabs = [
  { id: 'lesson', label: 'Lesson' },
  { id: 'practice', label: 'Practice' },
  { id: 'progress', label: 'Progress' },
]

const sections = [
  {
    id: 'refraction', title: 'Refraction', heading: 'Why light bends', page: 1,
    lesson: 'When light enters a different material at an angle, its speed changes and its path bends. This change in direction is called refraction.',
    example: 'A straw in water can look bent at the surface because light from the submerged part travels from water into air before reaching your eyes.',
    initial: {
      question: 'A beam of light bends as it enters glass at an angle. Why?',
      choices: ['The glass creates new colors.', 'Light changes speed as it enters glass.', 'The light stops at the surface.'],
      correct: 1,
      explanation: 'Light travels at a different speed in glass. At an angle, that change in speed bends its path.',
    },
    retry: {
      question: 'Why does a pencil look bent where it enters a glass of water?',
      choices: ['Light bends as it passes from water into air.', 'The water bends the pencil itself.', 'The water adds colors to the pencil.'],
      correct: 0,
      explanation: 'Light from the submerged pencil bends as it leaves the water, making that part appear shifted.',
    },
  },
  {
    id: 'dispersion', title: 'Dispersion', heading: 'Why a prism makes a spectrum', page: 2,
    lesson: 'White light contains many wavelengths. A glass prism bends the wavelengths by different amounts, so the colors spread out into a spectrum. This is called dispersion.',
    example: 'In a typical glass prism, violet light bends more than red light. The prism separates colors that were already present.',
    initial: {
      question: 'Why does a prism split white light into colors?',
      choices: ['The glass produces new colors.', 'Different wavelengths bend by different amounts.', 'The prism absorbs every color except violet.'],
      correct: 1,
      explanation: 'A prism separates the wavelengths already in white light because each bends by a different amount.',
    },
    retry: {
      question: 'A single wavelength of red light passes through a prism. Will it spread into a full rainbow?',
      choices: ['No. There are no other wavelengths to separate.', 'Yes. The prism will produce all the other colors.', 'Yes, but only if the prism is turned sideways.'],
      correct: 0,
      explanation: 'The red beam can bend, but it cannot separate into a rainbow if it contains only one wavelength.',
    },
  },
]

function sectionStatus(result) {
  if (!result) return 'Not started'
  return result.correct ? 'Practiced' : 'Needs review'
}

function PreviewQuiz({ section, result, onResult, onProgress }) {
  const [selected, setSelected] = useState(null)
  const [retrying, setRetrying] = useState(false)
  const quiz = retrying ? section.retry : section.initial

  function checkAnswer(event) {
    event.preventDefault()
    if (selected === null) return
    onResult({ correct: selected === quiz.correct, explanation: quiz.explanation })
    setRetrying(false)
    setSelected(null)
  }

  if (result && !retrying) {
    return (
      <>
        <div className="sp-preview-feedback" data-result={result.correct ? 'correct' : 'incorrect'} role="status">
          <strong>{result.correct ? 'Correct' : 'Needs review'}</strong>
          <p>{result.explanation}</p>
        </div>
        <div className="sp-preview-quiz-footer">
          {result.correct
            ? <button type="button" className="sp-button sp-secondary" onClick={onProgress}>View progress</button>
            : <button type="button" className="sp-button sp-primary" onClick={() => setRetrying(true)}>Retry missed concept</button>}
        </div>
      </>
    )
  }

  return (
    <form onSubmit={checkAnswer}>
      <fieldset className="sp-question">
        <legend>{quiz.question}</legend>
        {quiz.choices.map((choice, index) => (
          <label className="sp-choice" key={choice}>
            <input
              type="radio"
              name="sample-practice-answer"
              checked={selected === index}
              onChange={() => setSelected(index)}
            />
            <span>{choice}</span>
          </label>
        ))}
      </fieldset>
      <div className="sp-preview-quiz-footer">
        <button type="submit" className="sp-button sp-primary" disabled={selected === null}>Check answer</button>
      </div>
    </form>
  )
}

function StudyToolPreview() {
  const [active, setActive] = useState('lesson')
  const [sectionId, setSectionId] = useState(sections[0].id)
  const [results, setResults] = useState({})
  const section = sections.find(({ id }) => id === sectionId)
  const practiced = sections.filter(({ id }) => results[id]?.correct).length

  function handleTabKey(event, index) {
    let next
    switch (event.key) {
      case 'ArrowLeft':
        next = (index + tabs.length - 1) % tabs.length
        break
      case 'ArrowRight':
        next = (index + 1) % tabs.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = tabs.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    setActive(tabs[next].id)
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next].focus()
  }

  return (
    <section className="sp-home-preview" aria-labelledby="sample-title">
      <header>
        <h3 id="sample-title">Light and color</h3>
        <p>Sample PDF</p>
      </header>
      <div className="sp-preview-outline" role="group" aria-label="Sample document sections">
        {sections.map(({ id, title }) => (
          <button type="button" key={id} aria-pressed={sectionId === id} onClick={() => { setSectionId(id); setActive('lesson') }}>
            {title}
          </button>
        ))}
      </div>
      <div className="sp-preview-tabs" role="tablist" aria-label="Guided Study sample">
        {tabs.map(({ id, label }, index) => (
          <button
            type="button"
            key={id}
            id={`sample-tab-${id}`}
            role="tab"
            tabIndex={active === id ? 0 : -1}
            aria-selected={active === id}
            aria-controls={`sample-panel-${id}`}
            onClick={() => setActive(id)}
            onKeyDown={(event) => handleTabKey(event, index)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="sp-preview-content" role="tabpanel" id="sample-panel-lesson" aria-labelledby="sample-tab-lesson" tabIndex={0} hidden={active !== 'lesson'}>
        <h4>{section.heading}</h4>
        <p>{section.lesson}</p>
        <div className="sp-preview-example">
          <strong>Worked example</strong>
          <p>{section.example}</p>
        </div>
        <p className="sp-preview-page">Source / Page {section.page}</p>
      </div>

      <div className="sp-preview-content" role="tabpanel" id="sample-panel-practice" aria-labelledby="sample-tab-practice" tabIndex={0} hidden={active !== 'practice'}>
        <PreviewQuiz
          key={section.id}
          section={section}
          result={results[section.id]}
          onResult={(result) => setResults((previous) => ({ ...previous, [section.id]: result }))}
          onProgress={() => { setActive('progress'); document.getElementById('sample-tab-progress')?.focus() }}
        />
      </div>

      <div className="sp-preview-content" role="tabpanel" id="sample-panel-progress" aria-labelledby="sample-tab-progress" tabIndex={0} hidden={active !== 'progress'}>
        <h4>{practiced} of {sections.length} sections practiced</h4>
        <progress className="sp-preview-meter" max={sections.length} value={practiced} aria-label="Sections practiced" />
        <ul className="sp-preview-progress">
          {sections.map(({ id, title }) => (
            <li key={id}>
              <strong>{title}</strong>
              <span data-result={results[id] ? (results[id].correct ? 'correct' : 'incorrect') : undefined}>
                {sectionStatus(results[id])}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default StudyToolPreview
