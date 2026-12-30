import OpenAI from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'
import { parse } from 'partial-json'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { EXTRACT_VALUES_PROMPT, MODEL, REASONING_EFFORT } from '@/lib/constants'
import {
  ResumeSchema,
  type ResumeSnapshot,
  type ResumeValues
} from '@/lib/resume'

async function parsePDF(file: File): Promise<string> {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer())
  })
  try {
    const document = await task.promise
    const pages: string[] = []
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(
        items
          .map(item =>
            'str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''
          )
          .join(' ')
      )
      page.cleanup()
    }
    return pages.join('\n')
  } finally {
    await task.destroy()
  }
}

export async function POST(request: Request) {
  const file = (await request.formData()).get('files')
  if (!(file instanceof File)) {
    return Response.json({ error: 'Upload a PDF file.' }, { status: 400 })
  }

  const resumeText = await parsePDF(file).catch(() => null)
  if (!resumeText?.trim()) {
    return Response.json({ error: 'Could not read PDF text.' }, { status: 422 })
  }
  const openai = new OpenAI()
  const stream = openai.responses.stream(
    {
      model: MODEL,
      reasoning: { effort: REASONING_EFFORT },
      instructions: EXTRACT_VALUES_PROMPT,
      input: resumeText,
      text: { format: zodTextFormat(ResumeSchema, 'resume') },
      store: false
    },
    { signal: request.signal }
  )

  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (values: ResumeValues, completed?: boolean) => {
        // Overwrite any model-supplied marker, even on partial snapshots.
        const snapshot: ResumeSnapshot = { ...values, completed }
        controller.enqueue(encoder.encode(`${JSON.stringify(snapshot)}\n`))
      }

      // The SDK supplies accumulated text. Only previews may be partial JSON.
      stream.on('response.output_text.delta', ({ snapshot }) => {
        if (snapshot.trimStart().startsWith('{')) send(parse(snapshot))
      })

      const response = await stream.finalResponse()
      if (response.status !== 'completed') {
        throw new Error(
          response.error?.message ??
            response.incomplete_details?.reason ??
            'Resume stream ended before completion'
        )
      }
      for (const item of response.output) {
        if (item.type !== 'message') continue
        const refusal = item.content.find(part => part.type === 'refusal')
        if (refusal) throw new Error(refusal.refusal)
      }
      // zodTextFormat validates the final answer against ResumeSchema.
      if (!response.output_parsed) throw new Error('No resume returned')
      send(response.output_parsed, true)
      controller.close()
    },
    cancel() {
      stream.abort()
    }
  })

  return new Response(body, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store'
    }
  })
}
