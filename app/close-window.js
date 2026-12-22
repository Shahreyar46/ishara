// Closes an app's window on Windows the way its own ✕ does, so the app can
// still ask about unsaved work. Nothing is ever ended by force.
const { setTimeout: wait } = require("node:timers/promises");
const { plain, toEnglish, unbranded } = require("./installed-apps");

const other = { files: "file explorer" };
// Titles end with the app: “Alex (DM) - Acme - Slack”.
function belongs({ title, program }, name) {
  const said = plain(toEnglish(name));
  const want = unbranded(Object.hasOwn(other, said) ? other[said] : said);
  if (!want) return false;
  const last = String(title)
    .split(/\s[-–—|]\s/)
    .at(-1);
  return (
    unbranded(last) === want ||
    plain(program) === want.replaceAll(" ", "") ||
    plain(program) === want
  );
}
let api;
function load() {
  const ffi = require("koffi");
  const user = ffi.load("user32.dll");
  const dwm = ffi.load("dwmapi.dll");
  const next = user.func("void *GetWindow(void *, uint32_t)");
  const top = user.func("void *GetTopWindow(void *)");
  const visible = user.func("int IsWindowVisible(void *)");
  const enabled = user.func("int IsWindowEnabled(void *)");
  const title = user.func("int GetWindowTextW(void *, void *, int)");
  const kind = user.func("int GetClassNameW(void *, void *, int)");
  const active = user.func("void *GetForegroundWindow()");
  const show = user.func("int ShowWindow(void *, int)");
  const post = user.func(
    "int PostMessageW(void *, uint32_t, uintptr_t, intptr_t)",
  );
  const owner = user.func(
    "uint32_t GetWindowThreadProcessId(void *, _Out_ uint32_t *)",
  );
  const attribute = dwm.func(
    "int DwmGetWindowAttribute(void *, uint32_t, void *, uint32_t)",
  );
  const text = (read, window) => {
    const buffer = Buffer.alloc(1024);
    return buffer.toString("utf16le", 0, read(window, buffer, 512) * 2);
  };
  const open = (id) => {
    const cloaked = Buffer.alloc(4);
    attribute(id, 14, cloaked, 4);
    return !!visible(id) && !cloaked.readUInt32LE(0);
  };
  return {
    // Front to back. Minimized windows count too.
    list() {
      const found = [];
      for (let w = top(null), i = 0; w && i < 5000; w = next(w, 2), i++) {
        if (!open(w)) continue;
        const pid = [0];
        owner(w, pid);
        const type = text(kind, w);
        if (
          pid[0] === process.pid ||
          /^(?:Progman|WorkerW|Shell_(?:Secondary)?TrayWnd)$/.test(type)
        )
          continue;
        const name = text(title, w);
        if (name) found.push({ id: w, title: name });
      }
      return found;
    },
    active,
    // Pointers come back as new objects each time, so compare their numbers.
    same: (a, b) => !!a && !!b && ffi.address(a) === ffi.address(b),
    // What ShowWindow calls minimize, maximize and restore.
    arrange: (id, op) => show(id, { minimize: 6, maximize: 3, restore: 9 }[op]),
    open,
    // A window that shows a question can't be used until it is answered.
    asking: (id) => !enabled(id),
    close: (id) => post(id, 0x10, 0, 0),
  };
}
const same = (system, a, b) => (system.same ? system.same(a, b) : a === b);
// Says “closed”, “asking” when the app wants an answer first, or “missing”.
// With `all`, every window of the app, one after the other.
async function closeWindow(
  name,
  { system = (api ??= load()), all = false, pause = wait, request } = {},
) {
  const find = () => {
    const list = system.list();
    return name === "current"
      ? list.filter((w) => same(system, w.id, system.active()))
      : list.filter((w) => belongs({ program: "", ...w }, name));
  };
  const first = find();
  if (!first.length) return "missing";
  // “Close the window in front” from a request that names another app is
  // not a request to close this one.
  if (
    name === "current" &&
    request != null &&
    !meansFront(request, first[0].title)
  )
    return "unsure";
  // Closing a window may show another of the same app, so look again.
  const tried = [];
  for (let found = first[0], count = 0; found && count < 25; count++) {
    tried.push(found.id);
    system.close(found.id);
    let ended = "asking";
    for (let i = 0; i < 25; i++) {
      await pause(60);
      if (!system.open(found.id)) {
        ended = "closed";
        break;
      }
      if (system.asking(found.id)) break;
    }
    if (ended !== "closed") return "asking";
    if (!all) return "closed";
    found = find().find((w) => !tried.some((id) => same(system, id, w.id)));
  }
  return "closed";
}
// Does a request mean the window in front? Yes when it says “this”, “it”,
// names that window's own app, or is only “close”. A request with another
// name in it (“close antigravity”) does not.
const front =
  /\b(?:this|it|current|active|focused|front|here)\b|এটা|এটি|এই|এখানকার|বর্তমান|সামনের/iu;
const fillers =
  /\b(?:please|now|the|window|app|close|quit|exit|shut|down)\b|[\p{P}\s]|বন্ধ|ক্লোজ|করো|কর|করুন|করে|দাও|দিন|অফ|এখন|প্লিজ|উইন্ডো|অ্যাপ|ইশারা|হে/giu;
function meansFront(request, title) {
  const said = String(request).normalize("NFC");
  if (front.test(said)) return true;
  const app = unbranded(
    String(title)
      .split(/\s[-–—|]\s/)
      .at(-1),
  );
  if (app && plain(said).includes(app)) return true;
  return !said.replace(fillers, "").trim();
}
// Minimizes, maximizes or restores the window in front ("current") or the one
// window of an app. Says “none”, “missing”, “ambiguous” when an app has more
// than one, or “changed” when it is no longer the window that was meant. The
// window is looked up twice, so the person's switch in between is seen.
async function arrangeWindow(
  op,
  name,
  { system = (api ??= load()), pause = wait } = {},
) {
  const pick = () => {
    const list = system.list();
    return name === "current"
      ? list.filter((w) => same(system, w.id, system.active()))
      : list.filter((w) => belongs({ program: "", ...w }, name));
  };
  const first = pick();
  if (!first.length) return name === "current" ? "none" : "missing";
  if (first.length > 1) return "ambiguous";
  await pause(80);
  const again = pick();
  if (again.length !== 1 || !same(system, again[0].id, first[0].id))
    return "changed";
  system.arrange(first[0].id, op);
  return "done";
}
// A model in trouble may close other apps to clear its way. Only a person who
// asks for something to be closed gets that. What this request opened can go.
const closing =
  /\b(?:close|quit|exit|kill|end|shut|dismiss)\b|বন্ধ|ক্লোজ|অফ কর|কেটে দাও|bondho|bandho|닫|종료|关闭|關閉|退出/iu;
function mayClose(request, name, opened = []) {
  return (
    closing.test(String(request).normalize("NFC")) ||
    opened.some((one) => belongs({ title: one, program: "" }, name))
  );
}
module.exports = {
  arrangeWindow,
  belongs,
  closeWindow,
  mayClose,
  meansFront,
};
