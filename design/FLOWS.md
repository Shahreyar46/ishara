# Every step

What people do, what Ishara does and what happens when it goes wrong. Names like `mic` match the pictures in [SCREENS.md](SCREENS.md), and open directly in the prototype: `prototype.html#mic`.

Every screen must appear here. `npm run check` looks for it.

## Setup in six steps

One window for the whole of setup. A picture across the top, a line of six dashes with the current one filled, “Step 3 of 6”, a heading, one sentence, the step’s choices, and a footer with **Back** on the left, a quiet **Skip** and the one main button on the right. Nothing is sent or installed until a choice on a step says so.

```mermaid
flowchart LR
  onboard-1 --> onboard-2 --> onboard-3 --> onboard-4 --> onboard-5 --> onboard-6
  onboard-4 -. "Not now, or a refusal" .-> onboard-4-off -.-> onboard-5
  onboard-4-off -. "Turn on" .-> onboard-4
```

| Step | Heading                 | Main button                                             | Skip does                                                                               | Screens                      |
| ---- | ----------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------- |
| 1    | Welcome to Ishara       | **Set up Ishara**                                       | There is none. **Back** isn’t shown either                                              | `onboard-1`                  |
| 2    | Choose your AI          | **Next**                                                | Carries on with no AI. The bar then says “Choose an AI to start” and opens this step    | `onboard-2`                  |
| 3    | Set up your voice       | **Next**                                                | Turns voice control off and carries on. Every later step says “type” instead of “say”   | `onboard-3`                  |
| 4    | Allow what Ishara needs | **Turn on access**, then **Next** once all three are on | **Not now** goes to `onboard-4-off`. It never skips quietly and never turns anything on | `onboard-4`, `onboard-4-off` |
| 5    | Try your first request  | **Try it**                                              | Goes straight to step 6. Nothing on the computer changes                                | `onboard-5`                  |
| 6    | Ishara is ready         | **Start using Ishara**                                  | There is none                                                                           | `onboard-6`                  |

| Person                              | Ishara                                                                                                                                                     | Screen          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Presses **Set up Ishara**           | Moves to step 2 and fills the first dash. The picture across the top changes with each step and gets lighter, from night towards day                       | `onboard-2`     |
| Chooses a way and presses **Next**  | Opens that way’s own steps inside the same window: sign in (`chatgpt`), download (`local`), key (`key`) or server (`server`). Their failures are unchanged | `onboard-2`     |
| Changes the talk key                | Opens the same capture as Settings, and shows the new keys on the row                                                                                      | `onboard-3`     |
| Picks Google for hearing            | Says the sound goes to Google and asks for a Google key before moving on                                                                                   | `onboard-3`     |
| Turns voice control off             | The other three rows disappear. Nothing is lost if they turn it back on                                                                                    | `onboard-3`     |
| Presses **Turn on access**          | Asks for each permission in turn, as in step 4 of the older flow (`access`, `mic-prompt`). A refusal ends on `onboard-4-off`, not on a dead end            | `onboard-4`     |
| Presses **Not now**, or refuses one | Shows what stops working in amber, keeps what is on, and offers **Turn on** on each row and **Next**                                                       | `onboard-4-off` |
| Presses **Try it**                  | The window steps aside and the request runs on the real desktop (`practice-1`). Coming back lands on step 6                                                | `onboard-5`     |
| Presses **Back** on any step        | Goes to the step before. Choices already made are kept                                                                                                     | `onboard-3`     |
| Closes the window                   | Keeps what is done. Opening Ishara again returns to the same step                                                                                          | `onboard-1`     |

Motion: the bars in step 3 rise and fall to show Ishara is listening, and in step 5 the pointer glides to the button it will press. With Reduce Motion on, both are still. The first five steps use the same frame, so only what changes moves.

## Setup

