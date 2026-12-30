import OpenAI from 'openai'
import { MODEL, REASONING_EFFORT, SYSTEM_PROMPT } from '@/config/constants'
import { tools } from '@/lib/tools/tools'

export async function POST(request: Request) {
  const { input } = await request.json()
  if (!Array.isArray(input) || !input.length) {
    return Response.json({ error: 'Send a conversation.' }, { status: 400 })
  }

  const openai = new OpenAI()
  const stream = await openai.responses.create(
    {
      model: MODEL,
      reasoning: { effort: REASONING_EFFORT },
      instructions: SYSTEM_PROMPT,
      input,
      tools,
      parallel_tool_calls: false,
      // Keep the full conversation, including reasoning between tools, in the client.
      store: false,
      include: ['reasoning.encrypted_content'],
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
