# Install Ishara on a Mac

[বাংলা](install-mac.bn.md)

Takes about 10 minutes. You need a Mac with Apple silicon (M1 or newer) and an internet connection. There is no download for Intel Macs.

**Mac support is experimental.** Installing, opening and quick commands are tested on macOS 15 and 26. Clicking and typing for you need permissions that only a person can give, so please try those on something harmless first and [tell us](https://github.com/Shahreyar46/ishara/issues) what happens.

## 1. Install

1. Press **Command + Space**, type **Terminal** and press Return.
2. Paste this line and press Return:

   ```sh
   curl -fsSL https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.sh | sh
   ```

3. It downloads Ishara, checks the file and puts it in **Applications**.
4. Open **Ishara** from Applications.

**Without Terminal:** download **Ishara-…-mac-arm64.dmg** from [Releases](https://github.com/Shahreyar46/ishara/releases/latest), open it and drag Ishara into Applications. The app isn't signed by Apple yet, so the Mac stops it the first time. Open it once, then go to **System Settings → Privacy & Security** and press **Open Anyway**.

## 2. First start

Setup takes you through a few short steps. You can skip any of them.

1. **Voice:** turn on the microphone, or continue without voice to type only.
2. **Choose your AI:** with **ChatGPT**, Ishara downloads a small helper from OpenAI and your browser opens to sign in. The [guide](guide.md#which-ai-should-i-choose) compares the others.
3. **Allow what Ishara needs:** see the next part.
4. **Shortcut:** **Control + Space**, or **Option + Space** when macOS already uses the first one to switch keyboards. Setup shows which one you got.

## 3. Give it access

Without these, Ishara can open and answer, but it can't work on your screen.

| In Ishara           | In System Settings → Privacy & Security | What it is for                      |
| ------------------- | --------------------------------------- | ----------------------------------- |
| **Click and type**  | **Accessibility**                       | Uses the mouse and keyboard for you |
| **See your screen** | **Screen Recording**                    | Finds the right button              |
| **Hear you**        | **Microphone**                          | Only for voice                      |

1. Press **Turn on access** in Ishara. System Settings opens at the right page.
2. Turn on the switch next to **Ishara**. If it isn't in the list, drag it in from the small Ishara panel at the bottom of the screen.
3. If macOS asks to quit and reopen Ishara, do that.

## 4. Check that it works

1. Press the shortcut and type `label Hello`. A label appears on the screen.
2. Open TextEdit with an empty page. Press the shortcut and type `type hello`. The word appears in TextEdit.

Both work? Go on with [Using Ishara](guide.md). To stop it at any time, press **Esc** or **Stop**, or move your mouse.

## Update or remove

- **Update:** quit Ishara and run the line from part 1 again. Your settings stay. Because the app has no Apple certificate yet, macOS may treat the new version as another app and ask for access again.
- **Remove:** quit Ishara and move it from Applications to the Trash. Settings stay in `~/Library/Application Support/Ishara`. Delete that folder to remove them too.

## If something goes wrong

| What you see                                      | What to do                                                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| "Ishara can't be opened", or Apple can't check it | **System Settings → Privacy & Security → Open Anyway**                                                                              |
| The shortcut does nothing                         | Try **Option + Space**. You can pick another one in **Settings → Shortcut**                                                         |
| It answers but doesn't click or type              | Check **Accessibility** and **Screen Recording**. If they are on already, remove Ishara from both lists, add it again and reopen it |
| "Quit Ishara first, then run this again"          | Quit Ishara from its window or the menu bar, then run the line again                                                                |
| "There is no download for Darwin x86_64"          | This is an Intel Mac. You can [run Ishara from source](guide.md#install)                                                            |
