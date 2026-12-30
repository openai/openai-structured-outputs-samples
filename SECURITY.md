# Security policy

## Report a vulnerability

[Report a vulnerability in the Structured Outputs samples privately on GitHub](https://github.com/openai/openai-structured-outputs-samples/security/advisories/new).
Keep security details out of public issues, discussions, and pull requests.

Include the sample or workflow name, the affected file and commit, and steps to
reproduce the issue. Describe what you expected, what happened, and who could be
affected. Use synthetic data, such as a fictional resume or order. Remove API
keys, personal information, and private logs before submitting your report.

For issues with OpenAI products or services, follow
[OpenAI’s coordinated vulnerability disclosure policy](https://openai.com/policies/coordinated-vulnerability-disclosure-policy/).

## What to report

Report security problems in the sample apps or repository workflows. For
example, a crafted PDF might cause the server to read an unrelated file,
generated UI might run an attacker’s script in the browser, or an assistant
tool might expose another user’s private data.

## Writing safe samples

- Keep `OPENAI_API_KEY` on the server and out of logs and browser responses.
- Treat prompts, uploaded PDFs, and model output as untrusted. Render generated
  UI only with components the app explicitly allows.
- Wait for complete tool arguments and validate them before use. Even when the
  arguments match the schema, check the user’s permissions on the server before
  reading private data or taking action.
- Give workflows that process pull requests only the permissions they need.
