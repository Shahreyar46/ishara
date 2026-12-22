# How Ishara works

[বাংলা](how-it-works.bn.md)

You say or type what you want. Ishara does it on your own computer, with your own apps.

## What happens after you ask

1. **You ask.** Press the shortcut and type, or speak.
2. **Quick commands run at once.** `scroll down`, `open Calculator` and `18% of 2450` need no AI and nothing leaves your computer.
3. **For anything else, your AI looks.** Ishara takes a picture of the window in front and sends it with your request to the AI you chose.
4. **The AI answers with steps,** such as "click Save" or "type Hello".
5. **Ishara checks each step before doing it.** Is it still the same window? Did you take the mouse? Could this step send, buy or delete something? Then it asks you first.
6. **It does the step, looks again and goes on** until the work is done. Then it tells you the result.

The AI never holds your mouse. It can only suggest steps, and Ishara decides on your computer whether to do them.

## Which parts need an AI

| Without an AI                    | With an AI                                  |
| -------------------------------- | ------------------------------------------- |
| Open an app or a website by name | Find something on the screen and explain it |
| Scroll, press keys, type a text  | Work through several steps in an app        |
| Sums, timers and reminders       | Read a page and tell you what it says       |
| Click a button by its name       | Jobs for the employees you hire             |

Connect ChatGPT, Claude, an API key or a model on your own computer. The [guide](guide.md#which-ai-should-i-choose) compares them.

## What leaves your computer

- The picture and your words go to the AI you chose, only when you ask for something. Nothing goes to the makers of Ishara: there are no accounts and no tracking.
- On Windows and macOS your AI sees only the window in front. The rest is black. On Linux it sees the whole screen.
- Windows that look like a password manager or a bank are blacked out. Ishara goes by their names, so it can miss one.
- With a model on your own computer, nothing leaves it.

[SECURITY.md](../SECURITY.md) has every detail.

## How you stay in charge

- **Stop** or **Esc** ends the work.
- Move your mouse and Ishara waits for you.
- It asks before it sends, buys, deletes, moves or records. If you don't answer within 24 seconds, it cancels.
- **Preview** mode only shows the plan. **Guide** mode explains, and you do the clicking.

## How updates work

Ishara asks once whether it may look for a new version every day. When there is one, it tells you and opens the release page. It never installs anything by itself. Run the install command again to update; your settings stay.

## Next

Install it on [Windows](install.md), a [Mac](install-mac.md) or [Linux](linux.md), then read [Using Ishara](guide.md).
