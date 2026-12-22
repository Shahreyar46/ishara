<p align="center"><img src="assets/icon.svg" width="112" alt=""></p>
<h1 align="center">Ishara</h1>
<p align="center">Tell your computer what to do, by voice or text.<br>Free and open source, for Windows, macOS and Linux.</p>

> **Early version.** Try it on things that are safe to get wrong.

**Install on Windows: [Install guide](docs/install.md) · [বাংলায় ইনস্টল গাইড](docs/install.bn.md)**

Say "scroll down", "open Calculator" or "where do I turn on captions?". Ishara looks at your screen, then points, clicks, scrolls and types for you.

**[How to use it](docs/guide.md)** · **[বাংলা গাইড](docs/guide.bn.md)**

## What makes it different

- **Your AI sees only the window in front.** The rest of the picture is black. On Windows and macOS.
- **Private windows stay private.** Password managers, banks and credential files are blacked out, and an AI can't click or type there. Ishara recognizes them by window name, so it can miss one. You can add your own words.
- **Three modes.** Do it, Preview (shows the plan, does nothing) and Guide (explains and draws, you click).
- **You stay in charge.** It asks before it sends, buys, deletes, moves or records. Use your mouse, and it waits for you. Press Esc or Stop to end it.
- **You both keep working.** Websites open in a browser of Ishara's own, so your mouse stays yours.

## Choose an AI

| You have       | How to connect                                                                     | API key |
| -------------- | ---------------------------------------------------------------------------------- | ------- |
| A ChatGPT plan | Sign in during setup, through the Codex CLI                                        | No      |
| A Claude plan  | Choose Use Claude during setup, through Claude Code                                | No      |
| Neither        | Run a model on your computer, with a 1.9 GB download or Ollama                     | No      |
| An API key     | OpenAI, Anthropic, Google Gemini, OpenRouter, Vercel, DeepSeek, or your own server | Yes     |

Simple commands such as "scroll down" need no AI at all.

## Use it from Claude Code

Claude Code does the thinking and Ishara is its eyes and hands.

1. In Ishara, open **Settings → More → Other agents** and turn it on.
2. Copy the command shown there and run it in a terminal.
3. Keep Ishara open and ask Claude Code: _"Use Ishara to open Calculator and work out 18% of 2,450."_

The same privacy view, questions and Esc apply. Other agents that support MCP over stdio can run `app/mcp.js` the same way. They can look and act step by step, or hand over a whole task with `ask`, `status` and `stop`. For agents that need HTTP, set `ISHARA_MCP_TOKEN` and run `node app/mcp.js --http`. This works on Windows and macOS.

## Run from source

You need Node.js 24.

```sh
git clone https://github.com/Shahreyar46/ishara.git
cd ishara
npm ci
npm start
```

Build the Windows installer: `npm run voice`, then `npm run dist:win`. It lands in `dist/`. The private on-device model is left out unless `npm run servers` built it.

Speech recognition on your computer needs one more step: `npm run voice` on Windows, or `npm run whisper` on a Mac with Git, CMake and a C++ compiler.

Full guide for contributors: [docs/develop.md](docs/develop.md).

Tests: `npm run check`, `npm run smoke` for the real windows, and `npm run test:browser` for Ishara's own browser.

## Tested so far

The test suite runs on Windows, macOS and Linux for every change. Hiding windows has been checked on a real Windows 11 desktop. On macOS the same code has not been tried on a real desktop yet, and on Linux the window view is not available, so the AI gets the whole screen.

## License

[MIT](LICENSE). Author: Shahreyar Shimul. Open-source credits are in [NOTICE](NOTICE.md).
