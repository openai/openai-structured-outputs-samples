# Structured Outputs sample apps

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Built_with-Next.js-blue)
![OpenAI API](https://img.shields.io/badge/Powered_by-OpenAI_API-orange)

[Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) lets you specify a JSON schema for the data a model returns. These Next.js apps show two ways to use a schema.

- Use a **response format** (`text.format`) when you want the model to return data your app can display, such as a list of skills from a resume.
- Use **strict function calling** when you want the model to supply arguments to a function your app runs, such as a product lookup.

## Choose a sample

All three samples stream results from the [Responses API](https://developers.openai.com/api/docs/guides/streaming-responses) with `store: false`. Each uses a [model and reasoning effort](https://developers.openai.com/api/docs/guides/model-selection) suited to the task.

| Sample | Model | Reasoning effort | What you'll learn |
| --- | --- | --- | --- |
| [Resume Extraction](resume-extraction/README.md#how-to-run) | `gpt-6-luna` | Low | Define a response schema with Zod and display fields as they arrive. |
| [Generative UI](generative-ui/README.md#how-to-run) | `gpt-6.3-astra` | Medium | Turn tool arguments into React components. |
| [Conversational Assistant](conversational-assistant/README.md#how-to-run) | `gpt-6.2-sol` | Medium | Run a tool and send its result back to the model across multiple turns. |

## Run a sample

1. Install Node.js 24 LTS and get an [OpenAI API key](https://developers.openai.com/api/docs/quickstart).

2. For a fresh checkout, run both commands together.

   If you already have a checkout, enter its root directory (typically `cd ./openai-structured-outputs-samples`) and skip to step 3.

   ```bash
   git clone https://github.com/openai/openai-structured-outputs-samples.git &&
     cd ./openai-structured-outputs-samples
   ```

3. From the repository root, follow the setup guide linked in the table above.

   - Navigate to the sample app you want to try (for example, `cd ./generative-ui`).
   - Check the prerequisites in the app’s README, then continue at step 2 (Install dependencies).

4. **Make it your own**

   Try the examples below, then change a prompt or use a different PDF. Compare the values in the JSON with what you see on screen.

## Resume Extraction

Choose **use the example** to try the [sample PDF](resume-extraction/public/example_resume.pdf). Open the JSON view with the **{}** button and compare the result with the [resume schema](resume-extraction/lib/resume.ts).

The name can appear before the work history. The [UI](resume-extraction/components/extracted-values.tsx) displays partial results while the response streams in. The completed response must include both fields, even if the work history is an empty list.

![Resume Extraction demo](resume-extraction/public/screenshot.jpg)

## Generative UI

Try “Show a bar chart of books read in May (3), June (5) and July (2).” Open the JSON view to inspect the arguments to the [`generate_ui` tool](generative-ui/lib/generate-ui-tool.ts). Here’s one way the model can describe the chart and its title.

```json
{
  "component": {
    "name": "card",
    "children": [
      { "name": "header", "content": "Books read by month" },
      {
        "name": "bar_chart",
        "columns": [
          { "label": "May", "value": "3" },
          { "label": "June", "value": "5" },
          { "label": "July", "value": "2" }
        ]
      }
    ]
  }
}
```

The [component map](generative-ui/lib/components.tsx) pairs each `name` with a React component. The card renders its children in order, so the heading appears above the chart. Try asking for a table instead and compare the two sets of arguments.

![Generative UI demo](generative-ui/public/screenshot.jpg)

## Conversational Assistant

Ask “Which products do you have in store?” Then ask “Can you compare their prices in a table?”

The assistant can call [`get_products`](conversational-assistant/config/tools-list.ts) to fetch sample data. The [conversation loop](conversational-assistant/lib/assistant.ts) waits for the tool arguments to finish streaming, runs the function and sends the result back with the same call ID. The model can then use those prices to generate a table.

![Conversational Assistant demo](conversational-assistant/public/screenshot.jpg)

## Learn more

- [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)
- [Function calling guide](https://developers.openai.com/api/docs/guides/function-calling)
- [Introduction to Structured Outputs in Python](https://developers.openai.com/cookbook/examples/structured_outputs_intro)

[Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [MIT License](LICENSE)
