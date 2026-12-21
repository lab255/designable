# Quayside workspace

Run `bun run dev` in this app for the scripted order assistant. Without a key
there is no Claude route or upstream request. Production builds and Vite
preview always use the scripted assistant. Demo → Claude Desktop is a local
simulation in either mode.

## Optional local Claude adapter

Use only the sample data. With the adapter enabled, prompts, context labels,
file names, tool definitions, results and conversation history go to Anthropic.
Files stay on the device. The PO tool uses fixture values for `PO-2291.pdf`.
The email tool simulates delivery. API requests may incur charges.

From the repository root, install the optional server dependency in its own
cache and start Vite with `ANTHROPIC_API_KEY` set in your shell. Keep the key
out of source control and never prefix it with `VITE_`.

```sh
. ./env.sh
npm install --prefix .cache/claude-workspace --no-save --package-lock=false --ignore-scripts @anthropic-ai/sdk@1.23.0
cd apps/workspace
bun run dev
```

Open the loopback HTTP address Vite prints. In Orders, ask for the late
Rotterdam orders. Use Assist to review, skip or approve individual changes.
Stop Vite and unset the variable to switch back. The route accepts same-origin
loopback POSTs only. Keep this dev server private.

The Vite server uses the [TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript)
with Claude Opus 5.5, adaptive thinking, high effort, a 64,000-token output
limit and [server-side fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback).
The server supplies the tool declarations. A conversation keeps the tools
available when it began. Start a new conversation after navigating to a
page with additional tools, such as the order form.

The server reads [eager input](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming)
as raw stream events. Fragments can mark fields. The adapter parses JSON at
`content_block_stop` and emits `call.ready` at `message_stop` for a tool-use
turn. A [fallback after a partial refusal](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback/server-side-fallback/responses)
can withdraw a completed call. The store validates each remaining call
against its schema before offering or running it. Results travel in one user message,
including denials and malformed JSON errors. A refusal discards the partial
assistant response. A full context window requires a new conversation.

The browser keeps history in memory. Mode changes append a system message
after the user turn. The server verifies echoed assistant content, including
thinking signatures, with a process-local key. Restarting the server means
starting a new conversation.

After installing the optional SDK, run
`../../node_modules/.bin/vitest run claude.test.ts --config vite.config.ts`
from this folder. The suite uses the real SDK with a fake fetch and needs
no key or network connection.
