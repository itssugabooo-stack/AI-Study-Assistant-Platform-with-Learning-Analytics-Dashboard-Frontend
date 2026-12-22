import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

async function renderNotes(summary, provider = 'gemini') {
  const { default: DocumentSummary } = await server.ssrLoadModule('/src/components/DocumentSummary.jsx')
  return renderToStaticMarkup(createElement(DocumentSummary, { summary, provider }))
}

test('saved notes display headings, emphasis and nested lists instead of Markdown syntax', async () => {
  const html = await renderNotes([
    '### **1. Key Concepts**',
    '*   **Planning:** Work backwards.',
    '    *   Try a *weekly* planner.',
    '',
    '---',
    '',
    '## Test preparation',
    '1. Write a practice answer.',
  ].join('\n'))
  assert.match(html, /<h3>.*1\. Key Concepts.*<\/h3>/)
  assert.match(html, /<strong>Planning:<\/strong>/)
  assert.equal(html.match(/<ul>/g).length, 2)
  assert.match(html, /<em>weekly<\/em>/)
  assert.match(html, /<h3>Test preparation<\/h3>/)
  assert.match(html, /<ol>/)
  assert.doesNotMatch(html, /###|\*\*|---/)
})

test('notes never embed remote images, live links or HTML supplied by a PDF', async () => {
  const html = await renderNotes('Read [chapter 1](https://example.org) ![tracking](https://example.org/pixel) <img src=x onerror=alert(1)>')
  assert.match(html, /Read chapter 1/)
  assert.doesNotMatch(html, /<img|<a |onerror|example\.org/)
})

test('plain summaries, literal PDF excerpts and empty results remain readable', async () => {
  assert.match(await renderNotes('Take regular breaks.'), /Take regular breaks\./)
  const excerpt = await renderNotes('# Title\n2 * 3 < 7', 'basic')
  assert.match(excerpt, /# Title/)
  assert.match(excerpt, /2 \* 3 &lt; 7/)
  assert.match(await renderNotes('  '), /empty summary/)
})
