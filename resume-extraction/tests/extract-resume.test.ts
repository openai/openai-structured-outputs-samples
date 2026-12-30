import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { POST } from '@/app/api/extract_resume/route'
import { ResumeSchema } from '@/lib/resume'

process.env.OPENAI_API_KEY = 'test-only'

function upload(file?: File) {
  const body = new FormData()
  if (file) body.append('files', file)
  return POST(
    new Request('http://localhost/api/extract_resume', { method: 'POST', body })
  )
}

async function examplePDF() {
  const bytes = await readFile(
    new URL('../public/example_resume.pdf', import.meta.url)
  )
  return new File([bytes], 'resume.pdf', { type: 'application/pdf' })
}

function completion(...deltas: { content?: string; refusal?: string }[]) {
  const chunks = deltas.map((delta, index) => ({
    id: 'chatcmpl-test',
    object: 'chat.completion.chunk',
    created: 1,
    model: 'test',
    choices: [
      {
        index: 0,
        delta: { role: 'assistant', ...delta },
        finish_reason: index === deltas.length - 1 ? 'stop' : null
      }
    ]
  }))
  const body = chunks
    .map(chunk => `data: ${JSON.stringify(chunk)}\n\n`)
    .join('')
  return new Response(`${body}data: [DONE]\n\n`, {
    headers: { 'Content-Type': 'text/event-stream' }
  })
}

test('missing and unreadable files never reach the API', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () =>
    assert.fail('Unexpected API call')
  )
  assert.equal((await upload()).status, 400)
  const invalid = new File([], 'broken.pdf', {
    type: 'application/pdf'
  })
  assert.equal((await upload(invalid)).status, 422)
  assert.equal(fetch.mock.callCount(), 0)
})

test('extracts the example PDF and streams partial and complete resume data', async t => {
  const resume = {
    name: 'Kelly Delaire',
    title: 'Senior Machine Learning Engineer',
    location: '',
    contactInfo: {
      email: '',
      website: '',
      linkedin: '',
      twitter: '',
      github: ''
    },
    workExperience: [],
    education: [],
    skills: [{ name: 'Python' }]
  }
  const json = JSON.stringify(resume)
  const split = json.indexOf(',"title"')
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    completion(
      { content: json.slice(0, split) },
      { content: json.slice(split) }
    )
  )

  const response = await upload(await examplePDF())
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/x-ndjson')
  const snapshots = (await response.text())
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
  assert.deepEqual(snapshots[0], { name: resume.name })
  assert.deepEqual(ResumeSchema.parse(snapshots.at(-1)), resume)

  const [url, init] = fetch.mock.calls[0].arguments
  assert.ok(url)
  const request = await new Request(url, init).json()
  assert.match(request.messages[1].content, /Kelly Delaire/)
  assert.match(request.messages[1].content, /AI Ethics/)
  assert.equal(request.response_format.json_schema.strict, true)
})

test('a refusal cannot be mistaken for a completed resume', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    completion({ refusal: 'Cannot extract' })
  )
  const response = await upload(await examplePDF())
  await assert.rejects(response.text(), /Cannot extract/)
})

test('a partial snapshot is invalid as the final resume', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    completion({ content: '{"name":"Kelly"}' })
  )
  const response = await upload(await examplePDF())
  await assert.rejects(response.text(), /title/)
})
