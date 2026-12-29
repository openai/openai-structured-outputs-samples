import { Stream } from 'openai/core/streaming'
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import { parse } from 'partial-json'
import type { UIComponent } from './components-mapping'

export interface GenerateUIArguments {
  component?: UIComponent
}

export async function handleMessage(
  prompt: string,
  onUpdate: (args: GenerateUIArguments) => void
) {
  const response = await fetch('/api/generate_ui', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_input: prompt })
  })
  if (!response.ok || !response.body) throw new Error('Failed to generate UI')

  const events = Stream.fromReadableStream<ResponseStreamEvent>(
    response.body,
    new AbortController()
  )
  let args = ''
  for await (const event of events) {
    if (event.type === 'response.function_call_arguments.delta') {
      args += event.delta
      // Only one tool call is allowed. Render partial components as they arrive.
      if (args.trim()) onUpdate(parse(args))
    } else if (event.type === 'response.function_call_arguments.done') {
      onUpdate(JSON.parse(event.arguments))
    } else if (
      event.type === 'response.refusal.done' ||
      event.type === 'response.failed' ||
      event.type === 'response.incomplete' ||
      event.type === 'error'
    ) {
      throw new Error('Failed to generate UI')
    }
  }
}
