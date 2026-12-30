import { Stream } from 'openai/core/streaming'
import type {
  ResponseInput,
  ResponseStreamEvent
} from 'openai/resources/responses/responses'
import { parse } from 'partial-json'
import type { UIComponent } from '@/lib/components-mapping'
import { handleTool } from '@/lib/tools/tools-handling'
import useConversationStore from '@/stores/useConversationStore'

export interface MessageItem {
  type: 'message'
  id: string
  role: 'user' | 'assistant'
  content: string
}

export interface FunctionCallItem {
  type: 'function_call'
  id: string
  name: string
  parsedArguments: { component?: UIComponent }
  output?: string
}

export type Item =
  MessageItem | FunctionCallItem | { type: 'error'; id: string }

// Chat prompts and actions from generated components share one conversation.
export async function sendMessage(
  message: string,
  source: 'chat' | 'action' = 'chat'
) {
  const { isResponding, updateChatMessage } = useConversationStore.getState()
  const content = message.trim()
  if (!content || isResponding) return

  useConversationStore.setState({ isResponding: true })
  try {
    if (source === 'chat') {
      updateChatMessage({
        type: 'message',
        id: crypto.randomUUID(),
        role: 'user',
        content
      })
    }
    await processMessages(
      source === 'action' ? `[APP CONTEXT] ${content}` : content
    )
  } catch (error) {
    // Keep the warning with this turn, outside the model's input history.
    updateChatMessage({ type: 'error', id: crypto.randomUUID() })
    console.error('Error processing message:', error)
  } finally {
    useConversationStore.setState({ isResponding: false })
  }
}

async function handleTurn(input: ResponseInput) {
  const response = await fetch('/api/turn_response', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input })
  })
  if (!response.ok || !response.body) throw new Error('Failed to start a turn')

  const events = Stream.fromReadableStream<ResponseStreamEvent>(
    response.body,
    new AbortController()
  )
  const { updateChatMessage } = useConversationStore.getState()
  let message = ''
  let args = ''
  let call: FunctionCallItem | undefined

  for await (const event of events) {
    switch (event.type) {
      case 'response.output_item.added':
        if (event.item.type === 'message') message = ''
        if (event.item.type === 'function_call') {
          args = event.item.arguments
          call = {
            type: 'function_call',
            id: event.item.call_id,
            name: event.item.name,
            parsedArguments: {}
          }
          updateChatMessage(call)
        }
        break
      case 'response.output_text.delta':
      case 'response.refusal.delta':
        message += event.delta
        updateChatMessage({
          type: 'message',
          id: event.item_id,
          role: 'assistant',
          content: message
        })
        break
      case 'response.function_call_arguments.delta':
        args += event.delta
        if (call && args.trim())
          updateChatMessage({ ...call, parsedArguments: parse(args) })
        break
      case 'response.completed':
        return event.response.output
      case 'response.failed':
      case 'response.incomplete':
      case 'error':
        throw new Error('Assistant response failed')
    }
  }
  throw new Error('Assistant stream ended before completion')
}

export async function processMessages(content: string) {
  const { conversationItems, setConversationItems, updateChatMessage } =
    useConversationStore.getState()
  // Commit the prompt only with a completed turn, so a later send won't
  // silently retry an interrupted action.
  const input: ResponseInput = [...conversationItems, { role: 'user', content }]

  // Each turn can request one function. Only execute completed arguments.
  while (true) {
    const output = await handleTurn(input)
    for (const item of output) {
      if (
        item.type === 'message' ||
        item.type === 'reasoning' ||
        item.type === 'function_call'
      ) {
        input.push(item)
      }
    }

    const call = output.find(item => item.type === 'function_call')
    if (!call) {
      setConversationItems(input)
      return
    }
    const result = JSON.stringify(await handleTool(call.name, call.arguments))
    updateChatMessage({
      type: 'function_call',
      id: call.call_id,
      name: call.name,
      parsedArguments: JSON.parse(call.arguments),
      output: result
    })
    input.push({
      type: 'function_call_output',
      call_id: call.call_id,
      output: result
    })
    setConversationItems([...input])
  }
}
