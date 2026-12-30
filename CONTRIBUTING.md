# Contributing

We do not accept outside contributions, including pull requests. You can use and adapt the samples in your own projects under the [MIT License](LICENSE).

The instructions below are for OpenAI maintainers.

## Check a sample

Use Node.js 24 LTS. Each sample has its own dependencies and lockfile. Run these commands in the directory of the sample you changed (`resume-extraction`, `generative-ui` or `conversational-assistant`).

```sh
npm ci
npm run check
npm run typecheck
npm run build
```

`npm run check` checks formatting, import order and lint rules with Biome. Use `npm run format` to apply formatting changes. The type check generates Next.js types before running TypeScript, and the build creates the production app.

When updating Resume Extraction, keep `pdfjs-dist` at the exact version required by `react-pdf` so the local PDF worker matches the viewer.

## Test streaming across all three samples

The [Playwright tests](tests/streaming.spec.js) send mock responses one byte at a time. This splits characters such as `é`, `東` and `🚀` across chunks. The tests check the rendered text while the stream is open and after the final update, since a complete response can overwrite a corrupted preview.

Run these commands from the repository root. Playwright builds and serves the three apps on local ports 3101–3103. No API key is needed.

```sh
npm ci --prefix generative-ui
npm ci --prefix conversational-assistant
npm ci --prefix resume-extraction
cd tests
npm ci
npx playwright install chromium --only-shell
npm test
```
