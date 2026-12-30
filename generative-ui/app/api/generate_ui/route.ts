import OpenAI from 'openai'
import { MODEL, REASONING_EFFORT, SYSTEM_PROMPT } from '@/lib/constants'
import { generateUITool } from '@/lib/generate-ui-tool'

export async function POST(request: Request) {
  const input: unknown = await request.json().catch(() => null)
  if (
    !input ||
    typeof input !== 'object' ||
    !('user_input' in input) ||
    typeof input.user_input !== 'string' ||
    !input.user_input.trim()
  ) {
    return Response.json({ error: 'A prompt is required.' }, { status: 400 })
  }
  const user_input = input.user_input

  const openai = new OpenAI()
  const stream = await openai.responses.create(
    {
      model: MODEL,
      reasoning: { effort: REASONING_EFFORT },
      instructions: SYSTEM_PROMPT,
      input: user_input,
      tools: [generateUITool],
      tool_choice: { type: 'function', name: generateUITool.name },
      parallel_tool_calls: false,
      store: false,
      stream: true
    },
    { signal: request.signal }
  )

  return new Response(stream.toReadableStream(), {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store'
    }
  })
}
