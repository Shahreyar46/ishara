// What an AI may see, and where its input may go. Windows and macOS.
//
// "front": only the window in front is shown, everything else is black.
// "screen": the whole display, with private windows blacked out.
// Either way, a window that looks private (password manager, bank, credentials
// file) is never shown and never receives a click or a key from an AI.
// Titles stay on this computer. If windows can't be read, nothing is shown.
const { setTimeout: wait } = require("node:timers/promises");

const programs = new Set([
  "1password",
  "bitwarden",
  "keepass",
  "keepassxc",
  "lastpass",
  "dashlane",
  "nordpass",
  "proton pass",
  "protonpass",
  "enpass",
  "roboform",
  "credentialuibroker",
  "authy desktop",
  "winauth",
  "passwords",
  "keychain access",
]);
const words = [
  "password",
  "passwd",
  "credential",
  "api key",
  "secret",
  "private key",
  "recovery code",
  "seed phrase",
  "authenticator",
  "1password",
  "bitwarden",
  "keepass",
  "lastpass",
  "dashlane",
  "incognito",
  "inprivate",
  "private browsing",
  "online banking",
  "internet banking",
  "netbanking",
  " bank",
  "bkash",
  "nagad",
  "paypal",
  "payoneer",
  "stripe",
  "wise.com",
  ".env",
  "পাসওয়ার্ড",
  "ব্যাংক",
  "বিকাশ",
  "নগদ",
];
// Their windows can be see-through and cover the whole screen.
const shells = new Set([
  "searchhost",
  "startmenuexperiencehost",
  "shellexperiencehost",
  "searchapp",
]);

function isPrivate(window, extra = []) {
  const title = " " + window.title.toLowerCase();
  return (
    programs.has(window.program) ||
    [...words, ...extra].some(
      (w) => w.trim() && title.includes(w.toLowerCase()),
    )
  );
}
const covers = ({ x, y, w, h }) =>
  Math.max(0, Math.min(1, x + w) - Math.max(0, x)) *
  Math.max(0, Math.min(1, y + h) - Math.max(0, y));
const nothing = { area: null, hide: [] };
// The parts of `rect` that `cover` leaves visible.
function subtract(rect, cover) {
  const left = Math.max(rect.x, cover.x);
  const top = Math.max(rect.y, cover.y);
  const right = Math.min(rect.x + rect.w, cover.x + cover.w);
  const bottom = Math.min(rect.y + rect.h, cover.y + cover.h);
  if (right <= left || bottom <= top) return [rect];
  return [
    { x: rect.x, y: rect.y, w: rect.w, h: top - rect.y },
    { x: rect.x, y: bottom, w: rect.w, h: rect.y + rect.h - bottom },
    { x: rect.x, y: top, w: left - rect.x, h: bottom - top },
    { x: right, y: top, w: rect.x + rect.w - right, h: bottom - top },
  ].filter((r) => r.w > 0 && r.h > 0);
}
// A window hides what is behind it, except at its edges: corners are round and
// borders can be see-through.
const edge = 0.008;
const solid = ({ rect: { x, y, w, h } }) => ({
  x: x + edge,
  y: y + edge,
  w: w - 2 * edge,
  h: h - 2 * edge,
});
function visibleParts(windows, index) {
  let parts = [windows[index].rect];
  for (const above of windows.slice(0, index)) {
    const cover = solid(above);
    if (above.desktop || shells.has(above.program) || !above.title) continue;
    if (cover.w <= 0 || cover.h <= 0) continue;
    parts = parts.flatMap((part) => subtract(part, cover));
  }
  return parts;
}

// `windows` is front to back. Positions are fractions of the display.
function plan(windows, front, { view = "front", extra = [], self = 0 } = {}) {
  if (!windows) return nothing;
  const others = windows.filter((w) => w.pid !== self);
  const hidden = others.flatMap((w, i) =>
    isPrivate(w, extra) ? visibleParts(others, i) : [],
  );
  if (view === "screen")
    return { area: { x: 0, y: 0, w: 1, h: 1 }, hide: hidden };
  let index = others.findIndex((w) => w.id === front);
  // The bar itself is in front: use the window the person was working in.
  if (index < 0) index = others.findIndex((w) => w.title && !w.desktop);
  const target = others[index];
  if (!target || isPrivate(target, extra)) return nothing;
  if (shells.has(target.program) && covers(target.rect) > 0.8) return nothing;
  const above = others
    .slice(0, index)
    .filter((w) => w.pid !== target.pid)
    .map((w) => w.rect);
  // Menus and lists are small windows of their own, and can reach past the
  // edge of their app.
  const menus = others
    .slice(0, index)
    .filter((w) => w.pid === target.pid && !w.desktop && !isPrivate(w, extra))
    .map((w) => w.rect);
  return { area: target.rect, menus, hide: [...above, ...hidden] };
}
const inside = (r, x, y) =>
  x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
