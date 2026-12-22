# Install Ishara on Windows

Takes about 10 minutes. You need Windows 10 or 11 (64-bit) and an internet connection.

## 1. Optional: install Claude Code

Ishara thinks with ChatGPT or Claude. **ChatGPT needs nothing beforehand** (a free account works), so go straight to step 2. Do this step only if you want to use your own Claude plan (Pro or Max).

1. Press the Windows key, type **PowerShell** and open it.
2. Paste this line and press Enter:

   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```

3. When it finishes, close PowerShell, open it again and type `claude`. Press Enter.
4. Sign in with your Claude account when it asks. When you see the Claude prompt, sign-in is done. Type `/exit` and close the window.

## 2. Install Ishara

1. Press the Windows key, type **PowerShell** and open it.
2. Paste this line and press Enter:

   ```powershell
   irm https://raw.githubusercontent.com/Shahreyar46/ishara/main/install.ps1 | iex
   ```

3. It downloads Ishara (about 180 MB), checks the file and installs it. If Windows asks for permission, that is for a part from Microsoft that voice needs: press **Yes**.
4. Ishara opens by itself.

**Without PowerShell:** download **Ishara-…-win-x64-Setup.exe** from [Releases](https://github.com/Shahreyar46/ishara/releases/latest) and open it. Windows may say **"Windows protected your PC"**, because the installer isn't signed yet. Press **More info**, then **Run anyway**. If voice doesn't work afterwards, install Microsoft's [VC_redist.x64.exe](https://aka.ms/vs/17/release/vc_redist.x64.exe) too.

## 3. First start

Ishara walks you through 6 short steps:

1. **Set up Ishara.**
2. **Voice:** press **Turn on microphone** to talk to it, or **Continue without voice** to type only.
3. **Choose your AI:**
   - Pick **ChatGPT (Suggested)**. Ishara downloads a small helper from OpenAI by itself (about 170 MB, it can take a few minutes). Then your browser opens: sign in to your ChatGPT account, a free one works. When it says "ChatGPT is connected", press **Continue**.
   - For Claude, pick **Claude**. It finds Claude Code by itself. If it says Claude Code is missing or signed out, do step 1, then press **Try again**.
4. **Shortcut:** Ctrl + Space opens Ishara from anywhere. Press **Skip** if another app already uses it.
5. **Try it:** follow the panel.
6. **Done.** Turn on **Open at login** if you want Ishara to start with Windows. Scheduled employee jobs only run while Ishara is open.

## 4. Optional: let employees work in your Chrome

Employees can read websites in tabs of your own Chrome, where you are already signed in (Gmail, dashboards and so on). Without this they use Ishara's own browser.

1. In Ishara open **Settings → More**, turn on **Use its own browser for websites**, then **Work in my own Chrome**. Under **Add it to Chrome once** it shows a folder address. Copy it.
2. In Chrome open `chrome://extensions` and turn on **Developer mode** (top right).
3. Press **Load unpacked**, paste the folder address and press **Select Folder**.

## 5. Optional: post reports in WhatsApp

Install **WhatsApp** from the Microsoft Store and sign in. Then on an employee's scheduled job, press **Post in a WhatsApp group** and write the group name exactly as WhatsApp shows it.

## 6. Hire your first employee

On the home screen press **Hire an employee**. Give a name, a role (such as Researcher) and the job in one or two sentences. Then talk to it by name:

> Rafi, what is the latest version of Node.js? Give the link.

For work that repeats, press **Plan a task** and choose the time.

## Language

**Settings → Voice → Language** sets the language of answers and employee reports (100+ languages). **Settings → More → Menus in** sets the language of Ishara's buttons and menus (English, বাংলা, 한국어, 中文).

## Update or remove

- **Update:** the first time, Ishara asks whether it may check for updates once a day. Choose **Keep on**. When a new version is out, a notice appears. Run the line from part 2 again, or press **View release** and download the new Setup.exe. **Settings → More → Updates → Check now** looks at any time. Your employees and settings stay.
- **Remove:** Windows **Settings → Apps → Installed apps → Ishara → Uninstall**. Your employees and settings stay in `%APPDATA%\Ishara`. Delete that folder to remove them too.

## If something goes wrong

| What you see                                                                         | What to do                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Windows protected your PC"                                                          | **More info → Run anyway**.                                                                                                                                                                                           |
| "Voice needs the Microsoft Visual C++ Runtime", or "That didn’t work" when you speak | Install [VC_redist.x64.exe](https://aka.ms/vs/17/release/vc_redist.x64.exe) from Microsoft, then close and reopen Ishara. Typing still works.                                                                         |
| "That didn’t work" when you type                                                     | Read the short line under it. Check **Settings → Your AI** says "Signed in"; if not, sign in again.                                                                                                                   |
| Still stuck                                                                          | Press Windows key + R, type `%APPDATA%\Ishara` and press Enter. Send **task-times.csv** from there when you ask for help. It holds your requests and what went wrong; no pictures, passwords or AI answers are in it. |
| Claude Code missing                                                                  | Do step 1, then restart Ishara.                                                                                                                                                                                       |
| "Sign in to Claude Code first"                                                       | Open PowerShell, type `claude`, sign in.                                                                                                                                                                              |
| Ctrl + Space does nothing                                                            | Another app uses it. Pick a new shortcut in **Settings**.                                                                                                                                                             |
| "Chrome isn't connected"                                                             | Do part 4 again, and keep Chrome open.                                                                                                                                                                                |
| WhatsApp report not sent                                                             | Open WhatsApp once and check the group name is exact. Don't type in WhatsApp while Ishara posts.                                                                                                                      |
| A scheduled job didn't run                                                           | Ishara must be open. A daily job also runs later the same day if the PC was off.                                                                                                                                      |
