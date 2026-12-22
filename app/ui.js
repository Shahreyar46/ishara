// Small builders shared by Ishara's windows. Text always goes in as text, so
// a page, a file name or an AI reply can't add markup to these windows.
const icon = (body) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "i");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = body;
  return svg;
};
const icons = {
  go: '<path d="m9.5 6 6 6-6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" stroke="none"/>',
  gear: '<path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5M16 11a2.5 2.5 0 1 0 0-5M17 14.7c2 .3 3.2 1.7 3.5 4"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4l3 2"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .900-1 1.700M12 17h.01"/>',
  close: '<path d="m7 7 10 10M17 7 7 17"/>',
  chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500z"/><path d="M8.500 10h7"/>',
  here: '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M1.500 19.500h21M10 10.500v-1a2 2 0 0 1 4 0v1M9.500 10.500h5v3h-5z"/>',
  server:
    '<rect x="3.500" y="4" width="17" height="6.500" rx="2"/><rect x="3.500" y="13.500" width="17" height="6.500" rx="2"/><path d="M7 7.25h.01M7 16.750h.01M11 7.25h6M11 16.750h6"/>',
  lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  key: '<circle cx="8" cy="15" r="4.500"/><path d="m11.500 11.500 8-8M16 7l3 3"/>',
  screen:
    '<rect x="3" y="4.500" width="18" height="12" rx="2.500"/><path d="M8 20h8M12 16.500V20"/>',
  pointer: '<path d="m6 4 12 7.500-5 1.500-2.500 5z"/>',
  bar: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M8 11.500v1M11 10.500v3M14 11.500v1"/>',
  spark:
    '<path d="M12 3.500l1.900 5.100 5.100 1.900-5.100 1.900L12 17.500l-1.900-5.100L5 10.500l5.100-1.900zM18.500 16l.700 1.800 1.800.700-1.800.700-.700 1.800-.700-1.800-1.800-.700 1.800-.700z"/>',
  brush:
    '<path d="M19.500 4.500c-3 1-7.500 5-9.500 8.500l1.500 1.500c3.500-2 7.500-6.500 8.500-9.500z"/><path d="M9 14.500c-2 0-3.500 1.500-3.500 3.500 0 .800-.500 1.500-1.500 1.500 1 1 2.500 1.500 4 1.500 2.200 0 3.500-1.500 3.500-3.500"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="m10 9.500 4.500 2.500-4.500 2.500z"/>',
  image:
    '<rect x="3" y="4.500" width="18" height="15" rx="2.500"/><circle cx="9" cy="10" r="1.800"/><path d="m21 16-5-5-8 8.500"/>',
  book: '<path d="M5 4.500h10.500A2.500 2.500 0 0 1 18 7v13H7.500A2.500 2.500 0 0 1 5 17.500z"/><path d="M5 17.500A2.500 2.500 0 0 1 7.500 15H18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder:
    '<path d="M3.500 7A2 2 0 0 1 5.500 5h4l2 2.500h7A2 2 0 0 1 20.500 9.500v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  trash:
    '<path d="M4.500 7h15M9.500 7V5h5v2M6.500 7l1 12.500h9l1-12.500M10.500 11v5M13.500 11v5"/>',
  window:
    '<rect x="3" y="4.500" width="18" height="15" rx="2.500"/><path d="M3 8.500h18M15.500 6.500h2"/>',
};
const draw = (name) => icon(icons[name]);

// h("button.btn.pri", { onclick }, "Continue")
function h(name, props, ...children) {
  const [tag, ...classes] = name.split(".");
  const node = document.createElement(tag || "div");
  if (classes.length) node.className = classes.join(" ");
  if (tag === "button") node.type = "button";
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith("on")) node[key] = value;
    else if (key === "style") node.style.cssText = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
const platformName = (platform) =>
  platform === "darwin" ? "mac" : platform === "win32" ? "win" : "linux";
// Corner shapes follow the system. Only macOS uses the round ones.
function setPlatform(platform) {
  document.documentElement.classList.add(platformName(platform));
  if (platform !== "darwin") document.documentElement.classList.add("win");
}
const btn = (kind, text, onclick, props) =>
  h("button.btn." + kind, { onclick, ...props }, text);
const two = (...buttons) => h(".two", null, ...buttons);
const round = (kind, label, name, onclick, props) =>
  h(
    "button.rnd" + (kind && "." + kind),
    { "aria-label": label, title: label, onclick, ...props },
    draw(name),
  );
const words = (title, detail, warn) =>
  h(
    "div",
    null,
    title,
    detail && h("small" + (warn ? ".warn" : ""), null, detail),
  );
// A row that opens something. It shows its current value.
const opens = (title, detail, onclick, { value, warn, ...props } = {}) =>
  h(
    "button.ln",
    { onclick, ...props },
    words(title, detail, warn),
    h("span.r", null, value, draw("go")),
  );
const row = (title, detail, right, status) =>
  h(
    ".ln",
    null,
    status && h("span.st." + status),
    words(title, detail),
    right && h("span.r", null, right),
  );
