import OpenAI from 'openai'
import { zodResponseFormat } from 'openai/helpers/zod'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { EXTRACT_VALUES_PROMPT, MODEL } from '@/lib/constants'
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
  const stream = openai.chat.completions.stream(
    {
      model: MODEL,
      messages: [
        { role: 'system', content: EXTRACT_VALUES_PROMPT },
        { role: 'user', content: resumeText }
      ],
      response_format: zodResponseFormat(ResumeSchema, 'resume')
    },
    { signal: request.signal }
  )

  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (values: ResumeValues, completed?: boolean) => {
        // Overwrite any model-supplied marker, even on partial snapshots.
        const snapshot: ResumeSnapshot = { ...values, completed }
        controller.enqueue(encoder.encode(`${JSON.stringify(snapshot)}\n`))
      }
      stream.on('content.delta', ({ parsed }) => {
        if (parsed) send(parsed)
      })
      // Validate the completed response before closing, including refusals.
      return stream.finalChatCompletion().then(completion => {
        const message = completion.choices[0]?.message
        if (!message?.parsed)
          throw new Error(message?.refusal || 'No resume returned')
        send(message.parsed, true)
        controller.close()
      })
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
