import { useEffect, useRef, useState } from 'react'
import { deleteDocument, getDocuments, uploadDocument } from '../api/documents'
import DeleteDialog from '../components/DeleteDialog'
import DeleteIconButton from '../components/DeleteIconButton'
import ResourceState from '../components/ResourceState'
import RouteLink from '../components/RouteLink'
import StudyPicker from '../components/StudyPicker'
import { guidedStudyEnabled } from '../guidedStudyFlag'
import { documentPath, publicDocumentId } from '../routes'
import useResource from '../useResource'

const filters = [
  { value: 'all', label: 'All' },
  { value: 'ready', label: 'Text ready' },
  { value: 'pending', label: 'Text unavailable' },
]

function getUploadNotice(document) {
  if (document.processing_status === 'no_text') {
    return 'PDF uploaded, but no selectable text was found. Try uploading a PDF with selectable text.'
  }
  if (document.processing_status === 'extraction_failed') {
    return 'PDF uploaded, but we could not read its text. Open its workspace to retry with a study tool.'
  }
  if (document.has_extracted_text) return 'PDF uploaded and ready to study.'
  return 'PDF uploaded. You can open it from the library.'
}

function getUploadError(error) {
  if (error?.status === 429) return 'Uploads are busy right now. Please wait a moment and try again.'
  if (error?.status === 401) return 'Sign in again before uploading.'
  if (error?.status === 413) return 'Choose a PDF that is 10 MB or smaller.'
  if (error?.status === 400 || error?.status === 415) return 'Check that your file is a valid PDF and try again.'
  return 'We could not upload your PDF. Please try again.'
}

function isFileDrag(event) {
  return event.dataTransfer.types.includes('Files')
}

