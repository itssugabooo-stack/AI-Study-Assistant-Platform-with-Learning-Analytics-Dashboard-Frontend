import Markdown from 'react-markdown'

// Notes sit below the tool's h2. Keep source content non-interactive.
const headings = { h1: 'h3', h2: 'h3', h3: 'h3', h4: 'h3', h5: 'h3', h6: 'h3' }
const noteElements = [
  ...Object.keys(headings), 'p', 'ul', 'ol', 'li', 'strong', 'em', 'br',
  'blockquote', 'hr', 'code', 'pre',
]

export default function DocumentSummary({ summary, provider }) {
  if (!summary?.trim()) return <p className="sp-muted">This PDF returned an empty summary.</p>
  if (provider === 'basic') return <p className="sp-reading">{summary}</p>

  return (
    <div className="sp-summary">
      <Markdown skipHtml allowedElements={noteElements} unwrapDisallowed components={headings}>
        {summary}
      </Markdown>
    </div>
  )
}
