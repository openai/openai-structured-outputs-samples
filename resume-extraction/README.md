# Resume Extraction Demo with Structured Outputs

## Overview

This simple demo app showcases how to build deterministic interfaces by using Structured Outputs. It also demonstrates how to stream JSON responses.

As an example, the app extracts key details from PDF resumes.

![Resume Extraction Demo](./public/screenshot-streaming.jpg)

## Features

- **Reliable Parsing:** Ensures output adheres to a defined JSON schema.
- **Streaming Responses:** Streams structured outputs for dynamic display in the UI.
- **Type-Safe Interfaces:** Simplifies downstream processing with predictable JSON responses.

## How to run

Use Node.js 24 LTS and an OpenAI API key with access to [`gpt-6-luna`](https://developers.openai.com/api/docs/models/gpt-6-luna). You can change the model and reasoning effort in [`lib/constants.ts`](lib/constants.ts).

1. If you already have a checkout, run `cd ./resume-extraction` from the repository root and continue at step 2. Otherwise, run both commands below.

   ```bash
   git clone https://github.com/openai/openai-structured-outputs-samples.git &&
     cd ./openai-structured-outputs-samples/resume-extraction
   ```

2. Install dependencies:

   ```bash
   npm ci
   ```

3. Set up your environment:

   ```bash
   export OPENAI_API_KEY=your-api-key
   ```

   Or create a `.env.local` file in the `resume-extraction` folder containing:

   ```bash
   OPENAI_API_KEY=<your-api-key>
   ```

4. Run the demo

   ```bash
   npm run dev
   ```

   The app will be available at [`http://localhost:3000`](http://localhost:3000).

## Usage

To test the app, you can either upload a PDF resume with extractable text or use the [example resume](./public/example_resume.pdf) provided by clicking on the "Use the example" button.

You can then see the extracted fields stream in the UI. To see the full JSON response, toggle the JSON view by clicking on the "{}" icon in the top right.

![Resume Extraction Streaming Response](./public/screenshot-json.jpg)

Edit [`lib/resume.ts`](lib/resume.ts) to change the Zod schema. Every field is required in the final response. The prompt asks for empty strings or arrays when information is missing.

The [extraction route](app/api/extract_resume/route.ts) reads the PDF on the server and sends the text to the Responses API. It sets `text.format` with [`zodTextFormat`](https://developers.openai.com/api/docs/guides/structured-outputs#streaming) so the SDK validates the final answer against the schema.

The UI displays partial snapshots as text arrives. The server adds `completed: true` only to the validated final snapshot. The browser removes this marker from the displayed JSON and reports an error if the stream ends without it.

---

[Maintainer guide](../CONTRIBUTING.md)
