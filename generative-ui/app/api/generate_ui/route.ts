import OpenAI from 'openai'
import { MODEL, SYSTEM_PROMPT } from '@/lib/constants'
import { generateUITool } from '@/lib/generate-ui-tool'

export async function POST(request: Request) {
  const { user_input } = await request.json()
  if (typeof user_input !== 'string' || !user_input.trim()) {
    return Response.json({ error: 'Enter a prompt.' }, { status: 400 })
  }

  const openai = new OpenAI()
  const stream = await openai.responses.create(
    {
      model: MODEL,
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
