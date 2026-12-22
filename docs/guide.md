# Using Ishara

[বাংলা](guide.bn.md) · Step by step: [Windows](install.md) · [Mac](install-mac.md) · [Linux](linux.md) · [How it works](how-it-works.md)

## Install

**With one command.** On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.ps1 | iex
```

On a Mac with Apple silicon or Linux, in a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
```

It checks the download before it installs anything. Run it again to update.

**From a download.** Get the file from [Releases](https://github.com/Shahreyar46/ishara/releases/latest).

| System               | File                          | First start                                                                     |
| -------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| Windows              | `Ishara-…-Setup.exe`          | Windows warns about an unknown publisher. Choose **More info → Run anyway**     |
| macOS, Apple silicon | `Ishara-…-mac-arm64.dmg`      | Open it once, then go to **System Settings → Privacy & Security → Open Anyway** |
| Linux                | `Ishara-…-linux-x64.AppImage` | Make it executable, then run it                                                 |

The files are not signed yet, which is why the warnings appear. Compare the file with `SHA256SUMS` next to it if you want to be sure.

**From source.** Install [Node.js 24](https://nodejs.org), then:

```sh
git clone https://github.com/Shahreyar46/ishara.git
cd ishara
npm ci
npm start
```

For speech recognition on your computer, run `npm run voice` once on Windows. On a Mac run `npm run whisper`, which needs Git, CMake and a C++ compiler. Downloads include it.

## First start

Setup takes you through five steps. You can skip any of them.

1. **Microphone**, if you want to talk.
2. **Voice test.**
3. **Your AI.** See the next section.
4. **Access.** macOS asks for Screen Recording and Accessibility. Windows asks for nothing.
5. **Shortcut.** Ctrl + Space unless another app uses it. It opens and hides Ishara.

## Which AI should I choose?

| You have                                                        | Choose                                                               | Cost                                                         |
| --------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------ |
| ChatGPT plan                                                    | **Use ChatGPT**, then sign in. On Linux, install the Codex CLI first | Counts toward your plan                                      |
| Claude plan                                                     | **Use Claude**. Needs Claude Code, described below                   | Counts toward your plan                                      |
| A fast computer, and you want full privacy                      | **Keep it on this PC**                                               | Free, 1.9 GB download                                        |
| A Google, OpenAI, Anthropic, OpenRouter, Vercel or DeepSeek key | **Use an API key**                                                   | Paid to that company. Google has a free tier with low limits |

With a free Google key, pick **Gemini 3.1 Flash Lite** if Gemini 4 Neon says you reached your limit.

## Open and close it

- **Open:** click Ishara in the taskbar or the Dock, or on the desktop if you turned that on in Settings. Its window opens, where you type, talk and see what it is doing. **Ctrl + Space** opens the small bar instead.
- **Close:** press **Quit Ishara** in the window. If Ishara is shown in the taskbar only, the X quits it too. Otherwise the X leaves it running in the tray.

## Ask for something

Type in the window, or press the shortcut. For voice, press the microphone.

| Say or type                                        | What happens                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| `scroll down`, `open Calculator`, `press ctrl+t`   | Happens at once, without an AI                                       |
| `open Slack`, `open example.com`, `click Save`     | Any installed app, website or button by its name, also without an AI |
| `Where do I turn on captions?`                     | Marks the place on your screen                                       |
| `Type "Hello" in the search box, then press Enter` | Your AI works it out step by step                                    |

Short, clear requests work best. Start with things that are safe to get wrong.

You can also hold the shortcut, speak, and let go. A quick press opens the bar to type in. Turn this off in Settings → Shortcut.

**Speaking Bangla, Hindi or another language?** The speech model on your computer is small and often gets these wrong. Choose Settings → Voice → Google. Your voice then goes to Google with your own key.

**No Bangla voice on your computer?** Windows often has none, so Bangla answers stay silent. Turn on Settings → Voice → Speak Bangla with Google. It is off by default. With your own Google key, only the words of each short Bangla answer go to Google, which says them in a man's voice. Your screen and English answers never go. If Google can't be reached, Ishara stays quiet.

### Work in your own Chrome, with your sign-ins

Ishara's own browser isn't signed in anywhere. To let it use your accounts, add its extension to Chrome once:

1. Open Ishara → **Settings → More** and turn on **Work in my own Chrome**.
2. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
3. Press **Load unpacked**. Paste the folder address that Ishara shows, then press **Select Folder**.
4. Ishara now says **Chrome is connected**.

Then ask, for example, "go to my orders on this shop and tell me what I bought". It works in a tab group called **Ishara**. The tab comes to the front when the work starts, and a green pointer shows each click. While it works, Chrome shows a "started debugging" bar; **Cancel** there stops Ishara.

It can't touch tabs it didn't open. It never types passwords, and it still asks before sending, buying or deleting.

### It knows your computer

| Say                                            | What happens                                                                                   |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Go to Freemius and tell me today's sales`     | Opens it in the browser profile where you use it. If that one is signed out, it tries the next |
| `Email Sam that the meeting is at 11 tomorrow` | Fills in the subject and text in your Gmail and looks up the name                              |
| `Play my newest video`                         | Searches every folder and opens it                                                             |
| `What can I clear from drive C?`               | Lists what fills the disk. It always asks before it removes anything                           |
| `Tidy my downloads`                            | Sorts the files into folders. Say "put them back" to undo                                      |
| `What is 125 + 375?`                           | Answers at once, without an AI                                                                 |
| `Use Claude Code to …`                         | Hands the job to your own Claude Code. The first time, press Enter there to trust the folder   |

- Once something worked in an app, Ishara remembers the way and is faster the next time. It keeps names of buttons and keys, never what you typed.
- Check the name before a mail goes out. If two people share a name, say the full one.
- With Claude or ChatGPT on your own plan, the names of the buttons on screen go to your AI with each picture, so it can click by name without another look. Turn this off in **Settings → More → Share button names**. With any other AI it is off until you turn it on.
- Turn all of this off in **Settings → More → Know this computer**. Say "forget everything you remember" to clear what it learned.

### Keep working while it works

For anything on a website, Ishara uses a browser of its own, without your mouse. The page comes to the front when the work starts, and a green pointer shows each click. Go to another window if you like; it isn't pulled back and the work goes on. To keep it out of sight, turn off **Settings → More → Show me the page while it works**.

- Its sign-ins are separate from your browser. To use an account, say "show me the page" and sign in there once. Ishara never types passwords.
- Clear it, or turn it off, in **Settings → More**.
- Apps such as Paint, Word or Calculator have only one mouse to share. There Ishara waits while you use yours, and goes on when it has been still for a moment.

### Your team

Hire an employee for work you do often. Open Ishara's window and find **Team**.

1. Press **Hire an employee**. Give a role, such as Designer, and say what they do in a sentence or two. Twelve examples are there to start from. A name is optional.
2. Choose the AI they work with: the same as Ishara, ChatGPT, or Claude. One can use Claude while another uses ChatGPT.
3. Start a request with the name: _"Rina, how were sales today?"_

| Say or press                                                        | What happens                    |
| ------------------------------------------------------------------- | ------------------------------- |
| "Hire Rina: checks my sales page"                                   | Adds Rina                       |
| "Rina, remember prices are in taka"                                 | Only Rina remembers it          |
| "Rina, every day at 10 am check the sales page"                     | Repeats every day               |
| "Rina, add up the orders, then give it to Karim for a short report" | Karim goes on when Rina is done |
| **Run now**, **Pause**, **Remove**                                  | For each planned task           |

- Work on websites goes on at the same time: up to three employees, each in a browser tab of their own, while you keep your mouse. This needs a ChatGPT or Claude plan. Press **Stop** under one of them to end only that work.
- Work in programs, such as the WhatsApp app, needs the one screen and mouse, so it takes turns.
- You don't have to say a name. “Any new messages on LinkedIn?” goes to the employee whose role or job names LinkedIn. When two fit equally, or nobody does, Ishara does it itself.
- A planned task keeps its whole report: open **Read the whole report** on its card. On Windows, **Send to my WhatsApp** also sends each report to your own number. You enter the number once, it stays on this computer, and no AI chooses the chat. Ishara sends only after the text reads back correctly from that chat, and waits until you leave the mouse for 20 seconds.
- If Ishara closes in the middle, the work you gave an employee goes on by itself when it opens again within an hour. It may ask before it sends something then.
- Messages and mail end with "Sent from Ishara agent". Turn this off in **Settings → More**.
- Give each a role, such as Designer, Developer, HR or CTO, or any role you type. You can call them by it: _"Designer, look at my home page"_.
- Press **Make head** on one of them. Then say _"Team, how were sales this week, and what came in by mail?"_ The head splits the work, checks every report, asks once more if something is missing, and gives you one result. Up to 5 parts at a time.
- A planned task starts while Ishara is open and you haven't used the computer for 20 seconds. If it is far too late, it is marked as missed instead.
- Each task shows its last result and how the last runs went. After three failures in a row it stops and waits for you.
- Work you just asked for follows **Ask before**, also for the employees who do a part of it.
- While you are away, it still asks before it sends, pays or deletes, also when **Ask before** is off. It waits up to 30 minutes for your answer.

### Three modes

Change them in **Settings → Mode**.

- **Do it** does what you ask.
- **Preview** lists the steps and does nothing.
- **Guide** explains and draws on the screen. You do the clicking.

### Stay in charge

- Ctrl + D (Command + D on a Mac) turns the microphone on and off while the bar is open.
- Change your mind while it works: type or say the correction.
- Say "clear the drawings" to remove marks from the screen.
- Use your mouse or keyboard while Ishara works in an app, and it waits. It goes on by itself a moment after you let go.
- **Stop** ends it for good. So does Esc, except while Ishara uses its own browser, because Esc is yours then.
- It asks before it sends, buys, deletes, moves or records. Change this in **Settings → Ask before**. With **Never**, a misheard request could send or delete something without a question.
- Say "close Calculator" to close an app (Windows).

## Use your Claude plan

Ishara can think with Claude, through the Claude Code program on your computer. Anthropic doesn't let other apps offer a Claude sign-in, so you sign in inside Claude Code yourself. Ishara starts that program unchanged and never sees your password or your sign-in.

1. Install [Claude Code](https://code.claude.com/docs/en/setup), start `claude` in a terminal and sign in once.
2. In Ishara, open **Settings → Your AI → Switch → Claude** and press **Continue**.
3. Choose a model if you like. **Claude Sonnet** is quick and careful. **Haiku** uses the least of your plan and makes more mistakes. **Opus** is for long tasks.

Your plan's normal limits apply. Anthropic writes its rules for personal use, and can change them. If a company pays for the plan, ask whether you may use it this way.

### Or let Claude use Ishara

This is for people who already work in Claude and want it to reach the desktop.

**With the Claude desktop app**

1. In Ishara, open **Settings → More → Other agents** and turn on **Let other agents use Ishara**.
2. Press **Connect** next to **Claude app**. Only Ishara's own entry is added, and a copy of the old settings is kept.
3. Quit the Claude app completely and open it again.
4. Keep Ishara open and ask Claude: _"Use Ishara to open Calculator and work out 18% of 2,450."_

**With Claude Code**

1. Install [Claude Code](https://code.claude.com/docs) and sign in.
2. In Ishara, open **Settings → More → Other agents** and turn it on.
3. Copy the command for Claude Code shown there, paste it into a terminal and press Enter. Codex and Cursor have their own.
4. Keep Ishara open. Start `claude` and ask: _"Use Ishara to open Calculator and work out 18% of 2,450."_

Claude Code can list your open windows, switch between them on Windows, look, and act. Private windows are left out of the list. Your usual questions and Esc apply.

Windows and macOS only.

## Privacy

- **Settings → More → What your AI sees** starts at _Only the window in front_. Everything else is black in the picture.
- Windows named like a password manager, bank or credentials file are always hidden. Add your own words there, one per line. The check uses names, so it can miss one.
- On Linux the AI gets the whole screen.
- Ishara reads your browsers' history to learn which profile you use for a site. It keeps site names and counts in memory on this computer. When you name a site, your AI gets its address and that profile's name and email, nothing about other sites.

## More settings

| Setting                                 | What it does                                                                                                                                                                                                                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Voice → Who turns your voice into text  | This computer, or Google. Choose Google for Bangla and other languages the computer hears badly. Your speech then goes to Google and needs a Google key                                                                                                                      |
| Voice → Speak Bangla with Google        | Off by default. Needs a Google key. Sends only the words of a Bangla answer to Google to be spoken, when this computer has no Bangla voice                                                                                                                                   |
| More → Use its own browser for websites | Leaves your mouse free for everything on the web                                                                                                                                                                                                                             |
| More → Show me the page while it works  | Brings the page to the front and shows where it clicks                                                                                                                                                                                                                       |
| Voice → Only when I say "Ishara"        | Ignores speech that doesn't start with its name                                                                                                                                                                                                                              |
| More → Memory                           | Say "Remember that I use Chrome". Reset it here                                                                                                                                                                                                                              |
| Your AI → Ask me after                  | Asks before going over a number of requests a day                                                                                                                                                                                                                            |
| More → Leave my mouse alone             | Presses buttons without moving your mouse, when an app allows it                                                                                                                                                                                                             |
| More → Menus in                         | বাংলা or English                                                                                                                                                                                                                                                             |
| More → Action speed                     | Careful moves the mouse slowly enough to follow                                                                                                                                                                                                                              |
| More → Instructions                     | Your wishes for every request                                                                                                                                                                                                                                                |
| More → Notes for one app                | `Chrome: open links in a new tab`, sent only while that app is in front                                                                                                                                                                                                      |
| Skills                                  | A folder with `SKILL.md` (name, description, optional `apps`, then instructions), the same shape as Claude's skills. **New skill** writes one; **Upload a skill** takes a `.md` or a `.zip` with `SKILL.md`, as Claude does. Paint, Clipchamp and Photoshop come with Ishara |
| More → Speak replies                    | Reads answers aloud with a man's voice on your computer                                                                                                                                                                                                                      |
| More → What you can say                 | All the instant commands                                                                                                                                                                                                                                                     |

## When something goes wrong

| You see                            | Try this                                                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| _Paused. You took over._           | The mouse moved or a key was pressed. Let go and choose **Carry on**                                             |
| _You've reached your Google limit_ | Wait a minute, or switch to Gemini 3.1 Flash Lite                                                                |
| _A private window is in front_     | Bring another window to the front                                                                                |
| The AI says the screen is black    | The window in front is hidden for privacy, or no window is open                                                  |
| Voice can't start                  | In a source copy, run `npm run voice` on Windows or `npm run whisper` on a Mac, then start Ishara again. Or type |
