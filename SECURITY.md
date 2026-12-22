# Security and privacy

Ishara can see your screen and use your mouse and keyboard. Treat it with care.

## What leaves your computer

- **Pictures** of your screen go to the AI you chose, when you ask for something. With a live model they go while it listens. By default only the window in front is visible. On Linux it is the whole screen.
- **Your words** go to that AI too. Speech becomes text on your computer when local speech is set up. Live models hear you directly. If you choose Google in **Settings → Voice**, your speech goes to Google.
- **Bangla answers** go to Google only if you turn on **Settings → Voice → Speak Bangla with Google** (off by default) and have a Google key. Only the words of the short answer are sent, once, to Google's text-to-speech (`generativelanguage.googleapis.com`), when this computer has no Bangla voice. Never your screen, never English, never with a model on your own computer. If it fails, Ishara stays quiet and does not retry. The key stays in the main process.
- **Skills** that fit a request (the app in front, or the request's words) go to that AI with it, once per request, at most two and 5,000 letters. Skills you add are kept in the `skills` folder of Ishara's own folder; only each skill's `SKILL.md` is copied there and read, and nothing in a skill ever runs. Which ones are off is kept in the settings (`skillsOff`).
- **Pages** in Ishara's own browser go to that AI as a picture and as text. It keeps its own cookies and sign-ins, separate from your browser, until you choose **Sign out and clear**. It refuses downloads, cameras and notifications, and never types into a password box.
- **Sites you use:** Ishara reads your browsers' list of visited pages on this computer to find where you are signed in. When a request names a site, your AI hears the browser, the profile name and its account address.
- **Update checks** happen only in an installed copy, and only after you choose **Keep on** when Ishara asks (or turn on updates in Settings). Once a day it asks GitHub (`github.com`) which release is the newest and reads its version number. GitHub sees your internet address and nothing else about you. Ishara only opens that release page on GitHub in your browser when you click **View release**; it never downloads or installs anything by itself.
- **The install commands** in the README fetch the newest release from GitHub and stop if it doesn't match the `SHA256SUMS` published with it. That catches a damaged download; it can't catch a release someone with access to this repository tampered with. The files are not code-signed yet. On Windows the command may also fetch Microsoft's C++ runtime, and runs it only if Microsoft signed it.
- **Nothing** is sent to the makers of Ishara. There are no accounts or analytics.
- With a model on your own computer, nothing leaves it.

## Limits

- Private windows are found by window title and program name. One can be missed, and text inside an ordinary window is not checked.
- Text on screen can try to trick an AI. Keep the questions before important steps turned on.
- With voice on, a spoken yes or no is recognized on this computer only. Sending a message or deleting files takes a spoken yes only while you hold the talk key; paying and running commands always need a click or a key.
- Some steps need your own words, also with **Ask before → Never**: opening a terminal or running a command, mail to an address you didn't give, and an unfamiliar web address with data in it, which could carry away something the AI read. Addresses inside your network and addresses such as `javascript:` are refused unless you named them.
- Those checks don't catch everything. With **Never**, a page that tricks the AI could still make it send a message or click something in an account that is open.
- A task that one employee or another agent wrote can't hire, plan, remember, forget or start another program.
- Other agents can look and act only after you turn that on. They can't use "Never ask", also when they hand over a whole task.
- The Chrome extension is off unless you add it. Chrome lets it read every site, so Ishara limits it: it opens its own tabs and refuses any other. It talks only to Ishara on your computer, and both prove a secret first. Pages whose title looks private are not shown to your AI. The AI you chose sees the other pages it opens there, with whatever your accounts show on them.
- The HTTP door for agents is off unless you start it. It listens on this computer only, needs a secret of 32 letters or more, and refuses web pages.

Keys are encrypted with your system's key store.

Timers and reminders (`timers.json` in the data folder, owner-only like the settings) hold the time, the words to say and the language of each pending one, at most 20. They are read on this computer only, with no AI, and removed when they ring or are cancelled. Nothing in them is sent anywhere.

## Report a problem

Please use [private reporting](https://github.com/Shahreyar46/ishara/security/advisories/new), not a public issue.
