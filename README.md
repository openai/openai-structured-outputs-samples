# Structured Outputs Sample Apps

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Built_with-Next.js-blue)
![OpenAI API](https://img.shields.io/badge/Powered_by-OpenAI_API-orange)

These Next.js apps use [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) to define the JSON schema for a model’s response or the arguments to a function call.

---

## Table of Contents

1. [How to Use](#how-to-use)
2. [Sample Apps](#sample-apps)
3. [Resources](#resources)
4. [Contributing](#contributing)
5. [License](#license)

---

## How to use

Use Node.js 24 LTS and an OpenAI API key. If you're new to the API, [create an account](https://platform.openai.com/signup) and follow the [quickstart](https://developers.openai.com/api/docs/quickstart).

Clone the repository once and enter it. If you already have a checkout, start in its root directory.

```bash
git clone https://github.com/openai/openai-structured-outputs-samples.git &&
  cd ./openai-structured-outputs-samples
```

Choose one sample and run its command from the repository root.

| Sample | Command |
| --- | --- |
| [Resume Extraction](resume-extraction/README.md#how-to-run) | `cd ./resume-extraction` |
| [Generative UI](generative-ui/README.md#how-to-run) | `cd ./generative-ui` |
| [Conversational Assistant](conversational-assistant/README.md#how-to-run) | `cd ./conversational-assistant` |

Open the linked setup instructions for your sample, check the model requirements and continue at **step 2 (Install dependencies)**. You’ve already cloned the repository.

## Sample Apps

There are three sample apps in this repository:

### [Resume Extraction](resume-extraction/README.md)

This app extracts structured data from a PDF resume and displays the fields as they stream in.

![Resume Extraction Demo](./resume-extraction/public/screenshot.jpg)

### [Generative UI](generative-ui/README.md)

This app focuses on generating UI components on the fly with Structured Outputs.

![Generative UI Demo](./generative-ui/public/screenshot.jpg)

### [Conversational Assistant](conversational-assistant/README.md)

This app is a more complex example that combines multi-turn conversations, tool calling and generative UI.
You can use this as a starting point to build an assistant with reliable workflows.

![Conversational Assistant Demo](./conversational-assistant/public/screenshot.jpg)

## Resources

- To learn more about Structured Outputs, refer to the [Structured Outputs documentation](https://developers.openai.com/api/docs/guides/structured-outputs).

- To learn about Function Calling, refer to the [Function Calling documentation](https://developers.openai.com/api/docs/guides/function-calling).

- Try the [Introduction to Structured Outputs](https://developers.openai.com/cookbook/examples/structured_outputs_intro) cookbook to get hands-on and run code snippets in Python.

## Contributing

You are welcome to open issues or submit PRs to improve this app, however, please note that we may not review all suggestions.

Every pull request runs [CI](.github/workflows/ci.yml) for all three apps. To run the same checks locally, use Node.js 24 in any sample directory. The tests use simulated API responses and require no OpenAI API key.

```bash
npm ci --ignore-scripts
npm run check -- --error-on-warnings
npm test
npm run typecheck
npm run build
```

Biome checks lint rules, import order, and formatting without writing files. Use `npm run format` to apply formatting fixes locally.

## License

This project is licensed under the MIT License. See the LICENSE file for details.
