# Develop Ishara

For people who want to run Ishara from source, test it and send changes. To just use it, see [install.md](install.md).

## 1. Get the tools

- [Node.js 24](https://nodejs.org) (22.13 or newer works) and npm
- [Git](https://git-scm.com)
- [Claude Code](install.md#1-install-claude-code-isharas-brain) signed in, if you want to talk to a real AI. Tests don't need it.

## 2. Clone and run

```sh
git clone https://github.com/Shahreyar46/ishara.git
cd ishara
npm ci
npm start
```

Ishara opens and runs the code in `app/`. No installer is needed. Your test data goes to the same place as an installed copy (`%APPDATA%\Ishara` on Windows), so use a separate Windows user if you want a clean slate.

Speech on your own computer: run `npm run voice` once on Windows. On a Mac run `npm run whisper` (needs Git, CMake and a C++ compiler).

## 3. Where things are

| Folder        | What is in it                                          |
| ------------- | ------------------------------------------------------ |
| `app/`        | The app: main process, windows, AI providers, controls |
| `app/chrome/` | The Chrome extension (see below)                       |
| `test/`       | Tests, run with `node:test`                            |
| `design/`     | Screens, flows and the prototype                       |
| `docs/`       | Guides                                                 |
| `scripts/`    | Start, smoke and check scripts                         |

**Key files in `app/`**

- `main.js`: the main process. Windows, shortcuts and the work between them start here. Keys stay here.
- `preload.js`, `home-preload.js`, `setup-preload.js`: the narrow channels between windows and the main process.
- `bar.*`, `home.*`, `setup.*`: the windows people see (the bar, the home screen, first-run setup). Build them from `ui.js`, `ui.css` and `tokens.css`.
- `ai.js`, `providers.js`, `claude-code.js`, `codex.js`: the AI services and how Ishara talks to them.
- `commands.js`: built-in commands that run on your computer and never go to a model.
- `controls/`: seeing and controlling the desktop. `controls/guard.js` checks every action before input is sent.
- `native.js`: real mouse and keyboard input on the computer.
- `mcp.js`: lets other agents such as Claude Code hand tasks to Ishara.

Ishara can see the desktop and send real input, so read the rules in [AGENTS.md](../AGENTS.md) before you change anything in `controls/`, `native.js` or the channels between windows.

## 4. The Chrome extension

The extension lets employees work in tabs of the person's own Chrome, where they are already signed in. It is optional. It lives in this repository, so there is nothing else to download or clone.

**Files**

- `app/chrome/manifest.json`: the extension's description and permissions.
- `app/chrome/worker.js`: the extension's code. It opens tabs of its own in a group called "Ishara" and touches no other tab.
- `app/chrome-link.js`: the Ishara side. It builds the extension folder and talks to the extension.
- `app/chrome-browser.js`: lets employees use those tabs as a browser.

**How it works**

1. When Ishara starts, `chrome-link.js` makes a random port and a 64-character secret for this user.
2. It writes `manifest.json`, `worker.js`, the icon and the secret into a folder. That folder is what Settings shows under **Add it to Chrome once**.
3. The person loads the folder in Chrome (**Load unpacked**).
4. The extension and Ishara talk over a WebSocket on this computer. Each side proves it knows the secret without sending it. Web pages and other programs can't join.

The secret and port are different on every computer, so the extension can't be built once and published in the Chrome Web Store. Ishara makes it. Keep both sides in this one repository: a change to the messages between them has to change both in the same pull request.

**Try it**

1. In Ishara open **Settings → More**, turn on **Use its own browser for websites**, then **Work in my own Chrome**. Copy the folder address.
2. In Chrome open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and pick that folder.
3. After you change `app/chrome/`, restart Ishara so it writes the folder again, then press reload on the extension in `chrome://extensions`.

To check the link without touching your own Chrome, run `npm run test:chrome -- <path to a Chromium or Chrome for Testing>`. It uses a separate empty profile.

## 5. Check your change

```sh
node --test test/<name>.test.js   # the tests for what you changed
npm run check                     # Prettier and the whole test suite
npm run smoke                     # real windows; needed for desktop, renderer or IPC changes
```

On headless Linux use `xvfb-run -a npm run smoke`. Use fake drivers and made-up input in tests. Never put real keys, screenshots or recordings in a test or a commit.

## 5a. Measuring speed

Every request the app or the CLI finishes adds one line to `task-times.csv` in the data folder (`%APPDATA%\Ishara` on Windows, `~/Library/Application Support/Ishara` on a Mac, `~/.config/Ishara` on Linux). The columns are `time (UTC), brain, lane, request, first action (s), all (s), replies, ended, correct, why`. The lane says which way a request went: `instant` (a built-in command, no model), `direct` (one named control clicked from the window's own list, no model), `workflow` or `screen` (a model looked at the screen). The request text is cut at 120 characters; nothing a model said and no picture is stored. When a request ends with a problem, `why` keeps the message Ishara showed (cut at 200 characters), so the file can be sent when asking for help. Fill in `correct` by hand with `yes` or `no` if you want the table to count it.

```sh
node bin/ishara-cli.js --times                      # medians per test task and per lane
node bin/ishara-cli.js --times --since 2026-12-19   # before and after a change
npm run race -- "open calculator" --runs 3          # Ishara and Mikuda, one after the other
```

The eleven test tasks and the table format follow [Mikuda](https://github.com/ferdousmikdad/Mikuda) (MIT), so the two can be compared row by row. The direct lane's matching rules and the quick-model routing rules are ported from Mikuda's `direct.rs` and `quick.rs` too. The instant lane's plain-English rules (`app/spoken.js`: bare shortcuts, polite and misheard app names, spelled-out names, `close it`, `what is open`) are ported from Mikuda's `instant/words.rs`. Credit: Mikuda (MIT). `npm run race` needs Mikuda installed at `%LOCALAPPDATA%\Programs\Mikuda`, or its path in `MIKUDA`; both programs control the desktop, so it runs them one after the other, never together.

The hands-free voice rules in `app/voice-turns.js` are ported from Mikuda's `heard.rs` and `voice/mod.rs` (Mikuda, MIT): the name found with edit distance (with Bangla forms), the name alone arming listening for 8 s, the 8 s follow-up after a task without the name, bye and filler phrases, made-up Whisper phrases, the echo check and the cut-in words. They only work with Settings, Wake word on. While Ishara talks, `app/speech.js` reads the last 2.2 s of room sound once a second (only when the room is not silent and local Whisper is on) and passes the text to `cutIn`: "stop" or "থামো" quiets Ishara and stops the running task; "wait", "quiet", "চুপ" or "দাঁড়াও" only quiet it; the name quiets it and arms listening. Nothing heard this way can start a request or approve an action. Taking over, Stop, Esc and hiding the bar close the follow-up window at once.

`app/bangla.js` turns a clear Bangla command (“কপি করো”, “নিচে যাও”, “ইউটিউব খোলো”) into the English phrase the instant commands know, with no AI. A question, or a request that needs writing (“চিঠি লিখে দাও”), goes on to the AI as it was said. The phrase lists, the app names and the letter and digit clean-up are ported from Mikuda (MIT) `src/instant/bangla.rs`.

Timers and reminders (`app/timers.js`) follow Mikuda's `instant/timers.rs` and `instant/bangla.rs` (Mikuda (MIT)): the same phrases, the 24 hour limit, saving to a file, and telling a missed one at the next start. They differ in using the computer's own clock for times of day, and in reading Bangla directly instead of turning it into English first. `timers.json` is written with mode 0600 in the data folder.

Measured on 2026-12-19 (Windows 11, `npm run race -- "open calculator" --runs 3`): Ishara 0.36 s, Mikuda 2.79 s, medians of three finished runs each.

Measured on 2026-12-19, both with Claude Code (Haiku for a simple request), one after the other on the same desktop:

| Request                                                               | Ishara first action / whole | Mikuda first action / whole             | Note                                      |
| --------------------------------------------------------------------- | --------------------------- | --------------------------------------- | ----------------------------------------- |
| open calculator                                                       | 0.0 s / 0.36 s              | 2.8 s                                   | instant lane, no model                    |
| scroll down                                                           | 0.0 s / 0.18 s              | 3.05 s                                  | instant lane, no model                    |
| Open YouTube in Chrome and play the first video                       | 9.8 s / 18.7 s              | 1.5 s / 23.1 s (failed on a second try) | was 13.0 s / 70 s before this work        |
| Go to the YouTube home page and play the second video                 | 10.1 s / 18.2 s             | 3.1 s / 21.6 s wall clock               | same desktop, one after the other         |
| Open facebook.com in Chrome and scroll down                           | 0.0 s / 1.6 s               | 0.0 s / 8.1 s                           | built-in commands joined by and, no model |
| Search YouTube for lofi music                                         | 0.0 s / 0.0 s               | 0.0 s / 0.4 s                           | opens the results page, no model          |
| Open Notepad and type hello from the race                             | 5.2 s / 6.2 s               | 0.0 s / 10.2 s                          |                                           |
| Open wikipedia.org and search for a city, then tell me its population | 3.7 to 4.6 s / 7.4 to 8.6 s | 3.2 to 4.4 s / 6.6 to 15.9 s            | a different city each run                 |

What made the difference, found with `ISHARA_TIMING=<file>` (it logs only kinds of events and their times, never words):

1. Claude Code started cold for every request, because the session closed 90 s after each task. It now stays open and is readied when Ishara starts.
2. Haiku wrote up to 8000 tokens of thinking before each step, 10 to 79 s a round. `MAX_THINKING_TOKENS=0` turns that off; a round now takes 1 to 2.5 s.
3. Every look at a page with a playing video waited 2.6 s for the page to rest. A video is now recognised by the same cells changing.
4. The answer was written like a report, with markdown and a list: 237 tokens, 3 s. It is now a title of at most 8 words.
5. Speech to text used whisper-server's default 4 threads: 0.85 s a sentence. With up to 8 it takes 0.55 s, and an English hint fixes words such as lofi and Dhaka.

Still slower than Mikuda: the first action. Mikuda sends the model the names of the controls on screen, so it can click by name without a picture. Since then Ishara sends the names too, by default for Claude Code and ChatGPT on the person's own plan.

## 6. Send a change

1. Fork the repository and make a branch.
2. Fix one thing at a time. For a bug, first add a test that fails, then fix it.
3. Read [AGENTS.md](../AGENTS.md) and [SECURITY.md](../SECURITY.md). Anything a person can see or hear must follow [DESIGN.md](../DESIGN.md).
4. Run the checks above and open a pull request. Say what a user will see, which tests you ran and which platforms you did not try.

Report security problems privately, as described in [SECURITY.md](../SECURITY.md).

## 7. Build an installer

```sh
npm run voice      # Windows only, once
npm run dist:win   # the Setup.exe lands in dist/
```

`dist/` is not in git.

## 8. Release a version

1. Raise `version` in `package.json` and `package-lock.json`: `npm version 0.9.1 --no-git-tag-version`. Commit and push it.
2. Tag that commit and push the tag:

   ```sh
   git tag v0.9.1
   git push origin v0.9.1
   ```

GitHub then runs the tests, builds the Windows, Mac and Linux files, installs them on fresh computers, gives Ishara commands there ([try-installed.js](../scripts/try-installed.js)) and publishes them with `SHA256SUMS` ([downloads.yml](../.github/workflows/downloads.yml)). It stops if a test fails or the tag differs from the version. From then on the install commands give people this version, and installed copies tell people about it within a day.

After publishing, fresh Windows, Mac and Linux computers at GitHub install the release with the commands from the README, open it, update it and check that an older copy is told about it ([try-install.yml](../.github/workflows/try-install.yml)). Look there for a red cross before you tell people about a version.

To build without publishing, run the **Release** workflow by hand under **Actions**, or push a branch named `try/...`.

**In a fork,** put your own `owner/name` in `releases` in `app/updates.js` and in `install.ps1` and `install.sh`. Otherwise your copies look for updates here.

### Make the icon files

`assets/icon.svg` is the source. Nothing is added to the repository: install the two tools in a scratch folder, then write the files.

```sh
npm i sharp png-to-ico          # in a scratch folder, not in this repo
node -e 'const s=require("sharp"),f=require("fs"),i=require("png-to-ico");const v=f.readFileSync("assets/icon.svg"),p=n=>s(v,{density:n*1.125}).resize(n,n).png().toBuffer();(async()=>{f.writeFileSync("assets/icon.png",await p(1024));f.writeFileSync("assets/tray.png",await p(36));f.writeFileSync("assets/icon.ico",await i(await Promise.all([16,24,32,48,64,128,256].map(p))))})()'
```

Run the `node -e` line from the repository root with `NODE_PATH` pointing at the scratch folder’s `node_modules`.
