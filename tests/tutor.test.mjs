import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false },
})
after(() => server.close())

test('tutor API reads, asks, and clears only the requested transcript', async (t) => {
  const api = await server.ssrLoadModule('/src/api/tutor.js')
  const { signal } = new AbortController()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => 'local-test-token' },
  })
  const history = { document_id: 7, turns: [] }
  const turn = { id: 38, document_id: 7, question: 'What is diffusion?', status: 'answered' }
  const expected = [
    ['GET', '/documents/7/tutor', null, Response.json(history)],
    ['POST', '/documents/7/tutor', { question: 'What is diffusion?' }, Response.json(turn, { status: 201 })],
    ['DELETE', '/documents/7/tutor', null, new Response(null, { status: 204 })],
  ]
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    const [method, path, body, response] = expected.shift()
    assert.equal(new URL(url).pathname, path)
    assert.equal(request.method ?? 'GET', method)
    assert.deepEqual(request.body ? JSON.parse(request.body) : null, body)
    assert.equal(request.headers.Authorization, 'Bearer local-test-token')
    assert.equal(request.signal, signal)
    return response
  })

  assert.deepEqual(await api.getTutorHistory(7, { signal }), history)
  assert.deepEqual(await api.askTutorQuestion(7, turn.question, { signal }), turn)
  assert.equal(await api.clearTutorHistory(7, { signal }), null)
  assert.equal(expected.length, 0)
})

test('PDF selection has a bookmarkable tutor URL, separate from the document workspace', async () => {
  const { readRoute, tutorPath } = await server.ssrLoadModule('/src/routes.js')
  assert.equal(tutorPath(), '/ai-tutor')
  assert.equal(tutorPath(7), '/ai-tutor?document=7')
  assert.deepEqual(readRoute(new URL(tutorPath(7), 'http://localhost')), {
    page: 'ai-tutor', workspace: true, documentId: '7',
  })
})

test('transcript shows real page quotes only on grounded answers and escapes PDF content', async () => {
  const { default: TutorTranscript } = await server.ssrLoadModule('/src/pages/TutorTranscript.jsx')
  const turns = [
    { id: 38, question: 'What is diffusion?', answer: 'Particles spread out.', status: 'answered',
      sources: [{ page: 4, quote: 'Diffusion is <script> text.' }] },
    { id: 39, question: 'How is it measured?', answer: 'No supporting evidence.', status: 'insufficient_evidence',
      sources: [] },
  ]
  const html = renderToStaticMarkup(createElement(TutorTranscript, { documentId: '7', turns }))
  assert.match(html, /What is diffusion\?/)
  assert.match(html, /Particles spread out\./)
  assert.match(html, /Page 4/)
  assert.match(html, /Open PDF page/)
  assert.match(html, /Diffusion is &lt;script&gt; text\./)
  assert.match(html, /Insufficient evidence/)
  assert.match(html, /No supporting evidence\./)
  assert.equal((html.match(/Open PDF page/g) ?? []).length, 1)
  assert.equal((html.match(/Report issue/g) ?? []).length, 2)
})
