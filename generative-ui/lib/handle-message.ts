import { Stream } from 'openai/core/streaming'
import type { ResponseStreamEvent } from 'openai/resources/responses/responses'
import { parse } from 'partial-json'
import type { UIComponent } from './components-mapping'

export interface GenerateUIArguments {
  component?: UIComponent
}

export async function handleMessage(
  prompt: string,
  onUpdate: (args: GenerateUIArguments) => void,
  controller = new AbortController()
) {
  const response = await fetch('/api/generate_ui', {
    method: 'POST',
    signal: controller.signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_input: prompt })
  })
  if (!response.ok || !response.body) throw new Error('Failed to generate UI')

  const events = Stream.fromReadableStream<ResponseStreamEvent>(
    response.body,
    controller
  )
  let args = ''
  let finalArgs: GenerateUIArguments | undefined
  for await (const event of events) {
    if (event.type === 'response.function_call_arguments.delta') {
      args += event.delta
      // Only one tool call is allowed. Render partial components as they arrive.
      if (args.trim()) onUpdate(parse(args))
    } else if (event.type === 'response.function_call_arguments.done') {
      // The response can still fail after the tool arguments are complete.
      finalArgs = JSON.parse(event.arguments)
    } else if (event.type === 'response.completed') {
      if (!finalArgs?.component?.name) throw new Error('Missing UI arguments')
      onUpdate(finalArgs)
      return
    } else if (
      event.type === 'response.refusal.done' ||
      event.type === 'response.failed' ||
      event.type === 'response.incomplete' ||
      event.type === 'error'
    ) {
      throw new Error('Failed to generate UI')
    }
  }
  throw new Error('UI stream ended before completion')
}
