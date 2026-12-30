# Conversational Assistant Demo with Structured Outputs

## Overview

This repository contains a highly customizable demo app for a Structured Outputs assistant.

The assistant calls strict tools through the Responses API. The browser keeps the conversation history, including encrypted reasoning items, and sends each tool result back with its call ID.

It also showcases how to do generative UI, using Structured Outputs to reliably generate components that will be rendered recursively.

![Conversational Assistant Demo](./public/screenshot.jpg)

## Features

- Multi-turn conversation handling
- Automatic tool execution
- Streaming responses and function calls
- Streaming generative UI

## How to run

Use Node.js 24 LTS and an OpenAI API key with access to [`gpt-6.3-astra`](https://developers.openai.com/api/docs/models/gpt-6.3-astra). You can change the model in [`config/constants.ts`](config/constants.ts).

1. Enter the `conversational-assistant` directory. If you’re already there, skip to step 2.

   From the repository root, run `cd ./conversational-assistant`. For a fresh checkout, run both commands together.

   ```bash
   git clone https://github.com/openai/openai-structured-outputs-samples.git &&
     cd ./openai-structured-outputs-samples/conversational-assistant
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

### Demo Flow

The demo uses sample orders and products. Claims, returns and cart updates are simulated. Wait for the assistant to finish each reply before continuing.

1. Say “I’d like to return an order.” The assistant can use `get_orders` to show your orders.
2. Choose **Select order** on order **CX2312**, which contains the AI-Titan Quantum Processor.
3. Say “The quantum processor is damaged.” The assistant can call `file_claim` and `create_return`.
4. Ask “Which products do you have in store?” The assistant can use `get_products` to display a carousel.
5. Ask for a bar chart comparing product weights, then a table comparing prices and dimensions.
6. Ask for details about the CryoEngine Cooling Module to try `get_product_details`.
7. Ask the assistant to add it to your cart. The `add_to_cart` tool has a custom **Added to cart** display.

## Customization

The [`/api/turn_response` route](app/api/turn_response/route.ts) streams responses. You can customize the assistant in `config` without changing that route.

### Components

Define the components available to `generate_ui` in [`config/components-definition.ts`](config/components-definition.ts). Register each React component in `componentsMap` in [`config/ui/components.tsx`](config/ui/components.tsx).

For interactive components, see how [`config/user-actions.ts`](config/user-actions.ts) adds the selected order to the conversation.

### Tools

Define a tool and its parameters in [`config/tools-list.ts`](config/tools-list.ts). Register a handler under the same name in `functionsMap` in [`config/functions.ts`](config/functions.ts).

To customize how a tool result appears, add a component to `toolDisplayMap` in [`config/ui/tool-results.tsx`](config/ui/tool-results.tsx).

### Assistant

Edit [`config/constants.ts`](config/constants.ts) to change the system prompt, model or initial chat message.

### Data

The [tool routes](app/api/tools) use [sample data](config/data/demo-data.ts). To connect your own data source, update those routes and check the [data types](config/data/types.ts).

## Development

Run `npm run check` to check formatting, imports and lint rules with Biome.
Use `npm run format` to format files, `npm run typecheck` to check TypeScript and `npm run build` to build the production app.
