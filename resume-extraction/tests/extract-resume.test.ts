import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { POST } from '@/app/api/extract_resume/route'
import { EXTRACT_VALUES_PROMPT } from '@/lib/constants'
import { ResumeSchema, type ResumeValues } from '@/lib/resume'
import { readResumeStream } from '@/lib/resume-stream'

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

const message = {
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  phase: 'final_answer'
}
const text = { type: 'output_text', text: '', annotations: [] }

function stream(...events: object[]) {
  const created = {
    type: 'response.created',
    response: { id: 'resp_test', status: 'in_progress', output: [] }
  }
  const body = [created, ...events]
    .map(
      (event, sequence_number) =>
        `data: ${JSON.stringify({ ...event, sequence_number })}\n\n`
    )
    .join('')
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream' }
  })
}

function completed(part: object) {
  return {
    type: 'response.completed',
    response: {
      id: 'resp_test',
      status: 'completed',
      output: [{ ...message, status: 'completed', content: [part] }]
    }
  }
}

function preview(...deltas: string[]) {
  const position = { output_index: 0, content_index: 0, item_id: message.id }
  return [
    {
      type: 'response.output_item.added',
      output_index: 0,
      item: { ...message, status: 'in_progress', content: [] }
    },
    { type: 'response.content_part.added', ...position, part: text },
    ...deltas.map(delta => ({
      type: 'response.output_text.delta',
      ...position,
      delta
    }))
  ]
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
  // A model-supplied marker must never allow an early snapshot to finish the stream.
  const json = JSON.stringify({ completed: true, ...resume })
  const split = json.indexOf(',"title"')
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    stream(
      ...preview(json.slice(0, split), json.slice(split)),
      completed({ ...text, text: json })
    )
  )

  const response = await upload(await examplePDF())
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/x-ndjson')
  const copy = response.clone()
  const snapshots = (await response.text())
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
  assert.deepEqual(snapshots[0], { name: resume.name })
  assert.deepEqual(ResumeSchema.parse(snapshots.at(-1)), resume)
  assert.ok(snapshots.slice(0, -1).every(item => !item.completed))
  assert.equal(snapshots.at(-1).completed, true)

  const updates: ResumeValues[] = []
  assert.ok(copy.body)
  await readResumeStream(copy.body, new AbortController(), item =>
    updates.push(item)
  )
  assert.deepEqual(updates[0], { name: resume.name })
  assert.deepEqual(updates.at(-1), resume)

  const [url, init] = fetch.mock.calls[0].arguments
  assert.ok(url)
  const apiRequest = new Request(url, init)
  assert.equal(new URL(apiRequest.url).pathname, '/v1/responses')
  const request = await apiRequest.json()
  assert.equal(request.model, 'gpt-6-luna')
  assert.equal(request.reasoning.effort, 'low')
  assert.equal(request.instructions, EXTRACT_VALUES_PROMPT)
  assert.match(request.input, /Kelly Delaire/)
  assert.match(request.input, /AI Ethics/)
  assert.equal(request.store, false)
  assert.equal(request.stream, true)
  assert.equal(request.text.format.type, 'json_schema')
  assert.equal(request.text.format.name, 'resume')
  assert.equal(request.text.format.strict, true)
  assert.equal(request.text.format.schema.additionalProperties, false)
})

test('a refusal cannot be mistaken for a completed resume', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    stream(completed({ type: 'refusal', refusal: 'Cannot extract' }))
  )
  const response = await upload(await examplePDF())
  await assert.rejects(response.text(), /Cannot extract/)
})

test('a partial snapshot is invalid as the final resume', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    stream(completed({ ...text, text: '{"name":"Kelly"}' }))
  )
  const response = await upload(await examplePDF())
  await assert.rejects(response.text(), /title/)
})

test('a stream cut off during a preview cannot complete the resume', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    stream(...preview('{"name":"Kelly"'))
  )
  const response = await upload(await examplePDF())
  await assert.rejects(response.text(), /ended before completion/)
})

for (const [status, details, error] of [
  [
    'incomplete',
    { incomplete_details: { reason: 'max_output_tokens' } },
    /max_output_tokens/
  ],
  ['failed', { error: { message: 'Extraction failed' } }, /Extraction failed/]
] as const) {
  test(`response.${status} rejects the preview`, async t => {
    t.mock.method(globalThis, 'fetch', async () =>
      stream({
        type: `response.${status}`,
        response: { id: 'resp_test', status, output: [], ...details }
      })
    )
    const response = await upload(await examplePDF())
    await assert.rejects(response.text(), error)
  })
}

test('cancelling the preview aborts the OpenAI request', async t => {
  const started = Promise.withResolvers<AbortSignal>()
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      const { signal } = init
      assert.ok(signal)
      started.resolve(signal)
      return new Response(
        new ReadableStream({
          start(controller) {
            signal.addEventListener('abort', () =>
              controller.error(signal.reason)
            )
          }
        }),
        { headers: { 'Content-Type': 'text/event-stream' } }
      )
    }
  )
  const response = await upload(await examplePDF())
  const signal = await started.promise
  assert.equal(signal.aborted, false)
  await response.body?.cancel()
  assert.equal(signal.aborted, true)
})

test('an empty stream or a preview alone cannot complete extraction', async () => {
  for (const body of [
    '',
    '{"name":"Café"}\n',
    '{"name":"Café","completed":"true"}\n'
  ]) {
    const response = new Response(body)
    assert.ok(response.body)
    const updates: ResumeValues[] = []
    await assert.rejects(
      readResumeStream(response.body, new AbortController(), item =>
        updates.push(item)
      ),
      /ended before completion/
    )
    assert.deepEqual(updates, body ? [{ name: 'Café' }] : [])
  }
})
