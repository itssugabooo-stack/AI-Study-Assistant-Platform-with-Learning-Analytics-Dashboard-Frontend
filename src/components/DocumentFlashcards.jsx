import { useCallback, useRef, useState } from 'react'
import { deleteFlashcard, getFlashcards, saveFlashcard } from '../api/flashcards'
import useResource from '../useResource'
import useStudyMutation from '../useStudyMutation'
import DeleteDialog from './DeleteDialog'
import DeleteIconButton from './DeleteIconButton'
import ResourceState from './ResourceState'

export default function DocumentFlashcards({ documentId, generated }) {
  const load = useCallback(async (options) => {
    const cards = await getFlashcards(options)
    return cards.filter(({ document_id }) => String(document_id) === String(documentId))
  }, [documentId])
  const resource = useResource(load)
  const save = useStudyMutation()
  const [savingIndex, setSavingIndex] = useState(null)
  const [added, setAdded] = useState([])
  const [removed, setRemoved] = useState([])
  const [deleting, setDeleting] = useState(null)
  const [notice, setNotice] = useState('')
  const title = useRef(null)
  const known = [...added, ...(resource.data ?? []).filter(({ id }) => !added.some((card) => card.id === id))]
  const saved = known.filter(({ id }) => !removed.includes(id))

  async function handleSave(card, index) {
    setSavingIndex(index)
    setNotice('')
    const result = await save.run((options) => saveFlashcard(documentId, card.question, card.answer, options))
    if (result) {
      setAdded((cards) => [result, ...cards])
      setNotice('Flashcard saved.')
    }
    setSavingIndex(null)
  }

  function handleDeleted(id) {
    setRemoved((ids) => [...ids, id])
    setDeleting(null)
    setNotice('Saved flashcard deleted.')
    requestAnimationFrame(() => title.current?.focus())
  }

  return (
    <>
      {generated?.length > 0 && (
        <div className="sp-flashcards">
          {generated.map((card, index) => {
            const alreadySaved = saved.some(({ question, answer }) => question === card.question && answer === card.answer)
            return (
              <details key={`${card.question}-${index}`}>
                <summary>{card.question}</summary>
                <p>{card.answer}</p>
                <button className="sp-button sp-secondary" type="button"
                  disabled={alreadySaved || save.pending || resource.status !== 'success'}
                  onClick={() => handleSave(card, index)}>
                  {alreadySaved ? 'Saved' : save.pending && savingIndex === index ? 'Saving...' : 'Save flashcard'}
                </button>
              </details>
            )
          })}
        </div>
      )}
      {save.error && <p className="sp-error" role="alert">We could not save this flashcard. Please try again.</p>}
      <section className="sp-saved-flashcards" aria-labelledby="saved-flashcards-title">
        <h3 id="saved-flashcards-title" ref={title} tabIndex={-1}>Saved flashcards</h3>
        <ResourceState resource={resource} loading="Loading saved flashcards..." failure="We could not load your saved flashcards." />
        {notice && <p className="sp-delete-notice" role="status">{notice}</p>}
        {resource.status === 'success' && saved.length === 0 && <p className="sp-muted">No saved flashcards yet.</p>}
        {saved.length > 0 && (
          <ul className="sp-saved-card-list">
            {saved.map((card) => (
              <li key={card.id}>
                <details><summary>{card.question}</summary><p>{card.answer}</p></details>
                <DeleteIconButton title="Delete saved flashcard" label={`Delete saved flashcard: ${card.question}`}
                  onClick={() => { setDeleting(card); setNotice('') }} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {deleting && (
        <DeleteDialog title="Permanently delete this saved flashcard?"
          description={deleting.question} confirmText="Delete flashcard"
          onDelete={(options) => deleteFlashcard(deleting.id, options)}
          onCancel={() => setDeleting(null)} onDeleted={() => handleDeleted(deleting.id)} />
      )}
    </>
  )
}
