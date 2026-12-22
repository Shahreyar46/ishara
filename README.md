<p align="center"><img src="assets/icon.svg" width="112" alt=""></p>
<h1 align="center">Ishara</h1>
<p align="center">Tell your computer what to do, by voice or text.<br>Free and open source, for Windows, macOS and Linux.</p>

> **Public beta.** Try it on things that are safe to get wrong. Mac support is experimental.

**[Install](#install)** · **[Use it](#use-it)** · [Update](#update) · [Full guide](docs/guide.md) · [বাংলা গাইড](docs/guide.bn.md) · [Work on the code](#run-or-change-the-code)

Say "scroll down", "open Calculator" or "where do I turn on captions?". Ishara looks at your screen, then points, clicks, scrolls and types for you.

## Install

One command downloads the newest release, checks it against its SHA-256 list and installs it.

**Windows 10 or 11.** Open PowerShell and paste:

```powershell
irm https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.ps1 | iex
```

It also adds Microsoft's C++ runtime if voice needs it. Windows asks for permission for that part.

**macOS (Apple silicon) and Linux (x64).** Open a terminal and paste:

```sh
curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
```

**With Node.js**, on any of them:

```sh
npx github:Shahreyar46/ishara
```

**By hand.** Get the file from [Releases](https://github.com/Shahreyar46/ishara/releases/latest). The files are not signed yet, so Windows and macOS warn about them.

## Guides

| Guide                | English                              | বাংলা                                     |
| -------------------- | ------------------------------------ | ----------------------------------------- |
| Install on Windows   | [Windows](docs/install.md)           | [Windows](docs/install.bn.md)             |
| Install on a Mac     | [Mac](docs/install-mac.md)           | [Mac](docs/install-mac.bn.md)             |
| Install on Linux     | [Linux](docs/linux.md)               | [Linux](docs/install-linux.bn.md)         |
| How it works         | [How it works](docs/how-it-works.md) | [কীভাবে কাজ করে](docs/how-it-works.bn.md) |
| Everything it can do | [Full guide](docs/guide.md)          | [পুরো guide](docs/guide.bn.md)             |

The install guides also cover the usual problems and what to do.

## Use it

1. Open Ishara. Setup helps you choose an AI, a microphone and a shortcut. You can skip any part.
2. Press **Ctrl + Space** from anywhere. If another app already uses those keys, it is **Alt + Space** (**Option + Space** on a Mac).
3. Type what you want, or press the microphone and say it.

| Say or type                                        | What happens                       |
| -------------------------------------------------- | ---------------------------------- |
| `scroll down`, `open Calculator`, `press ctrl+t`   | Happens at once, without an AI     |
| `Where do I turn on captions?`                     | Marks the place on your screen     |
| `Type "Hello" in the search box, then press Enter` | Your AI works it out, step by step |
| `remind me in 10 minutes to call home`             | Tells you when it's time           |

Press **Esc** or **Stop** at any time. More: [full guide](docs/guide.md) · [all built-in commands](docs/commands.md) · [without a cloud AI](docs/local.md) · [Linux](docs/linux.md) · [command line](docs/cli.md)

## Update

Ishara asks once whether it may look for a new version every day. When there is one, it tells you and opens the release page. **Settings → More → Updates → Check now** looks at once. To update, run the install command again: your settings stay.

## What makes it different

- **Your AI sees only the window in front.** The rest of the picture is black. On Windows and macOS.
- **Private windows stay private.** Password managers, banks and credential files are blacked out, and an AI can't click or type there. Ishara recognizes them by window name, so it can miss one. You can add your own words.
- **Three modes.** Do it, Preview (shows the plan, does nothing) and Guide (explains and draws, you click).
- **You stay in charge.** It asks before it sends, buys, deletes, moves or records. Use your mouse, and it waits for you. Press Esc or Stop to end it.
- **You both keep working.** Websites open in a browser of Ishara's own, so your mouse stays yours.

## Choose an AI

| You have       | How to connect                                                                     | API key |
| -------------- | ---------------------------------------------------------------------------------- | ------- |
| A ChatGPT plan | Sign in during setup. On Linux, install the Codex CLI first                        | No      |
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

## Run or change the code

You need [Git](https://git-scm.com) and [Node.js 24](https://nodejs.org).

```sh
git clone https://github.com/Shahreyar46/ishara.git
cd ishara
npm ci
npm start
```

To change it, press **Fork** on GitHub and clone your own copy instead. The code is MIT: use it, change it and share it, and keep the [license](LICENSE) with it.

| Command            | What it does                                                     |
| ------------------ | ---------------------------------------------------------------- |
| `npm run voice`    | Adds speech recognition on Windows, once                         |
| `npm run whisper`  | The same on a Mac. Needs Git, CMake and a C++ compiler           |
| `npm run check`    | Formatting and all tests                                         |
| `npm run smoke`    | Tests the real windows                                           |
| `npm run dist:win` | Builds the Windows installer into `dist/`, after `npm run voice` |

[docs/develop.md](docs/develop.md) explains the code, how to send a change and how to release a version.

## Tested so far

The test suite runs on Windows, macOS and Linux for every change. Before a release is published, its files are installed and used on fresh Windows, macOS and Ubuntu computers: quick commands on all of them, and on Windows also a whole task with a stand-in AI. Hiding windows has been checked on a real Windows 11 desktop. On macOS the same code has not been tried on a real desktop yet, and on Linux the window view is not available, so the AI gets the whole screen.

## License

[MIT](LICENSE). Author: Shahreyar Shimul. Open-source credits are in [NOTICE](NOTICE.md).