// The whole row flips the switch. If saving fails it flips back and says why.
function toggles(title, detail, on, change, props) {
  const node = h(
    "button.ln",
    { role: "switch", "aria-checked": String(!!on), ...props },
    words(title, detail),
    h("span.r", null, h("span.sw")),
  );
  node.onclick = async () => {
    const next = node.getAttribute("aria-checked") !== "true";
    node.setAttribute("aria-checked", String(next));
    node.disabled = true;
    try {
      await change(next);
    } catch (error) {
      node.setAttribute("aria-checked", String(!next));
      throw error;
    } finally {
      node.disabled = false;
    }
  };
  return node;
}
// One choice at a time. Arrow keys move, as in any radio group.
function choose(group, options, current, change) {
  const pick = async (node, value) => {
    const before = options.find((o) => o.node.ariaChecked === "true");
    mark(value);
    node.focus();
    try {
      await change(value);
    } catch (error) {
      mark(before?.value);
      throw error;
    }
  };
  const mark = (value) => {
    const chosen = options.some((o) => o.value === value);
    for (const [i, o] of options.entries()) {
      o.node.ariaChecked = String(o.value === value);
      o.node.tabIndex = (chosen ? o.value === value : i === 0) ? 0 : -1;
    }
  };
  for (const { node, value } of options) {
    node.setAttribute("role", "radio");
    node.onclick = () => pick(node, value);
  }
  group.setAttribute("role", "radiogroup");
  group.onkeydown = (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key
    ];
    if (!step) return;
    const list = options.filter((o) => !o.node.disabled);
    const at = list.findIndex((o) => o.node === document.activeElement);
    if (at < 0) return;
    event.preventDefault();
    const next = list[(at + step + list.length) % list.length];
    next.node.click();
  };
  group.append(...options.map((o) => o.node));
  mark(current);
  return group;
}
const choices = (label, list, current, change) =>
  choose(
    h(".mds", { "aria-label": label }),
    list.map(({ value, title, detail, badge, disabled, swatch }) => ({
      value,
      node: h(
        "button.md",
        { disabled },
        h("i"),
        swatch !== undefined && h("b.swatch", { "data-theme": swatch }),
        h("span", null, title, detail && h("small", null, detail)),
        badge && h("em", null, badge),
      ),
    })),
    current,
    change,
  );
const segments = (label, list, current, change) =>
  choose(
    h("span.seg", { "aria-label": label }),
    list.map(([value, text]) => ({ value, node: h("button", null, text) })),
    current,
    change,
  );
const tip = (text, kind) => h("p.tip" + (kind ? "." + kind : ""), null, text);
const safe = (text, warn) =>
  h(".safe" + (warn ? ".warn" : ""), null, draw("lock"), h("span", null, text));
const caps = (keys, kind) =>
  h(
    ".caps" + (kind ? "." + kind : ""),
    null,
    ...keys.map((k) => h("b", null, k)),
  );
// Electron's names for the keys. The physical key counts, so a shortcut stays
// the same on every keyboard layout.
function keyOf({ code }) {
  if (code === "Space") return "Space";
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^F\d{1,2}$/.test(code)) return code;
  return {
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    Enter: "Enter",
    Tab: "Tab",
  }[code];
}
// What a key press means as a shortcut, or nothing if it isn't one yet.
function combo(event, platform) {
  const key = keyOf(event);
  if (!key || event.repeat) return "";
  return [
    event.metaKey && (platform === "darwin" ? "Command" : "Super"),
    event.ctrlKey && "Control",
    event.altKey && "Alt",
    event.shiftKey && "Shift",
  ]
    .filter(Boolean)
    .concat(key)
    .join("+");
}
// Errors cross from the main process with a technical prefix.
const reason = (error) =>
  error.message.replace(/^Error invoking remote method '[^']+': Error: /, "");

// Replies are data. Only bold, lists and web addresses get any formatting.
function inline(text, openLink) {
  return text
    .split(/(\*\*[^*\n]+\*\*|https:\/\/[^\s<>"”)\]]+[^\s<>"”)\].,;:!?])/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4
        ? h("b", null, part.slice(2, -2))
        : part.startsWith("https://")
          ? h(
              "a",
              {
                role: "link",
                tabindex: "0",
                onclick: () => openLink(part),
                onkeydown: (e) => e.key === "Enter" && e.currentTarget.click(),
              },
              part,
            )
          : part,
    );
}
function reply(text, openLink, lang) {
  const node = h(".reply", { tabindex: "0", dir: "auto", lang });
  // A report saved on one line, with its heading and list run together.
  if (!text.includes("\n") && /\s#{1,6}\s/.test(text))
    text = text
      .replace(/\s+(#{1,6}\s)/g, "\n$1")
      .replace(/\s+-\s+(?=\S)/g, "\n- ");
  let list;
  for (const line of text.split("\n")) {
    const item = /^\s*(?:([-*•])|\d+[.)])\s+(.+)/.exec(line);
    if (item) {
      const kind = item[1] ? "ul" : "ol";
      if (list?.localName !== kind) node.append((list = h(kind)));
      list.append(h("li", null, ...inline(item[2], openLink)));
      continue;
    }
    list = null;
    const plain = line.trim().replace(/^#{1,6}\s+/, "");
    if (plain) node.append(h("p", null, ...inline(plain, openLink)));
  }
  return node;
}
