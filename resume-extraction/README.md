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

Use Node.js 24 LTS and an OpenAI API key with access to [`gpt-6-luna`](https://developers.openai.com/api/docs/models/gpt-6-luna). You can change the model in [`lib/constants.ts`](lib/constants.ts).

1. Enter the `resume-extraction` directory. If you’re already there, skip to step 2.

   From the repository root, run `cd ./resume-extraction`. For a fresh checkout, run both commands together.

   ```bash
   git clone https://github.com/openai/openai-structured-outputs-samples.git &&
     cd ./openai-structured-outputs-samples/resume-extraction
   ```

2. Install dependencies.

   ```bash
   npm ci
   ```

3. Replace `your-api-key` with your API key and set it in the same terminal.

   ```bash
   export OPENAI_API_KEY=your-api-key
   ```

   Alternatively, put this line in `.env.local` in the sample directory and replace the placeholder.

   ```dotenv
   OPENAI_API_KEY=your-api-key
   ```

4. Run the demo.

   ```bash
   npm run dev
   ```

   Open the local URL printed by Next.js (usually [http://localhost:3000](http://localhost:3000)).

## Usage

Click **use the example** to try the [sample resume](./public/example_resume.pdf), or upload a PDF with selectable text. The app extracts text from each page and sends it to the OpenAI API. Image-only scans need OCR first.

You can then see the extracted fields stream in the UI. To see the full JSON response, toggle the JSON view by clicking on the "{}" icon in the top right.

![Resume Extraction Streaming Response](./public/screenshot-json.jpg)

Edit [`lib/resume.ts`](lib/resume.ts) to change the Zod schema. Every field is required in the final response. The prompt asks for empty strings or arrays when information is missing. The UI also accepts partial snapshots while the Chat Completions stream is in progress.

Keep `pdfjs-dist` at the exact version required by `react-pdf` so the local PDF worker matches the viewer.

## Development

Run `npm run check` to check formatting, imports and lint rules with Biome.
Use `npm run format` to format files, `npm run typecheck` to check TypeScript and `npm run build` to build the production app.