// A model can't click what it wasn't shown. x and y run from 0 to 1000.
const shown = ({ area, menus = [], hide }, x, y) =>
  !!area &&
  [area, ...menus].some((r) => inside(r, x / 1000, y / 1000)) &&
  !hide.some((r) => inside(r, x / 1000, y / 1000));

class Privacy {
  constructor({ read, bounds, options, self = process.pid, delay = wait }) {
    Object.assign(this, { read, bounds, options, self, delay });
  }
  get supported() {
    return !!this.read;
  }
  look() {
    try {
      const { x, y, width, height } = this.bounds();
      const { windows, front } = this.read();
      const list = windows.map((w) => ({
        ...w,
        rect: {
          x: (w.rect.x - x) / width,
          y: (w.rect.y - y) / height,
          w: w.rect.w / width,
          h: w.rect.h / height,
        },
      }));
      return { list, front };
    } catch {
      return { list: null, front: null };
    }
  }
  plan() {
    const { list, front } = this.look();
    return plan(list, front, { ...this.options(), self: this.self });
  }
  // Video can lag behind a window switch. Use a picture only if the windows
  // stayed the same for a moment before it and until after it.
  async frame(take) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const before = JSON.stringify(this.plan());
      await this.delay(120);
      if (JSON.stringify(this.plan()) !== before) continue;
      const image = await take(JSON.parse(before));
      if (JSON.stringify(this.plan()) === before) return image;
    }
    return take(nothing);
  }
  // Throws before any input from an AI that the person wouldn't expect.
  check(step) {
    if (!this.supported) return;
    const { list, front } = this.look();
    const options = { ...this.options(), self: this.self };
    const active = list?.find((w) => w.id === front);
    if (!list || (active && isPrivate(active, options.extra)))
      throw Error("Paused · A private window is in front.");
    if (
      (step?.action.includes("click") || step?.action === "drag") &&
      Number.isFinite(step.x) &&
      (!shown(plan(list, front, options), step.x, step.y) ||
        (step.action === "drag" &&
          [...(step.path || []), [step.to_x, step.to_y]].some(
            ([x, y]) => !shown(plan(list, front, options), x, y),
          )))
    )
      throw Error("Paused · That spot is hidden from your AI.");
  }
  // Windows another agent may know about and switch to. Private ones are left
  // out, so their names never leave this computer.
  openWindows() {
    const { list, front } = this.look();
    return (list || [])
      .filter(
        (w) =>
          w.title &&
          !w.desktop &&
          w.pid !== this.self &&
          !shells.has(w.program) &&
          !isPrivate(w, this.options().extra),
      )
      .map((w) => ({
        id: w.id,
        title: w.title,
        program: w.program,
        front: w.id === front,
      }));
  }
  // Button names come from the window in front.
  get namesAllowed() {
    if (!this.supported) return true;
    const { list, front } = this.look();
    const active = list?.find((w) => w.id === front);
    return !!active && !isPrivate(active, this.options().extra);
  }
}

