import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { POST } from '@/app/api/turn_response/route'
import { SYSTEM_PROMPT } from '@/config/constants'
import { functionsMap } from '@/config/functions'
import { processMessages, sendMessage } from '@/lib/assistant'
import { tools } from '@/lib/tools/tools'
import { handleTool } from '@/lib/tools/tools-handling'
import store from '@/stores/useConversationStore'

process.env.OPENAI_API_KEY = 'test-only'
process.env.OPENAI_BASE_URL = 'https://example.invalid/v1'

function stream(...events: unknown[]) {
  return new Response(
    events.map(event => `${JSON.stringify(event)}\n`).join('')
  )
}

beforeEach(() => {
  store.setState(store.getInitialState())
})

test('an empty conversation is rejected before starting a turn', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () =>
    assert.fail('Unexpected API call')
  )
  const response = await POST(
    new Request('http://localhost/api/turn_response', {
      method: 'POST',
      body: JSON.stringify({ input: [] })
    })
  )
  assert.equal(response.status, 400)
  assert.equal(fetch.mock.callCount(), 0)
})

test('each strict tool has a handler and requires every parameter', () => {
  assert.deepEqual(
    tools.map(tool => tool.name).sort(),
    [...Object.keys(functionsMap), 'generate_ui'].sort()
  )
  for (const tool of tools) {
    assert.equal(tool.strict, true)
    const schema = tool.parameters
    assert.ok(schema)
    assert.equal(schema.additionalProperties, false)
    assert.ok(schema.properties && typeof schema.properties === 'object')
    assert.ok(Array.isArray(schema.required))
    assert.deepEqual(
      new Set(schema.required),
      new Set(Object.keys(schema.properties))
    )
  }
})

test('inherited object properties cannot be called as tools', async () => {
  await assert.rejects(handleTool('constructor', '{}'), /Unknown tool/)
})

test('a completed tool call is paired with its result and replayed with reasoning', async t => {
  const user = { role: 'user', content: 'Add two to my cart' } as const
  const preamble = {
    type: 'message',
    id: 'msg_0',
    role: 'assistant',
    phase: 'commentary',
    content: [{ type: 'output_text', text: 'Adding to cart.' }]
  }
  const reasoning = {
    type: 'reasoning',
    id: 'rs_1',
    encrypted_content: 'opaque',
    summary: []
  }
  const args = { items: [{ productId: 'p1', quantity: 2 }] }
  const call = {
    type: 'function_call',
    id: 'fc_1',
    call_id: 'call_1',
    name: 'add_to_cart',
    arguments: JSON.stringify(args)
  }
  const reply = {
    type: 'message',
    id: 'msg_1',
    role: 'assistant',
    phase: 'final_answer',
    content: [{ type: 'output_text', text: 'Added!' }]
  }
  const turns = [
    [
      { type: 'response.output_item.added', item: { ...call, arguments: '' } },
      { type: 'response.function_call_arguments.delta', delta: '{"items":[' },
      {
        type: 'response.completed',
        response: { output: [preamble, reasoning, call] }
      }
    ],
    [
      { type: 'response.output_text.delta', item_id: reply.id, delta: 'Added' },
      { type: 'response.output_text.delta', item_id: reply.id, delta: '!' },
      { type: 'response.completed', response: { output: [reply] } }
    ]
  ]
  const inputs: unknown[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url === '/api/turn_response') {
      return POST(new Request('http://localhost/api/turn_response', init))
    }
    const apiRequest = new Request(url, init)
    assert.equal(apiRequest.url, 'https://example.invalid/v1/responses')
    const request = await apiRequest.json()
    assert.equal(request.model, 'gpt-6.2-sol')
    assert.equal(request.reasoning.effort, 'medium')
    assert.equal(request.instructions, SYSTEM_PROMPT)
    assert.equal(request.stream, true)
    assert.equal(request.store, false)
    assert.equal(request.parallel_tool_calls, false)
    assert.deepEqual(request.include, ['reasoning.encrypted_content'])
    inputs.push(request.input)
    const turn = turns.shift()
    assert.ok(turn, 'unexpected extra turn')
    return new Response(
      turn.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''),
      { headers: { 'Content-Type': 'text/event-stream' } }
    )
  })

  await processMessages(user.content)

  const result = {
    type: 'function_call_output',
    call_id: call.call_id,
    output: JSON.stringify({
      message: 'Added these items to cart: [{"productId":"p1","quantity":2}]'
    })
  }
  const history = [user, preamble, reasoning, call, result]
  assert.deepEqual(inputs, [[user], history])
  const { conversationItems, chatMessages } = store.getState()
  assert.deepEqual(conversationItems, [...history, reply])
  assert.deepEqual(chatMessages, [
    ...store.getInitialState().chatMessages,
    {
      type: 'function_call',
      id: call.call_id,
      name: call.name,
      parsedArguments: args,
      output: result.output
    },
    { type: 'message', id: reply.id, role: 'assistant', content: 'Added!' }
  ])
})

test('a truncated stream never executes a pending tool or commits a turn', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    stream(
      {
        type: 'response.output_item.added',
        item: {
          type: 'function_call',
          call_id: 'call_2',
          name: 'get_orders',
          arguments: ''
        }
      },
      { type: 'response.function_call_arguments.delta', delta: '{}' }
    )
  )
  await assert.rejects(
    processMessages('Show orders'),
    /ended before completion/
  )
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(store.getState().conversationItems, [])
})

test('marks a partial reply and keeps it out of the next turn', async t => {
  const turns = [
    stream({
      type: 'response.output_text.delta',
      item_id: 'draft',
      delta: 'Draft'
    }),
    stream({ type: 'response.completed', response: { output: [] } })
  ]
  const requests: unknown[] = []
  t.mock.method(console, 'error', () => {})
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      requests.push(JSON.parse(String(init.body)))
      const turn = turns.shift()
      assert.ok(turn)
      return turn
    }
  )

  await sendMessage('First')
  const { chatMessages, isResponding, conversationItems } = store.getState()
  assert.equal(chatMessages.at(-2)?.id, 'draft')
  assert.equal(chatMessages.at(-1)?.type, 'error')
  assert.equal(isResponding, false)
  assert.deepEqual(conversationItems, [])

  await sendMessage('Next')
  assert.deepEqual(requests[1], { input: [{ role: 'user', content: 'Next' }] })
  assert.equal(store.getState().chatMessages.at(-2)?.type, 'error')
})

test('an interrupted action cannot trigger overlapping turns', async t => {
  t.mock.method(console, 'error', () => {})
  const fetch = t.mock.method(globalThis, 'fetch', async () => stream())
  await Promise.all([
    sendMessage('Select order', 'action'),
    sendMessage('Again')
  ])
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(store.getState().chatMessages.at(-1)?.type, 'error')
  assert.equal(store.getState().isResponding, false)
})

test('an interrupted follow-up keeps the completed tool result', async t => {
  const call = {
    type: 'function_call',
    call_id: 'call_3',
    name: 'add_to_cart',
    arguments: '{"items":[]}'
  }
  const turns = [
    stream({ type: 'response.completed', response: { output: [call] } }),
    stream({ type: 'response.incomplete' })
  ]
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'fetch', async () => turns.shift())

  await sendMessage('Add to cart')
  const { conversationItems, chatMessages } = store.getState()
  assert.deepEqual(conversationItems[1], call)
  assert.equal(conversationItems[2]?.type, 'function_call_output')
  assert.equal(chatMessages.at(-1)?.type, 'error')
  assert.equal(turns.length, 0)
})
