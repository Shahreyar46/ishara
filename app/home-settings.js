// Settings in Ishara's window: the sections in the list beside the page, the
// chosen one in the page. What is on each page is in settings-pages.js, the
// same code the bar uses on a desktop without this window. See
// design/COMPONENTS.md, “Home window”.
let prefs,
  // The page being shown: a section, or one of the pages inside it.
  settingsPage = "ai",
  seen = "",
  fetching = false;
// Every call goes through the one settings action. Main answers only the
// channels it lists for this window.
const call = (name, ...args) => sky.home("pref", { channel: name, args });
// The problem appears on the page, not over it.
function fail(error) {
  $("settings").querySelector(".problem")?.remove();
  $("settings").append(h("p.problem", { role: "alert" }, tr(reason(error))));
}
// The section a page belongs to, for marking it in the list.
function topOf(next) {
  let at = next;
  while (titles[at] && titles[at][1] !== "main") at = titles[at][1];
  return at;
}
function draw1(title, back, ...nodes) {
  $("settings").replaceChildren(
    h(
      ".home-top",
      null,
      back !== "main" && round("", tr("Back"), "back", () => go(back)),
      h(
        "h2.home-h",
        { role: "heading", "aria-level": "1", tabindex: "-1" },
        tr(title),
      ),
    ),
    h(".home-set", null, ...nodes.flat().filter(Boolean)),
  );
}
// One picture per section, from the same set as the rail.
const sectionIcons = {
  ai: "chat",
  voice: "mic",
  ask: "lock",
  access: "key",
  skills: "spark",
  theme: "window",
  shortcut: "bar",
  general: "gear",
  more: "here",
  how: "pointer",
};
function drawSections() {
  const open = topOf(settingsPage);
  const list = [...$("sections-list").querySelectorAll("button")];
  const at = list.indexOf(document.activeElement);
  $("sections-list").replaceChildren(
    ...sections().map(([id, name, value, warn]) =>
      h(
        "button.home-person.sec",
        {
          role: "option",
          "aria-selected": String(id === open),
          onclick: () => go(id),
        },
        h(
          "span.home-icon",
          { "aria-hidden": "true" },
          draw(sectionIcons[id] || "gear"),
        ),
        h(
          "span.who",
          null,
          h("b", null, name),
          h("span.cap" + (warn ? ".warn" : ""), { dir: "auto" }, value),
        ),
      ),
    ),
  );
  if (at >= 0)
    $("sections-list").querySelectorAll("button")[at]?.focus({
      preventScroll: true,
    });
}
function go(next) {
  stopRecording();
  const [title, back] = titles[next] || [];
  settingsPage = next;
  draw1(title, back, pages[next]());
  drawSections();
  $("settings").scrollTop = 0;
  // Start at the title, so Tab reaches the controls next.
  if (back !== "main") $("settings").querySelector('[role="heading"]').focus();
}
// Draw the open page again when something changed, but keep the place and the
// focused control.
function applyPrefs(next) {
  prefs = next;
  if (page !== "settings") return;
  drawSections();
  if (
    recording ||
    ["instructions", "models", "language"].includes(settingsPage)
  )
    return;
  const panel = $("settings");
  const top = panel.scrollTop;
  const list = () => [...panel.querySelectorAll("button, input")];
  const at = list().indexOf(document.activeElement);
  const [title, back] = titles[settingsPage] || [];
  draw1(title, back, pages[settingsPage]());
  panel.scrollTop = top;
  list()[at]?.focus({ preventScroll: true });
}
// Access changes in System Settings. Notice when people come back.
async function watchAccess() {
  applyPrefs(await call("settings"));
}
// Main sends everything again when something changes, so the page follows
// what the bar, the tray or another window did.
async function refreshPrefs() {
  if (fetching) return;
  fetching = true;
  try {
    const next = await call("settings");
    const key = JSON.stringify(next);
    const first = !prefs;
    if (first || key !== seen) {
      seen = key;
      if (first) {
        prefs = next;
        go(settingsPage);
      } else applyPrefs(next);
    }
  } catch (error) {
    if (prefs) fail(error);
  } finally {
    fetching = false;
  }
}
function openSettings(next) {
  settingsPage =
    next !== "main" && Object.hasOwn(pages, next) ? next : topOf(settingsPage);
  goTo("settings");
  if (prefs) go(settingsPage);
}
window.addEventListener("focus", () => {
  if (page === "settings" && topOf(settingsPage) === "access")
    watchAccess().catch(() => {});
});