function DocumentsPage({ showUploadInitially }) {
  const resource = useResource(getDocuments)
  const [uploaded, setUploaded] = useState([])
  const [deletedIds, setDeletedIds] = useState([])
  const [deleting, setDeleting] = useState(null)
  const [deleteNotice, setDeleteNotice] = useState('')
  const [showUpload, setShowUpload] = useState(showUploadInitially)
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadNotice, setUploadNotice] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const fileInput = useRef(null)
  const uploadButton = useRef(null)
  const libraryTitle = useRef(null)
  const isUploading = useRef(false)
  const dragDepth = useRef(0)

  useEffect(() => {
    if (!showUpload && !uploadNotice) return
    const frame = requestAnimationFrame(() => {
      if (showUpload) fileInput.current?.focus()
      else uploadButton.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [showUpload, uploadNotice])

  const listed = Array.isArray(resource.data) ? resource.data : resource.data?.documents ?? []
  const documents = [...uploaded, ...listed.filter((doc) => !uploaded.some((newDoc) => newDoc.id === doc.id))]
    .filter(({ id }) => !deletedIds.includes(id))
  const search = query.trim().toLowerCase()
  const visible = documents.filter((doc) => (
    doc.original_filename?.toLowerCase().includes(search)
    && (filter === 'all' || Boolean(doc.has_extracted_text) === (filter === 'ready'))
  ))

  function handleDeleted(id) {
    setDeletedIds((ids) => [...ids, id])
    setDeleting(null)
    setDeleteNotice('PDF and its study data deleted.')
    requestAnimationFrame(() => libraryTitle.current?.focus())
  }

  function chooseFiles(files) {
    if (isUploading.current) return

    const selection = files[0]
    let error = ''
    if (files.length > 1) {
      error = 'Choose one PDF at a time.'
    } else if (selection && selection.type !== 'application/pdf' && !selection.name.toLowerCase().endsWith('.pdf')) {
      error = 'Choose a PDF file.'
    } else if (selection && selection.size > 10 * 1024 * 1024) {
      error = 'Choose a PDF that is 10 MB or smaller.'
    }

    setUploadError(error)
    setUploadNotice('')
    setFile(error ? null : selection ?? null)
    if (fileInput.current) {
      if (selection && !error) fileInput.current.files = files
      else fileInput.current.value = ''
    }
  }

  function clearFile() {
    chooseFiles([])
    fileInput.current?.focus()
  }

  function handleDragEnter(event) {
    if (!isFileDrag(event) || isUploading.current) return
    // Moving between child elements also fires dragenter and dragleave.
    dragDepth.current += 1
    if (dragDepth.current === 1) setDragging(true)
  }

  function handleDragOver(event) {
    if (!isFileDrag(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = isUploading.current ? 'none' : 'copy'
  }

  function handleDragLeave() {
    if (dragDepth.current === 0) return
    dragDepth.current -= 1
    if (dragDepth.current === 0) setDragging(false)
  }

  function clearDrag() {
    dragDepth.current = 0
    setDragging(false)
  }

  function handleDrop(event) {
    if (!isFileDrag(event)) return
    event.preventDefault()
    clearDrag()
    chooseFiles(event.dataTransfer.files)
  }

  async function handleUpload(event) {
    event.preventDefault()
    if (!file || isUploading.current) return
    isUploading.current = true
    clearDrag()
    setUploading(true)
    setUploadError('')
    setUploadNotice('')

    try {
      const document = await uploadDocument(file)
      setUploaded((previous) => [document, ...previous.filter((item) => item.id !== document.id)])
      setQuery('')
      setFilter('all')
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      setShowUpload(false)
      setUploadNotice(getUploadNotice(document))
    } catch (error) {
      setUploadError(getUploadError(error))
    } finally {
      isUploading.current = false
      setUploading(false)
    }
  }

  return (
    <div className="sp-page">
      <header className="sp-page-heading">
        <div><h1>Library</h1><p>Find a PDF and open its study workspace.</p></div>
        <button ref={uploadButton} className="sp-button sp-primary" type="button" aria-expanded={showUpload} aria-controls="library-upload" onClick={() => setShowUpload(!showUpload)} disabled={uploading}>+ Upload PDF</button>
      </header>

      <form
        id="library-upload"
        className="sp-upload"
        data-dragging={dragging || undefined}
        hidden={!showUpload}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onSubmit={handleUpload}
      >
        <h2>Upload a PDF</h2>
        <div className="sp-field">
          <label htmlFor="library-pdf">PDF file</label>
          <span id="library-pdf-limit" className="sp-muted">Up to 10 MB</span>
          <div className="sp-upload-file">
            <input
              id="library-pdf"
              ref={fileInput}
              type="file"
              accept=".pdf,application/pdf"
              aria-describedby="library-pdf-limit"
              required
              onChange={(event) => chooseFiles(event.target.files)}
              disabled={uploading}
            />
            {file && (
              <button
                type="button"
                className="sp-upload-clear"
                aria-label="Remove selected PDF"
                title="Remove selected PDF"
                onClick={clearFile}
                disabled={uploading}
              >
                <span aria-hidden="true">&times;</span>
              </button>
            )}
          </div>
        </div>
        {uploadError && <p className="sp-error" role="alert">{uploadError}</p>}
        {uploading && <p className="sp-status" role="status">Uploading and preparing your PDF…</p>}
        <button type="submit" className="sp-button sp-primary" disabled={!file || uploading}>{uploading ? 'Preparing PDF…' : uploadError ? 'Retry upload' : 'Add to library'}</button>
      </form>
      <div className="sp-status" role="status">{uploadNotice}</div>

      <section className="sp-section" aria-labelledby="library-title">
        <div className="sp-section-heading">
          <div><h2 id="library-title" ref={libraryTitle} tabIndex={-1}>Your PDFs</h2>{resource.status === 'success' && <p>{documents.length} {documents.length === 1 ? 'document' : 'documents'}</p>}</div>
          {documents.length > 0 && (
            <div className="sp-filters">
              <label className="sp-field"><span className="sp-visually-hidden">Search PDFs</span><input type="search" placeholder="Search PDFs" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
              <StudyPicker label="Filter by text availability" hideLabel value={filter} options={filters} onChange={setFilter} />
            </div>
          )}
        </div>
        <ResourceState resource={resource} loading="Loading your PDFs…" failure="We couldn’t load your library." />
        {deleteNotice && <p className="sp-delete-notice" role="status">{deleteNotice}</p>}
        {resource.status === 'success' && documents.length === 0 && (
          <div className="sp-empty"><h3>No PDFs yet</h3><p>Upload your first PDF to start studying.</p></div>
        )}
        {documents.length > 0 && visible.length === 0 && (
          <div className="sp-empty"><h3>No matching PDFs</h3><button className="sp-text-button" type="button" onClick={() => { setQuery(''); setFilter('all') }}>Clear filters</button></div>
        )}
        <ul className="sp-document-list">
          {visible.map((doc) => (
            <li key={doc.id}>
              <span className="sp-file-mark" aria-hidden="true">PDF</span>
              <div className="sp-document-info">
                <h3>{doc.original_filename}</h3>
                <p>{doc.has_extracted_text ? 'Text ready' : 'Text unavailable'}</p>
              </div>
              <div className="sp-row-actions">
                <RouteLink className="sp-button sp-secondary" to={documentPath(publicDocumentId(doc))}
                  aria-label={`${guidedStudyEnabled ? 'Study' : 'Open workspace for'} ${doc.original_filename}`}>
                  {guidedStudyEnabled ? 'Study PDF' : 'Open workspace'} <span aria-hidden="true">&rarr;</span>
                </RouteLink>
                <DeleteIconButton title="Delete PDF" label={`Delete PDF: ${doc.original_filename}`}
                  onClick={() => { setDeleting(doc); setDeleteNotice('') }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
      {deleting && (
        <DeleteDialog title="Permanently delete this PDF?"
          description={`"${deleting.original_filename}" and its saved study materials, flashcards, and practice history will be permanently deleted.`}
          confirmText="Delete PDF" onDelete={(options) => deleteDocument(publicDocumentId(deleting), options)}
          onCancel={() => setDeleting(null)} onDeleted={() => handleDeleted(deleting.id)} />
      )}
    </div>
  )
}

export default DocumentsPage
