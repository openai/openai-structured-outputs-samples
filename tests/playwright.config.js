import { defineConfig } from '@playwright/test'

function sample(app, port) {
  return {
    cwd: `../${app}`,
    command: `npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    timeout: 120_000
  }
}

export default defineConfig({
  webServer: [
    sample('generative-ui', 3101),
    sample('conversational-assistant', 3102),
    sample('resume-extraction', 3103)
  ]
})
