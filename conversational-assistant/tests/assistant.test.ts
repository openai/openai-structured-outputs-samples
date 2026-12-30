import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { POST } from '@/app/api/turn_response/route'
import { functionsMap } from '@/config/functions'
import { processMessages } from '@/lib/assistant'
import { tools } from '@/lib/tools/tools'
import { handleTool } from '@/lib/tools/tools-handling'
import store from '@/stores/useConversationStore'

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
  store.getState().addConversationItem(user)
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
    content: [{ type: 'output_text', text: 'Added!' }]
  }
  const turns = [
    stream(
      { type: 'response.output_item.added', item: { ...call, arguments: '' } },
      { type: 'response.function_call_arguments.delta', delta: '{"items":[' },
      { type: 'response.completed', response: { output: [reasoning, call] } }
    ),
    stream(
      { type: 'response.output_text.delta', item_id: reply.id, delta: 'Added' },
      { type: 'response.output_text.delta', item_id: reply.id, delta: '!' },
      { type: 'response.completed', response: { output: [reply] } }
    )
  ]
  const requests: unknown[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, '/api/turn_response')
    requests.push(JSON.parse(String(init.body)))
    const turn = turns.shift()
    assert.ok(turn, 'unexpected extra turn')
    return turn
  })

  await processMessages()

  const result = {
    type: 'function_call_output',
    call_id: call.call_id,
    output: JSON.stringify({
      message: 'Added these items to cart: [{"productId":"p1","quantity":2}]'
    })
  }
  const history = [user, reasoning, call, result]
  assert.deepEqual(requests, [{ input: [user] }, { input: history }])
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
  await assert.rejects(processMessages(), /ended before completion/)
  assert.equal(fetch.mock.callCount(), 1)
  assert.deepEqual(store.getState().conversationItems, [])
})
