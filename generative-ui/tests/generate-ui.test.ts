import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { POST } from '@/app/api/generate_ui/route'
import { getComponent } from '@/lib/components-mapping'
import { type GenerateUIArguments, handleMessage } from '@/lib/handle-message'

process.env.OPENAI_API_KEY = 'test-only'
process.env.OPENAI_BASE_URL = 'https://example.invalid/v1'

const endpoint = 'http://localhost/api/generate_ui'

test('rejects malformed, missing, non-string and blank prompts', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () =>
    assert.fail('Unexpected API call')
  )
  for (const body of ['{', '{}', '{"user_input":42}', '{"user_input":"  "}']) {
    const response = await POST(new Request(endpoint, { method: 'POST', body }))
    assert.equal(response.status, 400, body)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('streams partial arguments and renders the completed nested component', async t => {
  const prompt = 'Show a card'
  const card = {
    component: {
      name: 'card',
      children: [{ name: 'header', content: 'Tea & coffee' }]
    }
  }
  const events = [
    {
      type: 'response.function_call_arguments.delta',
      delta: '{"component":{"name":"card",'
    },
    {
      type: 'response.function_call_arguments.delta',
      delta: '"children":[{"name":"header","content":"Tea'
    },
    {
      type: 'response.function_call_arguments.done',
      arguments: JSON.stringify(card)
    },
    { type: 'response.completed', response: { status: 'completed' } }
  ]

  // Exercise the client, route and SDK together. Only the model response is simulated.
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, init: RequestInit) => {
      if (url === '/api/generate_ui') return POST(new Request(endpoint, init))
      const body = events
        .map(event => `data: ${JSON.stringify(event)}\n\n`)
        .join('')
      return new Response(body, {
        headers: { 'Content-Type': 'text/event-stream' }
      })
    }
  )

  const updates: GenerateUIArguments[] = []
  await handleMessage(prompt, update => updates.push(update))
  const [url, init] = fetch.mock.calls[1].arguments
  const apiRequest = new Request(url, init)
  assert.equal(apiRequest.url, 'https://example.invalid/v1/responses')
  const request = await apiRequest.json()
  assert.equal(request.model, 'gpt-6.3-astra')
  assert.equal(request.reasoning.effort, 'medium')
  assert.equal(request.stream, true)
  assert.equal(request.input, prompt)
  assert.equal(request.parallel_tool_calls, false)
  assert.equal(request.store, false)
  assert.deepEqual(request.tool_choice, {
    type: 'function',
    name: 'generate_ui'
  })
  assert.equal(request.tools[0].strict, true)

  assert.deepEqual(updates[0], { component: { name: 'card' } })
  assert.equal(updates[1].component?.children?.[0].content, 'Tea')
  assert.deepEqual(updates.at(-1), card)
  const html = renderToStaticMarkup(getComponent(updates.at(-1)?.component))
  assert.match(html, /<h1[^>]*>Tea &amp; coffee<\/h1>/)
})

test('partial and unknown component names are safe to render', () => {
  for (const name of [undefined, 'hea', 'constructor', '__proto__']) {
    assert.equal(getComponent({ name }), null)
  }
})

for (const type of [
  'response.refusal.done',
  'response.incomplete',
  'response.failed',
  'error'
]) {
  test(`${type} surfaces an error instead of generating UI`, async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ type }))
    await assert.rejects(
      handleMessage('Show a card', () => assert.fail('Unexpected UI update')),
      /Failed to generate UI/
    )
  })
}

const draft = {
  type: 'response.function_call_arguments.delta',
  delta: '{"component":{"name":"header","content":"Draft'
}
const done = {
  type: 'response.function_call_arguments.done',
  arguments: '{"component":{"name":"header","content":"Final"}}'
}

for (const [name, events, error] of [
  ['empty stream', [], /ended before completion/],
  ['preview alone', [draft], /ended before completion/],
  ['final arguments alone', [draft, done], /ended before completion/],
  [
    'missing arguments',
    [draft, { type: 'response.completed' }],
    /Missing UI arguments/
  ],
  [
    'failure after arguments',
    [draft, done, { type: 'response.incomplete' }],
    /Failed to generate UI/
  ]
] as const) {
  test(`rejects ${name} without publishing a final component`, async t => {
    const body = events.map(event => `${JSON.stringify(event)}\n`).join('')
    t.mock.method(globalThis, 'fetch', async () => new Response(body))
    const updates: GenerateUIArguments[] = []
    await assert.rejects(
      handleMessage('Show a card', value => updates.push(value)),
      error
    )
    assert.deepEqual(
      updates.map(value => value.component?.content),
      events.length ? ['Draft'] : []
    )
  })
}
