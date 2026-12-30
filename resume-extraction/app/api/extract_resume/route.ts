import OpenAI from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'
import { parse } from 'partial-json'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { EXTRACT_VALUES_PROMPT, MODEL, REASONING_EFFORT } from '@/lib/constants'
import {
  ResumePreviewSchema,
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

      // Commentary is free-form text, even if it happens to look like JSON.
      let answerId: string | undefined
      let nextPreviewAt = 0
      stream.on('response.output_item.added', ({ item }) => {
        if (
          item.type === 'message' &&
          (item.phase == null || item.phase === 'final_answer')
        ) {
          answerId = item.id
          nextPreviewAt = 0
        }
      })
      stream.on('response.output_text.delta', ({ item_id, snapshot }) => {
        if (item_id !== answerId || snapshot.length < nextPreviewAt) return
        // Each snapshot repeats the whole prefix. Space previews geometrically
        // to keep total parsing and transfer proportional to the answer size.
        nextPreviewAt = snapshot.length + Math.ceil(snapshot.length / 8)
        if (!snapshot.trimStart().startsWith('{')) return
        const preview = ResumePreviewSchema.safeParse(parse(snapshot))
        if (preview.success) send(preview.data)
      })

      let completed = false
      stream.on('response.completed', () => {
        completed = true
      })
      // A broken connection before the first preview can trigger a retry of
      // the upload. Close normally on failure and omit the completion marker.
      const response = await stream.finalResponse().catch(() => null)
      const refused = response?.output.some(
        item =>
          item.type === 'message' &&
          item.content.some(part => part.type === 'refusal')
      )
      if (
        completed &&
        response?.status === 'completed' &&
        !refused &&
        response.output_parsed
      ) {
        // zodTextFormat validates the final answer against ResumeSchema.
        send(response.output_parsed, true)
      }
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
