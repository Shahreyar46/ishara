// Brings an open window to the front on Windows. Windows often refuses this to
// an app in the background, so check the result instead of assuming it worked.
const { setTimeout: wait } = require("node:timers/promises");
let api;
function load() {
  const ffi = require("koffi");
  const user = ffi.load("user32.dll");
  return {
    ffi,
    set: user.func("int SetForegroundWindow(void *)"),
    show: user.func("int ShowWindow(void *, int)"),
    iconic: user.func("int IsIconic(void *)"),
    key: user.func("void keybd_event(uint8_t, uint8_t, uint32_t, uintptr_t)"),
  };
}
async function bringForward(id, isFront) {
  api ??= load();
  const window = BigInt(id);
  if (api.iconic(window)) api.show(window, 9);
  for (let attempt = 0; attempt < 3; attempt++) {
    api.set(window);
    await wait(150);
    if (isFront()) return true;
    // Windows allows the switch right after a key event from this app. This
    // key code is unassigned, so no app reacts to it.
    api.key(0xe8, 0, 0, 0);
    api.key(0xe8, 0, 2, 0);
  }
  return false;
}
// The same for a window known only by the start of its title.
async function bringTitled(title, openWindows, bring = bringForward) {
  if (!title) return false;
  const fits = (w) => w.title.startsWith(title.slice(0, 60));
  const front = () => openWindows().some((w) => w.front && fits(w));
  await wait(120);
  if (front()) return true;
  const found = openWindows().find(fits);
  return !!found && bring(found.id, front);
}
// After an app was started. One that was already open often stays behind the
// others and only blinks in the taskbar. A new window gets time to show up.
async function bringApp(
  belongs,
  openWindows,
  { bring = bringForward, tries = 25, pause = wait } = {},
) {
  const front = () => openWindows().some((w) => w.front && belongs(w));
  for (let i = 0; i < tries; i++) {
    if (front()) return true;
    // Windows brings most apps forward by itself. Help only when it didn't.
    const found = i >= 4 && openWindows().find(belongs);
    if (found) return bring(found.id, front);
    await pause(60);
  }
  return false;
}
// After a site was opened in the person's browser. Windows keeps the window
// they were typing in at the front, so the next look would show that window,
// not the page. The browser window that shows the site comes forward; while
// the page has no title yet, the browser window on top, which got it.
const browsers = new Set([
  "chrome",
  "msedge",
  "brave",
  "firefox",
  "opera",
  "vivaldi",
]);
const isBrowser = (program) => browsers.has(String(program).toLowerCase());
function siteName(address) {
  const parts = (URL.parse(address)?.hostname || "").split(".");
  if (parts.length < 2) return "";
  const name = parts.at(-2);
  return name.length <= 3 && parts.length > 2 ? parts.at(-3) : name;
}
async function bringSite(
  address,
  openWindows,
  { bring = bringForward, tries = 25, pause = wait } = {},
) {
  const name = siteName(address);
  const browser = (w) => browsers.has(String(w.program).toLowerCase());
  const showing = (w) =>
    browser(w) && !!name && w.title.toLowerCase().includes(name);
  for (let i = 0; i < tries; i++) {
    const list = openWindows();
    if (list.some((w) => w.front && browser(w))) return true;
    // Give the page a moment to put its name in the title.
    const found =
      i >= 4 && (list.find(showing) || (i >= 12 && list.find(browser)));
    if (found)
      return bring(found.id, () =>
        openWindows().some((w) => w.front && w.id === found.id),
      );
    await pause(60);
  }
  return false;
}
// The browser window whose tab in front shows the site, if any.
function siteWindow(address, list) {
  const name = siteName(address);
  if (!name) return null;
  return (
    list.find(
      (w) =>
        browsers.has(String(w.program).toLowerCase()) &&
        w.title.toLowerCase().includes(name),
    ) || null
  );
}
module.exports = {
  bringForward,
  bringTitled,
  bringApp,
  bringSite,
  isBrowser,
  siteWindow,
};