```mermaid
flowchart LR
  welcome --> mic --> voice-try --> voice-heard --> ai --> access --> shortcut --> practice --> ready
  mic -. "Don’t Allow" .-> off-mic -. fixed .-> voice-try
  mic -. "Continue without voice" .-> ai
  ai -. "sign-in closed" .-> off-signin -.-> ai
  access -. "Not now" .-> off-access -.-> shortcut
  ready -. "something off" .-> off-ready
```

Windows has no `access` step. Linux has one system dialog there. Each step can be revisited with the back button, and closing the window keeps what’s done. Opening Ishara again returns to the same step.

### 1. Welcome

| Person                          | Ishara                                                             | Screen                   |
| ------------------------------- | ------------------------------------------------------------------ | ------------------------ |
| Opens Ishara for the first time | Plays three requests in the bar, so the idea lands without reading | `welcome`, `win-welcome` |
| Presses **Set up Ishara**       | Goes to the microphone                                             |                          |

Nothing is asked for, installed or sent on this screen.

### 2. Voice

| Person              | Ishara                                                                        | Screen           |
| ------------------- | ----------------------------------------------------------------------------- | ---------------- |
| Sees the microphone | The large microphone and the main button do the same thing                    | `mic`, `win-mic` |
| Presses it          | macOS asks. Windows doesn’t, so listening starts at once                      | `mic-prompt`     |
| Chooses **Allow**   | Starts listening and asks for “Scroll down”                                   | `voice-try`      |
| Says it             | Scrolls the list, says the speech never left the computer, shows **Continue** | `voice-heard`    |

| If                                                         | Then                                                                                              | Screen                        |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------- |
| They press **Don’t Allow**                                 | macOS won’t ask twice. Ishara says so and opens the exact page                                    | `off-mic`, `off-mic-settings` |
| They turn it on there                                      | Ishara notices within a second and continues by itself                                            | `voice-try`                   |
| They choose **Continue without voice** or **Type instead** | Setup carries on, and every later step says “type” instead of “say”                               | `ai`                          |
| They’re on Linux                                           | Ishara says voice needs a guide for now, and offers typing                                        | `linux-voice`                 |
| Nothing is heard for 8 seconds                             | The sentence under the heading suggests checking the right microphone is selected. **Skip** stays | `voice-try`                   |

### 3. Choose your AI

Four ways in. All of them end with a model already chosen. People can press back and pick another at any time without losing the first one.

| Person  | Ishara                                                                                                                                                                                                        | Screen         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Arrives | One large choice and three smaller ones. Each says if it’s ready: “Codex is installed”, “1.9 GB download”, “Needs a key”. If the recommended one isn’t ready and another is, the badge moves to the ready one | `ai`, `win-ai` |

**ChatGPT**

| Person                                   | Ishara                                                        | Screen         |
| ---------------------------------------- | ------------------------------------------------------------- | -------------- |
| Chooses it                               | Installs OpenAI’s connector, then opens the browser           | `chatgpt`      |
| Approves in the browser                  | Comes back to the front, picks the best model on their plan   | `chatgpt-done` |
| Closes the browser tab or presses Cancel | Says nothing changed. **Try again** or **Choose another way** | `off-signin`   |

**On this computer**

| Person                 | Ishara                                             | Screen          |
| ---------------------- | -------------------------------------------------- | --------------- |
| Chooses it             | Checks memory and storage before offering anything | `local`         |
| Presses **Download**   | Shows real progress and lets setup continue        | `local-getting` |
| Loses the connection   | Keeps what’s there. **Resume**                     | `local-stopped` |
| Has too little storage | Says how much to free. **Check again**             | `local-space`   |

**API key**

| Person                                       | Ishara                                                                      | Screen           |
| -------------------------------------------- | --------------------------------------------------------------------------- | ---------------- |
| Chooses it                                   | Names the services it works with, and says where the key is kept            | `key`            |
| Pastes a Google key                          | Recognizes it, selects Gemini 4 Live and says the voice goes to Google      | `key-google`     |
| Pastes another key                           | Recognizes it and selects the default for that service                      | `key-openrouter` |
| Pastes a key that could be from two services | Asks which one. One click                                                   | `key-which`      |
| Pastes something else                        | Lists the services again                                                    | `key-unknown`    |
| Presses **Continue**                         | Encrypts the key, makes one small request to prove it works, then continues | `access`         |

