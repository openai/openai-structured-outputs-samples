import OpenAI from 'openai'
import { zodResponseFormat } from 'openai/helpers/zod'
import PDFParser from 'pdf2json'
import { EXTRACT_VALUES_PROMPT, MODEL } from '@/lib/constants'
import { ResumeSchema } from '@/lib/resume'

async function parsePDF(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer())
  return new Promise((resolve, reject) => {
    const parser = new PDFParser(null, true)
    parser.on('pdfParser_dataError', error => {
      reject(error instanceof Error ? error : error.parserError)
    })
    parser.on('pdfParser_dataReady', () => resolve(parser.getRawTextContent()))
    parser.parseBuffer(buffer)
  })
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
      stream.on('content.delta', ({ parsed }) => {
        if (parsed)
          controller.enqueue(encoder.encode(`${JSON.stringify(parsed)}\n`))
      })
      // Validate the completed response before closing, including refusals.
      return stream.finalChatCompletion().then(completion => {
        const message = completion.choices[0]?.message
        if (!message?.parsed)
          throw new Error(message?.refusal || 'No resume returned')
        controller.enqueue(
          encoder.encode(`${JSON.stringify(message.parsed)}\n`)
        )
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