function windowsReader() {
  const ffi = require("koffi");
  const user = ffi.load("user32.dll");
  const kernel = ffi.load("kernel32.dll");
  const dwm = ffi.load("dwmapi.dll");
  const next = user.func("void *GetWindow(void *, uint32_t)");
  const top = user.func("void *GetTopWindow(void *)");
  const active = user.func("void *GetForegroundWindow()");
  const root = user.func("void *GetAncestor(void *, uint32_t)");
  const visible = user.func("int IsWindowVisible(void *)");
  const iconic = user.func("int IsIconic(void *)");
  const title = user.func("int GetWindowTextW(void *, void *, int)");
  const kind = user.func("int GetClassNameW(void *, void *, int)");
  const owner = user.func(
    "uint32_t GetWindowThreadProcessId(void *, _Out_ uint32_t *)",
  );
  const attribute = dwm.func(
    "int DwmGetWindowAttribute(void *, uint32_t, void *, uint32_t)",
  );
  const open = kernel.func("void *OpenProcess(uint32_t, int, uint32_t)");
  const close = kernel.func("int CloseHandle(void *)");
  const image = kernel.func(
    "int QueryFullProcessImageNameW(void *, uint32_t, void *, _Inout_ uint32_t *)",
  );
  const text = (fn, window) => {
    const buffer = Buffer.alloc(1024);
    return buffer.toString("utf16le", 0, fn(window, buffer, 512) * 2);
  };
  function program(pid) {
    const process = open(0x1000, 0, pid);
    if (!process) return "";
    try {
      const path = Buffer.alloc(2048);
      const size = [1024];
      if (!image(process, 0, path, size)) return "";
      return path
        .toString("utf16le", 0, size[0] * 2)
        .split("\\")
        .at(-1)
        .replace(/\.exe$/i, "")
        .toLowerCase();
    } finally {
      close(process);
    }
  }
  return () => {
    const windows = [];
    const names = new Map();
    const data = Buffer.alloc(16);
    let count = 0;
    for (let w = top(null); w; w = next(w, 2)) {
      if (++count > 5000) throw Error("Too many windows.");
      if (!visible(w) || iconic(w)) continue;
      data.fill(0);
      attribute(w, 14, data, 4);
      if (data.readUInt32LE(0)) continue; // on another virtual desktop
      if (attribute(w, 9, data, 16)) continue;
      const [left, up, right, down] = [0, 4, 8, 12].map((i) =>
        data.readInt32LE(i),
      );
      if (right <= left || down <= up) continue;
      const pid = [0];
      owner(w, pid);
      if (!names.has(pid[0])) names.set(pid[0], program(pid[0]));
      const type = text(kind, w);
      windows.push({
        id: String(ffi.address(w)),
        pid: pid[0],
        program: names.get(pid[0]),
        title: text(title, w),
        desktop: ["Progman", "WorkerW", "Shell_TrayWnd"].includes(type),
        rect: { x: left, y: up, w: right - left, h: down - up },
      });
    }
    const front = active();
    return {
      windows,
      front: front ? String(ffi.address(root(front, 2) || front)) : null,
    };
  };
}

function macReader() {
  const ffi = require("koffi");
  const cf = ffi.load(
    "/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation",
  );
  const cg = ffi.load(
    "/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics",
  );
  const copy = cg.func("void *CGWindowListCopyWindowInfo(uint32_t, uint32_t)");
  const toRect = cg.func(
    "bool CGRectMakeWithDictionaryRepresentation(void *, void *)",
  );
  const count = cf.func("long CFArrayGetCount(void *)");
  const item = cf.func("void *CFArrayGetValueAtIndex(void *, long)");
  const value = cf.func("void *CFDictionaryGetValue(void *, void *)");
  const number = cf.func("bool CFNumberGetValue(void *, long, void *)");
  const make = cf.func(
    "void *CFStringCreateWithCString(void *, const char *, uint32_t)",
  );
  const read = cf.func(
    "bool CFStringGetCString(void *, void *, long, uint32_t)",
  );
  const release = cf.func("void CFRelease(void *)");
  const utf8 = 0x08000100;
  const key = Object.fromEntries(
    ["Number", "OwnerPID", "OwnerName", "Name", "Layer", "Bounds"].map((n) => [
      n,
      make(null, "kCGWindow" + n, utf8),
    ]),
  );
  const buffer = Buffer.alloc(4096);
  const int = (dict, name) => {
    const ref = value(dict, key[name]);
    return ref && number(ref, 9, buffer) ? buffer.readInt32LE(0) : 0;
  };
  const string = (dict, name) => {
    const ref = value(dict, key[name]);
    if (!ref || !read(ref, buffer, buffer.length, utf8)) return "";
    return buffer.toString("utf8", 0, buffer.indexOf(0));
  };
  return () => {
    const list = copy(1 | 16, 0); // on screen, without the desktop
    if (!list) throw Error("No window list.");
    try {
      const windows = [];
      let front = null;
      for (let i = 0, n = count(list); i < n; i++) {
        const dict = item(list, i);
        const bounds = value(dict, key.Bounds);
        if (!bounds || !toRect(bounds, buffer)) continue;
        const [x, y, w, h] = [0, 8, 16, 24].map((at) =>
          buffer.readDoubleLE(at),
        );
        const id = String(int(dict, "Number"));
        const layer = int(dict, "Layer");
        // Windows sit on layer 0. The menu bar and Dock are above them.
        if (layer === 0) front ??= id;
        windows.push({
          id,
          pid: int(dict, "OwnerPID"),
          program: string(dict, "OwnerName").toLowerCase(),
          title: string(dict, "Name"),
          desktop: layer !== 0,
          rect: { x, y, w, h },
        });
      }
      return { windows, front };
    } finally {
      release(list);
    }
  };
}
function windowReader(platform = process.platform) {
  if (platform === "win32") return windowsReader();
  if (platform === "darwin") return macReader();
  return null;
}
module.exports = { Privacy, plan, shown, isPrivate, windowReader };