If the computer can’t encrypt, Ishara doesn’t save the key. It says it will ask again next time.

**Your own server**

| Person                             | Ishara                                                                                           | Screen        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------ | ------------- |
| Chooses it                         | Asks for an address, and a key if there is one                                                   | `server`      |
| Presses **Connect**                | Lists the models, sends each likely one a small test picture, and grays out those that can’t see | `server-done` |
| Uses an address without encryption | Allowed for home networks, with an amber note. Refused for addresses on the internet             | `server-done` |
| Gets no answer                     | Lists what to check. **Try again**                                                               | `server-none` |

### 4. Let it help on screen

macOS and Linux only.

| Person                                | Ishara                                                   | Screen        |
| ------------------------------------- | -------------------------------------------------------- | ------------- |
| Arrives                               | Two rows. The whole row opens the right page             | `access`      |
| Presses either row or the main button | Opens System Settings with a tile floating below it      | `access-drag` |
| Drags the tile into the list          | Notices, moves to the second list, then returns to setup | `access-done` |
| Is on Linux                           | One “Share your screen” dialog covers both               | `linux-share` |
| Presses **Not now**                   | Says what won’t work. **Continue for now**               | `off-access`  |

macOS may need Ishara to restart after seeing the screen is allowed. Ishara restarts itself and comes back to this step.

### 5. Shortcut

| Person                              | Ishara                                                      | Screen                                      |
| ----------------------------------- | ----------------------------------------------------------- | ------------------------------------------- |
| Presses both keys                   | The keys move, and the bar drops in where it will always be | `shortcut`, `shortcut-done`, `win-shortcut` |
| Can’t, because another app has them | Offers another shortcut, already checked to be free         | `settings-shortcut-taken`                   |

### 6. Practice

Three short tasks on the person’s own desktop, so they finish with something done.

| Task                             | What it teaches          | Screens                                         |
| -------------------------------- | ------------------------ | ----------------------------------------------- |
| “Turn on dark mode”              | It can do things for you | `practice-1`, `practice-1-done`, `win-practice` |
| “How do I make text bigger?”     | It can show you instead  | `practice-2`                                    |
| “Put my screenshots in a folder” | It checks with you first | `practice-3`, `practice-3-done`                 |

Each task can be skipped. If there are no screenshots on the desktop, task 3 makes a folder called “Practice” and asks before removing it. If a permission is off, the task stops to offer it, then carries on from the same place: `off-task`.

### 7. Ready

| Person            | Ishara                                                          | Screen      |
| ----------------- | --------------------------------------------------------------- | ----------- |
| Arrives           | Daylight. Lists what’s on, and offers to open at login          | `ready`     |
| Skipped something | Shows it in amber with **Turn on**. The main button still works | `off-ready` |

## Every day

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Listening: microphone or shortcut
  Idle --> Working: type and press Return
  Listening --> Working: you stop talking
  Listening --> Idle: nothing heard
  Working --> Asking: the next action could cost something
  Asking --> Working: Allow
  Asking --> Idle: no, or 24 seconds
  Working --> Paused: you move the mouse
  Paused --> Working: Carry on
  Working --> Reply
  Working --> Done
  Reply --> Listening: follow-up
  Done --> Idle: 2 seconds
