# Generative UI with Structured Outputs

## Overview

This simple demo app showcases how to generate UI dynamically based on a user input, using Structured Outputs to reliably generate components that will be rendered recursively.

![Generative UI Demo](./public/screenshot.jpg)

## Features

- The Responses API calls the strict `generate_ui` tool for each prompt.
- The browser renders components as their arguments stream in.
- The JSON view shows the arguments behind each result.

## How to run

Use Node.js 24 LTS and an OpenAI API key with access to [`gpt-6.3-astra`](https://developers.openai.com/api/docs/models/gpt-6.3-astra). You can change the model in [`lib/constants.ts`](lib/constants.ts).

1. Enter the `generative-ui` directory. If you’re already there, skip to step 2.

   From the repository root, run `cd ./generative-ui`. For a fresh checkout, run both commands together.

   ```bash
   git clone https://github.com/openai/openai-structured-outputs-samples.git &&
     cd ./openai-structured-outputs-samples/generative-ui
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

To try this demo, ask questions that can be represented visually.
You can try the suggested prompts or ask something else.

To see the arguments for the `generate_ui` tool, you can toggle the JSON view by clicking on the curly braces icon in the top right corner of the UI display.

## Customization

This demo app can be easily customized by modifying the components and their parameters used by the `generate_ui` tool.

Define the schema for each component in [`lib/components-definition.ts`](lib/components-definition.ts) and register the React component in `componentsMap` in [`lib/components.tsx`](lib/components.tsx). Handle missing fields while a component is still streaming.

If the model needs additional Tailwind utility classes, add them to the `@source inline` directives in [`app/globals.css`](app/globals.css).

## Development

Run `npm run check` to check formatting, imports and lint rules with Biome.
Use `npm run format` to format files, `npm run typecheck` to check TypeScript and `npm run build` to build the production app.
