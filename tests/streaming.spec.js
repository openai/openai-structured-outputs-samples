import { expect, test } from '@playwright/test'

const text = 'café 東京 🚀'
const suffix = ' — déjà vu'

// Supply chunks in the browser so the network cannot coalesce them. Block
// unexpected API requests even if a sample changes its endpoint.
async function openSample(page, port, endpoint) {
  await page.route('**/api/**', route => route.abort())
  await page.goto(`http://127.0.0.1:${port}`)
  const stream = await page.evaluateHandle(path => {
    let controller
    const body = new ReadableStream({
      start(c) {
        controller = c
      }
    })
    const originalFetch = window.fetch
    window.fetch = async (input, init) => {
      if (input !== path) return originalFetch(input, init)
      return new Response(body, {
        headers: { 'Content-Type': 'application/x-ndjson' }
      })
    }
    return controller
  }, endpoint)

  // Keep the stream open until the test has checked the intermediate UI.
  const write = (events, done) =>
    stream.evaluate(
      (controller, { events, done }) => {
        const encoder = new TextEncoder()
        for (const event of events) {
          const bytes = encoder.encode(`${JSON.stringify(event)}\n`)
          for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
        }
        if (done) controller.close()
      },
      { events, done }
    )
  return {
    send: event => write([event], false),
    finish: (...events) => write(events, true)
  }
}

async function sendPrompt(page) {
  await page.getByRole('textbox').fill('Example')
  await page.getByRole('button', { name: 'Send message' }).click()
}

test('generated UI renders split UTF-8 arguments', async ({ page }) => {
  const stream = await openSample(page, 3101, '/api/generate_ui')
  await sendPrompt(page)
  const prefix = `{"component":{"name":"header","content":"${text}`
  await stream.send({
    type: 'response.function_call_arguments.delta',
    delta: prefix
  })
  await expect(page.getByRole('heading')).toHaveText(text)

  const rest = `${suffix}"}}`
  await stream.finish(
    { type: 'response.function_call_arguments.delta', delta: rest },
    { type: 'response.function_call_arguments.done', arguments: prefix + rest },
    { type: 'response.completed', response: { status: 'completed' } }
  )
  await expect(page.getByRole('heading')).toHaveText(text + suffix)
})

test('assistant preserves split UTF-8 across text deltas', async ({ page }) => {
  const stream = await openSample(page, 3102, '/api/turn_response')
  await sendPrompt(page)
  const delta = { type: 'response.output_text.delta', item_id: 'msg_1' }
  await stream.send({ ...delta, delta: text })
  await expect(page.getByText(text, { exact: true })).toBeVisible()

  await stream.finish(
    { ...delta, delta: suffix },
    { type: 'response.completed', response: { output: [] } }
  )
  await expect(page.getByText(text + suffix, { exact: true })).toBeVisible()
})

test('resume snapshots preserve split UTF-8 names', async ({ page }) => {
  const stream = await openSample(page, 3103, '/api/extract_resume')
  await page.getByRole('button', { name: 'use the example' }).click()
  await stream.send({ name: text })
  const name = page.getByRole('heading', { level: 2 })
  await expect(name).toHaveText(text)

  await stream.finish({ name: text + suffix, completed: true })
  await expect(name).toHaveText(text + suffix)
  await page.getByRole('button', { name: 'Toggle JSON' }).click()
  await expect(page.locator('pre')).toContainText(text + suffix)
  await expect(page.locator('pre')).not.toContainText('completed')
})

test('generated UI clears the preview if the response never completes', async ({
  page
}) => {
  const stream = await openSample(page, 3101, '/api/generate_ui')
  await sendPrompt(page)
  const args = JSON.stringify({ component: { name: 'header', content: text } })
  await stream.send({
    type: 'response.function_call_arguments.delta',
    delta: args
  })
  await expect(page.getByRole('heading')).toHaveText(text)

  await stream.finish({
    type: 'response.function_call_arguments.done',
    arguments: args
  })
  await expect(page.getByText(/Unable to generate UI/)).toBeVisible()
  await expect(page.getByRole('heading')).toHaveCount(0)
})

test('assistant marks a partial reply and allows another prompt', async ({
  page
}) => {
  const stream = await openSample(page, 3102, '/api/turn_response')
  await sendPrompt(page)
  await stream.send({
    type: 'response.output_text.delta',
    item_id: 'msg_1',
    delta: text
  })
  await expect(page.getByText(text, { exact: true })).toBeVisible()

  await stream.finish()
  await expect(
    page.getByRole('alert').filter({ hasText: /could not finish/ })
  ).toBeVisible()
  await expect(page.getByRole('textbox')).toBeEditable()
  await page.getByRole('textbox').fill('Next')
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled()
})

test('a pending tool cannot claim a successful cart update', async ({
  page
}) => {
  const stream = await openSample(page, 3102, '/api/turn_response')
  await sendPrompt(page)
  await stream.finish(
    {
      type: 'response.output_item.added',
      item: {
        type: 'function_call',
        name: 'add_to_cart',
        call_id: 'call_1',
        arguments: ''
      }
    },
    { type: 'response.function_call_arguments.delta', delta: '{"items":[]}' }
  )
  await expect(page.getByText(/could not finish/)).toBeVisible()
  await expect(page.getByText('Added to cart', { exact: true })).toHaveCount(0)
})

test('resume extraction clears a preview if the final snapshot is missing', async ({
  page
}) => {
  const stream = await openSample(page, 3103, '/api/extract_resume')
  await page.getByRole('button', { name: 'use the example' }).click()
  await stream.send({ name: text })
  const name = page.getByRole('heading', { level: 2 })
  await expect(name).toHaveText(text)

  await stream.finish()
  await expect(page.getByText(/Could not extract this resume/)).toBeVisible()
  await expect(name).toHaveCount(0)
})