```

Stop works from every state and goes straight to Idle.

### The bar

| State             | Starts when                                      | Ends when                         | Screen                  |
| ----------------- | ------------------------------------------------ | --------------------------------- | ----------------------- |
| Idle              | The shortcut, the tray or the Dock icon opens it | The shortcut or Escape hides it   | `bar`                   |
| Typing            | Someone points at it or types                    | They press Return or Escape       | `bar-typing`            |
| Listening         | The microphone is pressed                        | They stop talking for a moment    | `bar-listening`         |
| Didn’t catch that | Nothing useful was heard                         | They press the microphone or type | `bar-missed`            |
| Working           | There’s something to do                          | It finishes, asks or is stopped   | `bar-working`           |
| Paused            | The person moves the mouse or types              | **Carry on** or Stop              | `bar-paused`            |
| Recording         | They asked to record                             | Time’s up or Stop                 | `bar-recording`         |
| Done              | It worked and there’s nothing to say             | After 2 seconds                   | `bar-done`              |
| Reply             | There’s an answer                                | They ask again or hide it         | `bar-reply`, `bar-long` |

### Asking first

| Action                              | Asks by default                                 | What the question shows                  | Screen                                    |
| ----------------------------------- | ----------------------------------------------- | ---------------------------------------- | ----------------------------------------- |
| Open, scroll, find, read, point     | No                                              |                                          |                                           |
| Click and type along the way        | No                                              |                                          |                                           |
| Move or rename files                | Yes                                             | How many, and where they go              | `practice-3`                              |
| Delete anything                     | Yes, by voice only with the talk key held       | What, and whether it can be undone       | `ask-delete`                              |
| Send, post or share                 | Yes                                             | To whom, and the exact words             | `ask-send`, `ask-click`, `ask-send-voice` |
| Pay, order or book                  | Yes, and not by voice                           | The amount first, then who and from what | `ask-pay`                                 |
| Record the screen                   | Yes                                             | How long, and that there’s no sound      | `ask-record`                              |
| Type words for someone else to read | Yes, or always with “Every click and keystroke” | The exact words and where                | `ask-type`                                |

| Answer                                 | Then                                                         | Screen          |
| -------------------------------------- | ------------------------------------------------------------ | --------------- |
| **Allow**, by click, keyboard or voice | Does it, then checks that it worked                          | `bar-working`   |
| The other button                       | Stops, keeps the work and offers it again                    | `ask-cancelled` |
| Nothing for 24 seconds                 | Cancels, says nothing was sent                               | `ask-timeout`   |
| Moving the mouse somewhere else        | Nothing. The question stays until it’s answered or times out |                 |

With voice on, Ishara reads the question aloud in the language of the request. A short yes (“Allow”, “Yes”, “হ্যাঁ”, “করো”) counts only when it’s the whole sentence and it was said after the question appeared. Paying needs a click or a key, because a video playing on the computer could say it too. A message Ishara sends itself, and deleting, take a spoken yes only while the talk key is held: `ask-send-voice`. Saying no (“No”, “না”, “বাতিল”) always works.

### Marks on the screen

| Mark                 | Used for                     | Screen         |
| -------------------- | ---------------------------- | -------------- |
| Pointer with a label | One button or place          | `mark-label`   |
| Box                  | An area, several rows        | `mark-box`     |
| Underline            | A word or number             | `mark-line`    |
| Numbers              | Choosing by voice: “Click 7” | `mark-numbers` |

Marks disappear when the window under them moves, when the next request starts or on Stop. They never take clicks.

### Menus

| Where           | Opens with                         | Screen         |
| --------------- | ---------------------------------- | -------------- |
| Mac menu bar    | Click                              | `menu-mac`     |
| Mac Dock        | Right-click. Drawn by macOS        | `menu-dock`    |
| Windows tray    | Right-click. A click opens the bar | `menu-tray`    |
| Windows taskbar | Right-click                        | `menu-taskbar` |

The menu shows only what works now. While Ishara is busy, **Stop** is first: `menu-working`. If something is off, the fix is first: `menu-mic-off`.

## Settings

```mermaid
flowchart LR
  settings --> settings-ai --> settings-switch
  settings --> settings-voice --> settings-language
  settings --> settings-theme
  settings --> settings-ask
  settings --> settings-access
  settings --> settings-shortcut --> settings-shortcut-record
  settings --> settings-more --> settings-commands
  settings-more --> settings-instructions
  settings-more --> settings-updates
  settings-more --> settings-menus-translating --> settings-menus-failed
