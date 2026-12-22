// Opens a WhatsApp chat by its name and reads its message box, through Windows
// UI Automation. No AI and no mouse: WhatsApp's own list item is selected, and
// the message box names the chat it writes to, so the caller can check it.
const { spawn } = require("node:child_process");
const { win32: path } = require("node:path");

// The command is constant. Only the step and the chat name travel over stdin.
const script = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
$writer = [IO.StreamWriter]::new([Console]::OpenStandardOutput(), [Text.UTF8Encoding]::new($false))
$wpf = [IO.Path]::Combine([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory(), 'WPF')
foreach ($lib in 'WindowsBase', 'UIAutomationTypes', 'UIAutomationClient') {
  [void][Reflection.Assembly]::LoadFrom([IO.Path]::Combine($wpf, $lib + '.dll'))
}
$A = [Windows.Automation.AutomationElement]
$T = [Windows.Automation.ControlType]
Add-Type -Namespace Ishara -Name Front -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
[DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr window, uint flags);
[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
'@
# Positions in real screen pixels, as Ishara moves the pointer.
[void][Ishara.Front]::SetProcessDpiAwarenessContext([IntPtr]-4)
$request = ConvertFrom-Json -InputObject ([Console]::ReadLine())
$chat = [string]$request.chat
function Of($type) {
  $script:window.FindAll('Descendants', [Windows.Automation.PropertyCondition]::new($A::ControlTypeProperty, $type))
}
function Box {
  foreach ($e in Of $T::Edit) {
    if ($e.Current.Name.StartsWith('Type a message')) {
      $p = $e.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern)
      $r = $e.Current.BoundingRectangle
      return @{ box = $e.Current.Name; value = $p.Current.Value; focused = $e.Current.HasKeyboardFocus; x = [int]($r.X + $r.Width / 2); y = [int]($r.Y + $r.Height / 2) }
    }
  }
  return @{ box = ''; value = ''; focused = $false }
}
function Search($text) {
  foreach ($e in Of $T::Edit) {
    if (-not $e.Current.Name.StartsWith('Type a message')) {
      $e.GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern).SetValue($text)
      return $true
    }
  }
  return $false
}
# The list item is the chat name alone, or with the time of its last message.
$when = '(\d{1,2}:\d{2}( ?[apAP][mM])?|Today|Yesterday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|\d{1,2}/\d{1,2}/\d{2,4})'
function Item {
  foreach ($e in Of $T::DataItem) {
    $n = $e.Current.Name
    if ($n -ceq $chat -or ($n.StartsWith($chat + ' ') -and $n.Substring($chat.Length + 1) -match ('^' + $when + '$'))) { return $e }
  }
  return $null
}
# Selecting through UI Automation leaves the keys going nowhere until the
# window is brought to the front again.
function Front {
  $top = [Ishara.Front]::GetAncestor([IntPtr]$script:window.Current.NativeWindowHandle, 3)
  [Ishara.Front]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero)
  [Ishara.Front]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
  [void][Ishara.Front]::SetForegroundWindow($top)
  Start-Sleep -Milliseconds 300
}
$script:window = $null
foreach ($w in $A::RootElement.FindAll('Children', [Windows.Automation.PropertyCondition]::new($A::NameProperty, 'WhatsApp'))) {
  $name = (Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue).ProcessName
  if ($name -notin 'msedgewebview2', 'WhatsApp', 'WhatsApp.Root') { continue }
  $script:window = $w
  if ((Of $T::DataGrid).Count) { break }
}
if (-not $script:window) { $writer.WriteLine('{"error":"closed"}'); $writer.Flush(); exit 0 }
if ($request.step -eq 'open') {
  $item = Item
  $searched = $false
  if (-not $item -and $chat.Length -gt 0) {
    $searched = Search $chat
    for ($i = 0; $i -lt 15 -and -not $item; $i++) { Start-Sleep -Milliseconds 200; $item = Item }
  }
  if ($item) {
    $item.GetCurrentPattern([Windows.Automation.SelectionItemPattern]::Pattern).Select()
    for ($i = 0; $i -lt 15; $i++) {
      Start-Sleep -Milliseconds 200
      if ((Box).box.EndsWith(' ' + $chat)) { break }
    }
  }
  if ($searched) { [void](Search '') }
  if ($item) { Front }
}
$writer.WriteLine((ConvertTo-Json -InputObject (Box) -Compress))
$writer.Flush()
`;

function ask(step, chat, start = spawn, wait = 12000) {
  const { SystemRoot = "C:\\Windows", TEMP, TMP } = process.env;
  const dir = path.join(SystemRoot, "System32", "WindowsPowerShell", "v1.0");
  return new Promise((resolve, reject) => {
    let out = "";
    const child = start(
      path.join(dir, "powershell.exe"),
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Mta", "-Command", script],
      {
        shell: false,
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
        cwd: dir,
        env: {
          SystemRoot,
          WINDIR: SystemRoot,
          TEMP,
          TMP,
          USERPROFILE: process.env.USERPROFILE,
          APPDATA: process.env.APPDATA,
          LOCALAPPDATA: process.env.LOCALAPPDATA,
          PATH: [path.join(SystemRoot, "System32"), SystemRoot, dir].join(";"),
          PSModulePath: path.join(dir, "Modules"),
        },
      },
    );
    const timer = setTimeout(() => {
      child.kill();
      reject(Error("WhatsApp didn’t answer."));
    }, wait);
    child.once("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.stdout.setEncoding("utf8").on("data", (d) => (out += d));
    child.once("close", () => {
      clearTimeout(timer);
      try {
        const reply = JSON.parse(out.trim().split("\n").pop());
        if (reply.error) throw Error("WhatsApp isn’t open.");
        resolve({
          box: String(reply.box ?? ""),
          value: String(reply.value ?? ""),
          focused: reply.focused === true,
          // The middle of the message box, in screen pixels.
          x: Number(reply.x) || 0,
          y: Number(reply.y) || 0,
        });
      } catch (e) {
        reject(e instanceof SyntaxError ? Error("WhatsApp didn’t answer.") : e);
      }
    });
    child.stdin.end(JSON.stringify({ step, chat: String(chat) }) + "\n");
  });
}

module.exports = {
  openChat: (chat, start) => ask("open", chat, start),
  readChat: (start) => ask("read", "", start),
};