```

Settings opens inside the bar, one page at a time. Changes apply at once, so there’s no Save, except for instructions.

| Page             | Contains                                                                                                                                                                                                                                                                | Screen                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Settings         | Nine rows, each with its current value                                                                                                                                                                                                                                  | `settings`, `win-settings`                                                 |
| Your AI          | The account, the model, speed on ChatGPT plans, live conversation where it exists                                                                                                                                                                                       | `settings-ai`, `settings-ai-google`                                        |
| Switch AI        | The same four ways as setup. The old one stays until the new one works                                                                                                                                                                                                  | `settings-switch`                                                          |
| Voice            | On or off, language, listen when opened, and Speak Bangla with Google (`googleVoice`, off; sends only the answer text to Google, needs a Google key; with no key the switch opens Switch AI)                                                                            | `settings-voice`                                                           |
| Language         | Automatic, recent ones, search                                                                                                                                                                                                                                          | `settings-language`                                                        |
| Look             | Five palettes with a swatch each. Every window, the bar and the marks change at once                                                                                                                                                                                    | `settings-theme`                                                           |
| Ask before       | Only when it matters, every click and keystroke, never                                                                                                                                                                                                                  | `settings-ask`, `settings-ask-never`                                       |
| Access           | Each permission, and one test for all of them                                                                                                                                                                                                                           | `settings-access`                                                          |
| Shortcut         | The keys. Press new ones to change them                                                                                                                                                                                                                                 | `settings-shortcut`, `settings-shortcut-record`, `settings-shortcut-taken` |
| More             | Phrases, instructions, mouse sensitivity, updates, setup                                                                                                                                                                                                                | `settings-more`                                                            |
| What you can say | Commands that skip the AI                                                                                                                                                                                                                                               | `settings-commands`                                                        |
| Instructions     | Text sent with every request                                                                                                                                                                                                                                            | `settings-instructions`                                                    |
| Updates          | Version and last check                                                                                                                                                                                                                                                  | `settings-updates`                                                         |
| Menus in         | Changing it puts the team into the same language: the person's AI translates names, jobs, tasks and reports, and remembers them so switching back is instant. Progress and Stop show above the team. If the AI fails, the finished ones stay translated, with Try again | `settings-menus-translating`, `settings-menus-failed`                      |

## Home and team

The window that opens from the menu or the Dock. It shows who’s on the team, what Ishara is doing and how long each step took. Nothing here is new to learn: the field and the mode choice are the bar’s.

| Person                                                                  | Ishara                                                                                                                                                                                                                                                                                                                                                | Screen                                              |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Presses the sliders button on the bar, or **Settings** in the Home rail | Opens Settings inside the Home window. The sections are a list (Your AI, Voice, Ask before, Access, Skills, Look, Shortcut, General, More), each with its current value; the controls for the chosen one are beside it. Quick switches live under General. The dropdown settings screens below are the earlier look and stay until the app moves over | `home-settings`, `home-settings-voice`              |
| Opens **Settings → Skills**                                             | Each skill with its switch: the ones that come with Ishara and the ones the person added. **New skill** writes one; **Upload a skill** takes a SKILL.md, a .md file or a .zip as Claude does, and keeps only SKILL.md. An upload without SKILL.md adds nothing and the page says why                                                                  | `home-settings-skills`, `home-settings-skills-fail` |
| Opens Ishara from the menu                                              | Shows the team on the left, the last request with each step ticked and timed, and the field to ask                                                                                                                                                                                                                                                    | `home`                                              |
| Presses **Send**, or says a request                                     | Steps appear as they finish: tick, “3/4”, what was done, seconds. The bar says the live step in larger words. Stop replaces the microphone                                                                                                                                                                                                            | `home-working`                                      |
| Presses **Esc**                                                         | Stops at once. “Esc stops it” is always shown beside the mode choice                                                                                                                                                                                                                                                                                  | `home-working`                                      |
| Picks someone in the list                                               | Shows their latest report, the steps and times, and a field already addressed to them                                                                                                                                                                                                                                                                 | `home-report`                                       |
| Chooses **Show only** or **Answer only**                                | Ishara points or answers and never clicks                                                                                                                                                                                                                                                                                                             | `home`                                              |

Every result ends with “All N steps done” and the whole time, so speed is always visible. **Send** is the only main button on the screen. **Hire** and the mode choice are quiet.

Tab order: sections, team list, mode choice, field, microphone or Stop, Send. “Show only” is the same as Preview in Settings.

### Where Ishara clicks

| Person          | Ishara                                                                                                                                                       | Screen      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| Watches a click | A 28 px ring in `accent` appears at the click point, grows to 44 and fades in 400 ms. While typing, it stays as a soft glow on the field until the step ends | `mark-ring` |

The ring never takes a click and isn’t drawn in Show only or Answer only, which draw their own marks.

### Ishara on the desktop

Off at first. The Ask bar, the tray icon and the shortcut already open Ishara, and the bar shows its work, so the mark is only for people who turn on **Show Ishara on the desktop** in Settings or the tray menu.

| Person                                                             | Ishara                                                                                                              | Screen         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | -------------- |
| Looks at the right edge of a screen                                | The mark floats there and shows the state: bars move while listening, it turns while working, amber asks            | `desktop-mark` |
| Clicks the mark                                                    | Opens the bar, as the tray icon does                                                                                | `desktop-mark` |
| Right-clicks the mark                                              | Opens Ishara’s menu beside it                                                                                       | `desktop-mark` |
| Turns off **Show Ishara on the desktop** in Settings               | The mark goes away at once. Windows and macOS only                                                                  | `desktop-mark` |
| Drags the mark                                                     | It follows, stays whole on a screen and keeps that place next time. A move under 5 px is a click                    | `desktop-mark` |
| Points at the mark and presses its ×                               | The mark goes away, as with the Settings switch. A note says once that it comes back from the tray menu or Settings | `desktop-mark` |
| Chooses **Show Ishara on the desktop** in the tray or taskbar menu | The mark comes back where it was. The same item reads **Hide Ishara from the desktop** while it shows               | `desktop-mark` |
| Watches Ishara click                                               | The mark’s arrow presses once for each real click. Not with Reduce Motion                                           | `desktop-mark` |

### The mark

| Person                                          | Ishara                                                                                                                                                         | Screen |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Sees the icon in the Dock, taskbar, tray or bar | The same mark at every size. In the bar it shows the state: arcs pulse while listening, sweep while working, become a tick when done, and two bars when paused | `icon` |

## When something is off

Each of these says what happened, what still works and the next step. None of them uses an error code.

| What happened                       | Way back                                      | Screen           |
| ----------------------------------- | --------------------------------------------- | ---------------- |
| The microphone was turned off later | **Turn on** opens the page. Typing works      | `off-mic-later`  |
| No internet                         | Quick commands work. **Try again**            | `off-offline`    |
| The service refused the key         | **Paste a new key**                           | `off-key`        |
| The plan’s limit was reached        | **Use another AI**                            | `off-limit`      |
| ChatGPT signed them out             | **Sign in**                                   | `off-signed-out` |
| Their server stopped answering      | **Try again** or **Use another AI**           | `off-server`     |
| A click changed nothing             | Stops rather than click twice. **Look again** | `off-unsure`     |
| Windows protects the window         | They do one step, then **Carry on**           | `off-protected`  |

After any of these, the original request is kept, so nobody has to say it again.

## Updates

| Step                                                        | Ishara                                                                                                                                       | Screen           |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| They open the bar after setup, or after updating from 0.8.0 | Says that it checks GitHub once a day, before the first check. **Keep on** or **Turn off**. Not answered: no checks, and it asks again later | `update-daily`   |
| There’s a new version                                       | Downloads it quietly. Shown only if they asked to check                                                                                      | `update-getting` |
| It’s ready                                                  | **Restart** or **Later**. Never restarts by itself                                                                                           | `update-ready`   |
| They choose Later                                           | Installs it the next time Ishara quits                                                                                                       |                  |
