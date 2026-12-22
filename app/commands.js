const { quickCommand } = require("./languages");
const { shortcut } = require("./shortcuts");
const { windowsApps } = require("./windows-apps");
const { appList, findApp, plain, toEnglish } = require("./installed-apps");
const { understand } = require("./spoken");
const { link, openLinkCommand } = require("./open-links");
const { banglaCommand } = require("./bangla");
const folders = ["desktop", "downloads", "documents", "pictures", "videos"];
const programs = {
  calendar: ["Calendar", "outlookcal:"],
  mail: ["Mail", "mailto:"],
  calculator: ["Calculator", "calc.exe"],
  notes: ["Notes", "notepad.exe"],
  files: ["Finder", "explorer.exe"],
  browser: ["Safari", "https://www.google.com"],
  settings: ["System Settings", "ms-settings:"],
  music: ["Music", "spotify:"],
  camera: ["Photo Booth", "microsoft.windows.camera:"],
  spotify: ["Spotify", "spotify:"],
  chrome: ["Google Chrome", "chrome.exe"],
  slack: ["Slack", "slack:"],
  textedit: ["TextEdit", "notepad.exe"],
  notepad: ["TextEdit", "notepad.exe"],
};
const appNames = [...Object.keys(programs), ...folders];
if (process.platform === "win32")
  appNames.push(...windowsApps.filter((name) => !appNames.includes(name)));
// Names models often use for the same programs.
const aliases = {
  safari: "browser",
  "web browser": "browser",
  "default browser": "browser",
  "google chrome": "chrome",
  "microsoft edge": "edge",
  "microsoft word": "word",
  "microsoft excel": "excel",
  "microsoft teams": "teams",
  "visual studio code": "vscode",
  "vs code": "vscode",
  finder: "files",
  "file explorer": "files",
  "system settings": "settings",
  "system preferences": "settings",
  "photo booth": "camera",
  "apple music": "music",
};
// "Chrome", "Google Chrome.app" and "Safari" mean listed programs.
function appName(text) {
  const name = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\.app$/, "");
  return Object.hasOwn(aliases, name) ? aliases[name] : name;
}
// Every desktop driver accepts these chords.
const chordPattern =
  "(?:(?:primary|ctrl|alt|shift|meta)\\s*\\+\\s*){0,4}(?:[a-z0-9,./=[\\]-]|space|enter|tab|escape|backspace|delete|home|end|left|right|up|down|pageup|pagedown|f(?:[1-9]|1[0-2])|volume(?:up|down|mute)|media(?:next|prev|play|stop))";
const chordOnly = new RegExp("^" + chordPattern + "$", "i");
// Models and people spell the same keys many ways. Map every alias onto a
// canonical chord the drivers and chordPattern already accept.
const aliasKeys = {
  control: "ctrl",
  ctl: "ctrl",
  cmd: "primary",
  command: "primary",
  win: "meta",
  windows: "meta",
  super: "meta",
  os: "meta",
  gui: "meta",
  option: "alt",
  opt: "alt",
  return: "enter",
  cr: "enter",
  esc: "escape",
  del: "delete",
  bs: "backspace",
  spacebar: "space",
  "space bar": "space",
  arrowup: "up",
  arrow_up: "up",
  "arrow up": "up",
  arrowdown: "down",
  arrow_down: "down",
  "arrow down": "down",
  arrowleft: "left",
  arrow_left: "left",
  "arrow left": "left",
  arrowright: "right",
  arrow_right: "right",
  "arrow right": "right",
  pgup: "pageup",
  page_up: "pageup",
  "page up": "pageup",
  prior: "pageup",
  pgdn: "pagedown",
  page_down: "pagedown",
  "page down": "pagedown",
  next: "pagedown",
  equal: "=",
  equals: "=",
  minus: "-",
  dash: "-",
  hyphen: "-",
  comma: ",",
  period: ".",
  dot: ".",
  slash: "/",
  forwardslash: "/",
  bracketleft: "[",
  leftbracket: "[",
  bracketright: "]",
  rightbracket: "]",
};
// Empty components stay in the result so chordOnly and the drivers reject
// "+delete", "ctrl++a" and "ctrl+enter+" instead of dropping them. A literal
// plus stays unsupported: unshifted "=" types "=" on a US layout.
function normalizeShortcut(value) {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*\+\s*/g, "+")
    .split("+")
    .map((part) => (Object.hasOwn(aliasKeys, part) ? aliasKeys[part] : part))
    .join("+");
}

// Workflows also accept these prefixes but their values are case-sensitive.
function withoutCommandPrefix(input) {
  return input
    .replace(/^(?:hey,?\s+)?(?:[ie]sh(?:a|aa)ra|ইশারা),?\s+/i, "")
    .replace(/^(?:please,?\s+)?(?:can|could)\s+you\s+/i, "")
    .replace(/^please,?\s+/i, "");
}
function spoken(input) {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .trim()
    .replace(/\s+/g, " ");
  return withoutCommandPrefix(text).replace(/,? please$/, "");
}
const chineseCommands = (language = "auto") =>
  ["auto", "zh", "zh-Hans", "zh-Hant"].includes(language);
const arrows = { 左: "left", 右: "right", 上: "up", 下: "down" };

// “Type apples in the search box, then press Enter” is a task for an AI, not
// words to type as they are.
const elsewhere =
  /\b(?:in|into|on) (?:the|my|this) [^.!?]{0,60}\b(?:box|field|bar|area|form|cell|column|window|app|document)\b|,? (?:and )?then (?:click|press|open|type|select|choose|send|submit|save|scroll|go)\b/i;
// Sites people open by name, as an app would be. Said in Bangla too.
const knownSites = {
  facebook: "facebook.com",
  messenger: "messenger.com",
  youtube: "youtube.com",
  gmail: "mail.google.com",
  google: "google.com",
  wikipedia: "wikipedia.org",
  linkedin: "linkedin.com",
  instagram: "instagram.com",
  twitter: "x.com",
  github: "github.com",
  chatgpt: "chatgpt.com",
  netflix: "netflix.com",
  ফেসবুক: "facebook.com",
  মেসেঞ্জার: "messenger.com",
  ইউটিউব: "youtube.com",
  জিমেইল: "mail.google.com",
  গুগল: "google.com",
  উইকিপিডিয়া: "wikipedia.org",
  লিংকডইন: "linkedin.com",
  লিঙ্কডইন: "linkedin.com",
  ইনস্টাগ্রাম: "instagram.com",
  টুইটার: "x.com",
  গিটহাব: "github.com",
  চ্যাটজিপিটি: "chatgpt.com",
  নেটফ্লিক্স: "netflix.com",
};
const knownSite = (name) => {
  const key = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s*(?:-এ|এ|তে|টা|টাকে)$/u, "");
  if (Object.hasOwn(knownSites, key)) return link(knownSites[key]);
  // “ফেসবুকে”: the site's name with the vowel sign of “to”.
  const bare = key.replace(/ে$/u, "");
  return Object.hasOwn(knownSites, bare) ? link(knownSites[bare]) : null;
};
// “Facebook” for https://facebook.com/, as a person says it.
const spelled = {
  github: "GitHub",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  chatgpt: "ChatGPT",
};
function siteLabel(address) {
  const host = /^https?:\/\/(?:www\.)?(.+?)\/?$/i.exec(address)?.[1];
  const key =
    host &&
    Object.keys(knownSites).find(
      (k) => /^[a-z]+$/.test(k) && knownSites[k] === host,
    );
  return key ? spelled[key] || key[0].toUpperCase() + key.slice(1) : "";
}
// The exact name of a program or installed app, as the open step wants it.
// A web address is not one unless `sites` is true.
function exactName(name, platform, { sites = false, program = false } = {}) {
  if (typeof name !== "string" || !name) return;
  const key = appName(toEnglish(name));
  if (
    Object.hasOwn(programs, key) ||
    (!program && folders.includes(key)) ||
    (platform === "win32" && windowsApps.includes(key))
  )
    return key;
  const app = findApp(name, true);
  if (app) return app.name;
  return sites ? knownSite(name) || undefined : undefined;
}
// Every name an app is known by here, for hearing a misheard one.
function knownNames(platform) {
  return [
    ...appList().map(plain),
    ...Object.keys(programs),
    ...(platform === "win32" ? windowsApps : []),
  ].filter((name) => !folders.includes(name));
}
function local(input, language, platform = process.platform) {
  const typed = /^type ([\s\S]+)$/i.exec(input.trimStart());
  if (typed && typed[1].trim() && !elsewhere.test(typed[1]))
    return { action: "type", text: typed[1] };
  const label = /^label ([\s\S]+)$/i.exec(input.trim());
  if (label) return { action: "label", text: label[1], x: 500, y: 400 };
  if (chineseCommands(language)) {
    if (
      /^(?:打开|打開|开启|開啟) *(?:Google +)?Chrome[。！.!]?$/i.test(
        input.trim(),
      )
    )
      return { action: "open", text: "chrome" };
    const arrow = /^按下?向([左右上下])[键鍵][。！.!]?$/.exec(input.trim());
    if (arrow) return { action: "press", text: arrows[arrow[1]] };
  }
  const text = spoken(input);
  // "Open up Safari", "open the calculator app" and "open my pictures folder".
  const open =
    /^open (?:up )?(?:(?:my|the) )?([a-z ]+?)(?: (app|folder))?$/.exec(text);
  if (open) {
    const name = appName(open[1]);
    const kind = open[2];
    if (
      (kind !== "app" && folders.includes(name)) ||
      (kind !== "folder" &&
        (Object.hasOwn(programs, name) ||
          (platform === "win32" && windowsApps.includes(name))))
    )
      return { action: "open", text: name };
  }
  const site = openLinkCommand(withoutCommandPrefix(input.trim()));
  if (site) return site;
  // "Open facebook.com in Chrome": a site, in the browser it opens in anyway.
  const inBrowser = /^open (.+?) in (?:google )?chrome$/.exec(text)?.[1];
  if (inBrowser && link(inBrowser))
    return { action: "open", text: link(inBrowser) };
  const found = webSearch(text);
  if (found) return found;
  const step = shortcut(text, platform);
  if (step) return step;
  // “Go to Facebook”, “facebook-এ যাও”: only a site Ishara knows by name.
  const going =
    /^go to (?:the )?(.+)$/.exec(text)?.[1] ||
    /^(.+?)\s*(?:যাও|চলো|ঢোকো)$/u.exec(text.replace(/[।.!]+$/u, ""))?.[1];
  const goSite = going && knownSite(going);
  if (goSite) return { action: "open", text: goSite };
  const named =
    /^open (?:up )?(?:(?:my|the) )?(.+?)(?: app)?$/.exec(text)?.[1] ||
    /^(.+?)\s+(?:খোলো|খুলো|খুলুন|খোল|খুলে দাও|ওপেন করো|ওপেন কর|खोलो|खोलें|खोल दो|खोलिए|khol[oa]|khul[oa]|open koro)$/u.exec(
      text.replace(/।+$/u, ""),
    )?.[1];
  if (named) {
    const name = appName(toEnglish(named));
    if (Object.hasOwn(programs, name)) return { action: "open", text: name };
    const app = findApp(named, true);
    if (app) return { action: "open", text: app.name };
    const site = knownSite(named);
    if (site) return { action: "open", text: site };
  }
  const closing =
    platform === "win32" &&
    (/^(?:close|quit|exit|turn off) (?:(?:my|the) )?(.+?)(?: (?:app|window))?$/.exec(
      text,
    )?.[1] ||
      /^(.+?)(?:\s*(?:টাকে|টা|কে))?(?:\s+(?:অ্যাপ|app)(?:টা|টাকে)?)?\s+(?:বন্ধ|অফ|ক্লোজ|off|close|bondho|bandho)\s*(?:করো|কর|করুন|করে দাও|করে দিন|kor[oa]?|korun|kore dao)$/u.exec(
        text.replace(/।+$/u, ""),
      )?.[1]);
  if (closing) {
    const name = appName(toEnglish(closing));
    if (Object.hasOwn(programs, name)) return { action: "close", text: name };
    const app = findApp(closing, true);
    if (app) return { action: "close", text: app.name };
    // A name from the Bangla table is certain even when the app isn't
    // installed: only a window of that app is looked for, never another.
    if (toEnglish(closing) !== closing && /^[a-z0-9 +#]+$/.test(name))
      return { action: "close", text: name };
    // “Close Facebook”: the browser tab that shows it.
    const site = knownSite(closing);
    if (site) return { action: "close", text: site };
  }
  // Keep punctuation keys (press primary+.) intact and accept key aliases.
  // Normalize and validate each candidate in order: the raw text, then
  // prefixes stripped with the literal period kept, then the spoken form.
  // An invalid candidate falls through, so negations and added actions that
  // merely contain "press ..." stay rejected.
  const key = /^press ([\s\S]+)$/i;
  const spaced = input.trim().replace(/\s+/g, " ");
  for (const candidate of [input.trim(), withoutCommandPrefix(spaced), text]) {
    const chord = key.exec(candidate);
    if (!chord) continue;
    const press = normalizeShortcut(chord[1]);
    if (chordOnly.test(press)) return { action: "press", text: press };
  }
  const plainly = understand(text, platform, {
    resolve: (name, options) => exactName(name, platform, options),
    near: () => knownNames(platform),
  });
  if (plainly) return plainly;
  if (text === "click") return { action: "click" };
  const record = /^record (\d+)(?: seconds?)?$/.exec(text);
  if (record) return { action: "record", seconds: +record[1] };
  return quickCommand(input, language);
}

// "Search YouTube for lofi music" opens the results page at once, as
// Mikuda's does. A search about the screen ("this page", "my files"), inside
// an app ("in figma") or in a box is left to an AI.
const searchSites = {
  google: "https://www.google.com/search?q=",
  youtube: "https://www.youtube.com/results?search_query=",
};
const inAppSearch = [
  "figma",
  "outlook",
  "gmail",
  "slack",
  "teams",
  "notion",
  "spotify",
  "discord",
  "whatsapp",
  "telegram",
  "vscode",
  "settings",
  "files",
  "explorer",
  "word",
  "excel",
];
function webSearch(text) {
  let site = "google";
  let rest = text;
  // "open chrome and search cats", "open youtube and search lofi"
  const opened = /^(?:open|go to) (.+?) and (.+)$/.exec(text);
  if (opened) {
    const name = opened[1].replace(/\.com$/, "");
    if (name === "youtube") site = "youtube";
    else if (
      !["chrome", "google chrome", "google", "edge", "browser"].includes(name)
    )
      return null;
    rest = opened[2];
  }
  let query;
  const bangla =
    /^(?:(ইউটিউবে|ইউটিউব এ|youtube e|youtube এ|youtube-এ|গুগলে|গুগল এ|google e|google এ|google-এ) )?(.+?) (?:সার্চ করো|সার্চ কর|সার্চ করুন|খোঁজো|খুঁজো|খোঁজ|খুঁজে দাও|search koro|search kor)$/u.exec(
      text.replace(/।+$/u, ""),
    );
  if (bangla) {
    if (/ইউটিউব|youtube/.test(bangla[1] ?? "")) site = "youtube";
    query = bangla[2];
  } else {
    const verb = [
      "search youtube for ",
      "search google for ",
      "search on google for ",
      "search for ",
      "search ",
      "google ",
    ].find((one) => rest.startsWith(one));
    if (!verb) return null;
    if (verb.includes("youtube")) site = "youtube";
    query = rest.slice(verb.length);
  }
  const place = / (?:on|in) (youtube|google|chrome)$/.exec(query);
  if (place) {
    site = place[1] === "youtube" ? "youtube" : "google";
    query = query.slice(0, place.index);
  }
  query = query.trim();
  if (!query || elsewhere.test(" " + query)) return null;
  if (/(?:^| )(?:this|here|my|আমার|এই|এখানে)(?: |$)/u.test(query)) return null;
  const inside = / (?:in|on) (?:the )?([a-z ]+)$/.exec(query)?.[1];
  if (inside) {
    const name = appName(inside.replace(/ app$/, ""));
    if (
      inAppSearch.includes(name) ||
      Object.hasOwn(programs, name) ||
      windowsApps.includes(name) ||
      findApp(inside, true)
    )
      return null;
  }
  return {
    action: "open",
    text: searchSites[site] + encodeURIComponent(query).replace(/%20/g, "+"),
  };
}
// The site and words of a results page webSearch() opened, for what Ishara
// says when it is done.
function searched(href) {
  const url = URL.parse(href);
  if (!url) return null;
  if (url.host === "www.youtube.com" && url.pathname === "/results")
    return { site: "YouTube", query: url.searchParams.get("search_query") };
  if (url.host === "www.google.com" && url.pathname === "/search")
    return { site: "Google", query: url.searchParams.get("q") };
  return null;
}

// What Ishara says once an instant command is done: "Opened Calculator",
// not "Done". Said aloud when the request was spoken.
const titled = (name) =>
  String(name)
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
// A request in Bangla gets its answer in Bangla, whatever the language of
// the windows. Anything else answers in the menu language.
function answersIn(request, tr) {
  if (!/[\u0985-\u09b9]/.test(request)) return tr;
  const { translate } = require("./i18n");
  return (text, values) => translate("bn", text, values);
}
// A built-in scroll goes to the middle of the window in front, as Mikuda's
// does. Where the person's mouse rests may be a side column of the page, which
// scrolls on its own or not at all. `list` holds the windows with their
// places as parts of the screen, as privacy.look() gives them.
function aimScroll(step, list, front) {
  if (step.action !== "scroll" || step.x != null) return step;
  const rect = list?.find((w) => w.id === front)?.rect;
  if (!rect) return step;
  const at = (start, size) =>
    Math.round(Math.min(999, Math.max(0, (start + size / 2) * 1000)));
  return { ...step, x: at(rect.x, rect.w), y: at(rect.y, rect.h) };
}
// What a key said as words has done, in the words of the request.
const pressed = {
  "primary+c": (tr) => tr("Copied"),
  "primary+v": (tr) => tr("Pasted"),
  "primary+x": (tr) => tr("Cut"),
  "primary+z": (tr) => tr("Undone"),
  "primary+y": (tr) => tr("Redone"),
  "primary+shift+z": (tr) => tr("Redone"),
  "primary+s": (tr) => tr("Saved"),
  "primary+a": (tr) => tr("Selected all"),
  "primary+w": (tr) => tr("Closed the tab"),
  "primary+shift+t": (tr) => tr("Reopened the tab"),
  "primary+t": (tr) => tr("Opened a new tab"),
  f5: (tr) => tr("Refreshed"),
  "primary+r": (tr) => tr("Refreshed"),
  "alt+left": (tr) => tr("Went back"),
  "primary+[": (tr) => tr("Went back"),
  "alt+right": (tr) => tr("Went forward"),
  "primary+]": (tr) => tr("Went forward"),
  "primary+=": (tr) => tr("Zoomed in"),
  "primary+-": (tr) => tr("Zoomed out"),
  "meta+d": (tr) => tr("Showed the desktop"),
  "alt+tab": (tr) => tr("Switched window"),
  volumeup: (tr) => tr("Volume up"),
  volumedown: (tr) => tr("Volume down"),
  volumemute: (tr) => tr("Toggled mute"),
  medianext: (tr) => tr("Next track"),
  mediaprev: (tr) => tr("Previous track"),
  mediaplay: (tr) => tr("Played or paused"),
  mediastop: (tr) => tr("Stopped the music"),
};
function saidWindow({ op, text }, tr) {
  const name = text === "current" ? null : { name: titled(text) };
  if (op === "minimize")
    return name ? tr("Minimized {name}", name) : tr("Minimized the window");
  if (op === "maximize")
    return name ? tr("Maximized {name}", name) : tr("Maximized the window");
  if (op === "restore")
    return name ? tr("Restored {name}", name) : tr("Restored the window");
  return tr("Done");
}
function said(step, tr) {
  if (!step) return tr("Done");
  if (step.action === "chain")
    return step.steps.map((one) => said(one, tr)).join(" · ");
  const { action, text } = step;
  if (action === "open" && text) {
    const search = searched(text);
    if (search?.query) return tr("Searched {site} for {query}", search);
    const site = /^https?:\/\/(?:www\.)?(.+?)\/?$/i.exec(text);
    return tr("Opened {name}", {
      name: siteLabel(text) || (site ? site[1] : titled(text)),
    });
  }
  if (action === "close" && step.all)
    return tr("Closed all {name} windows", { name: titled(text) });
  if (action === "close" && step.page) return tr("Closed it");
  if (action === "close")
    return text && text !== "current"
      ? tr("Closed {name}", { name: siteLabel(text) || titled(text) })
      : tr("Closed the window");
  if (action === "window") return saidWindow(step, tr);
  if (action === "scroll") {
    if (step.dx > 0) return tr("Scrolled right");
    if (step.dx < 0) return tr("Scrolled left");
    return step.dy < 0 ? tr("Scrolled up") : tr("Scrolled down");
  }
  if (action === "press" && Object.hasOwn(pressed, text))
    return pressed[text](tr);
  if (action === "press" && text)
    return tr("Pressed {keys}", {
      keys: text
        .split("+")
        .map((k) => (k.length === 1 ? k.toUpperCase() : titled(k)))
        .join("+"),
    });
  if (action === "type") return tr("Typed it");
  return tr("Done");
}

// “Open Notepad and type good morning”: an installed app, opened afresh, and
// words typed into it once it is in front. Words that point at something on
// the screen (“the text from this page”) need the AI to look first.
const pointsAtScreen =
  /\b(?:this|that|these|those|here|above|below|screen|page|selected|clipboard)\b|এই|ওই|এখানে|স্ক্রিন/iu;
function openAndType(input, language) {
  const text = input.trim().replace(/[.!।]+$/u, "");
  const parts =
    /^(.+?)\s*(?:,\s*)?\b(?:and then|then|and)\s+type\s+([\s\S]+)$/i.exec(
      text,
    ) ||
    /^(.+?)\s*(?:,|এবং|আর|তারপর)?\s*(?:লেখো|লিখো|লিখে দাও|টাইপ করো)\s+([\s\S]+)$/u.exec(
      text,
    ) ||
    (() => {
      const m =
        /^(.+?)\s+খুলে\s+([\s\S]+?)\s+(?:লেখো|লিখো|লিখে দাও|টাইপ করো)$/u.exec(
          text,
        );
      return m && [m[0], m[1] + " খোলো", m[2]];
    })();
  if (!parts) return;
  const words = parts[2].trim();
  if (!words || elsewhere.test(words) || pointsAtScreen.test(words)) return;
  const open = local(parts[1], language);
  const name = open?.action === "open" && open.text;
  if (!name || link(name) || folders.includes(name)) return;
  if (!Object.hasOwn(programs, name) && !windowsApps.includes(name)) return;
  return {
    action: "chain",
    steps: [
      { action: "open", text: name, fresh: true },
      { action: "type", text: words, into: name },
    ],
  };
}

// Resolve a short follow-up only after a successful local scroll. Never infer
// clicks, target coordinates, or a direction from a model's previous actions.
class LocalCommands {
  constructor(now = () => performance.now()) {
    this.now = now;
  }
  reset() {
    this.previous = null;
  }
  // "Open facebook.com and scroll down": up to three built-in commands joined
  // by "and" or "then" run one after the other, with no AI. If any part isn't
  // a built-in command, the whole request goes to the AI.
  chain(input, language) {
    if (/^type /i.test(input.trimStart())) return;
    const typing = openAndType(input, language);
    if (typing) return typing;
    const parts = input
      .trim()
      .replace(/[.!?]+$/, "")
      .split(/\s*(?:,\s*)?\b(?:and then|then|and)\b\s*|\s*,\s*/i)
      .filter(Boolean);
    if (parts.length < 2 || parts.length > 3) return;
    const steps = parts.map((part) => local(part, language));
    if (steps.every((s) => ["open", "scroll", "press"].includes(s?.action)))
      return { action: "chain", steps };
  }
  match(input, language = "auto", platform = process.platform) {
    const previous = this.previous;
    this.reset();
    // A clear Bangla command is said in English first. If the built-in
    // commands don't know that, it goes on as it was said.
    const english = banglaCommand(input);
    if (english) {
      const step =
        local(english, language, platform) ?? this.chain(english, language);
      if (step) return step;
    }
    if (
      previous &&
      this.now() - previous.at < 15000 &&
      (/^(?:a little more|a bit more|scroll a little more|আরেকটু)$/.test(
        spoken(input),
      ) ||
        (chineseCommands(language) &&
          /^(?:再滚动一点|再滾動一點|再捲動一點)[。！？.!?]?$/.test(
            input.trim(),
          )))
    )
      return { action: "scroll", dy: previous.direction * 200 };
    if (
      previous &&
      this.now() - previous.at < 15000 &&
      /^(?:again|once more|same again|আবার|আবার করো)$/.test(spoken(input))
    )
      return { action: "scroll", dy: previous.dy };
    return local(input, language, platform) ?? this.chain(input, language);
  }
  completed(step) {
    if (step.action === "chain") step = step.steps.at(-1);
    if (step.action === "scroll" && step.dy)
      this.previous = {
        at: this.now(),
        direction: Math.sign(step.dy),
        dy: step.dy,
      };
  }
}
const actions = [
  "open",
  "close",
  "browse",
  "move",
  "click",
  "double_click",
  "right_click",
  "middle_click",
  "drag",
  "sketch",
  "scroll",
  "press",
  "type",
  "label",
  "box",
  "circle",
  "line",
  "arrow",
  "checklist",
  "copy_region",
  "zoom",
  "record",
  "wait",
  "find",
  "open_file",
  "show_file",
  "space",
  "clear",
  "tidy",
  "untidy",
  "mail",
  "hand",
];
// These work on files directly, without the screen or the mouse.
const fileActions = [
  "find",
  "open_file",
  "show_file",
  "space",
  "clear",
  "tidy",
  "untidy",
];
const fileKinds = [...Object.keys(require("./files").kinds), "folder"];
const colors = ["green", "red", "yellow", "blue", "white"];
const sizes = ["small", "normal", "big"];
const { effects } = require("./controls/cost");
const { readSketch } = require("./sketch");
const number = { type: "number", minimum: 0, maximum: 1000 };
// Room for the separate lines of a drawing. Every step is still checked on its
// own, and Stop or a moved mouse ends the rest.
const maxSteps = 24;
const tool = {
  type: "function",
  name: "desktop",
  description: `Perform 1–${maxSteps} ordered actions per call, including waits. All positions and dimensions use 0 to 1000 on each axis. Inspect the new screen before the next batch.`,
  parameters: {
    type: "object",
    required: ["steps"],
    properties: {
      answer: {
        type: "string",
        description:
          "Only if these steps surely finish the whole request and nothing has to be read or checked afterwards, such as opening an app, pressing a key or typing a text: the short final reply in the person's language. It is shown if every step visibly worked, and you are not asked again. Never with sending, paying, deleting, files, browse, drawings or a question.",
      },
      steps: {
        type: "array",
        minItems: 1,
        maxItems: maxSteps,
        items: {
          type: "object",
          required: ["action", "effect"],
          properties: {
            action: { type: "string", enum: actions },
            x: number,
            y: number,
            w: number,
            h: number,
            to_x: { ...number, description: "Where a drag or arrow ends." },
            to_y: number,
            path: {
              type: "array",
              maxItems: 60,
              items: { type: "array", items: number, minItems: 2, maxItems: 2 },
              description:
                "For a drag along a curve: the points [x, y] between its start and end, such as 12 to 40 points around a circle. Draw each separate line with its own drag.",
            },
            expect: {
              type: "string",
              maxLength: 120,
              description:
                "Words of the window title or of a control name that must show after this step. Ishara checks it itself and stops the batch if they do not appear, so you need not look first. Field contents are never read, so never expect them.",
            },
            times: {
              type: "integer",
              description:
                "How often to press a key or click the same spot, 1–20, such as an arrow that adds one each time. Default 1.",
            },
            color: {
              type: "string",
              enum: colors,
              description: "Color of a drawing.",
            },
            size: {
              type: "string",
              enum: sizes,
              description: "Size of the words in a drawing.",
            },
            done: {
              type: "integer",
              description: "How many lines of a checklist are finished.",
            },
            text: {
              type: "string",
              description:
                "Literal typing, label, shortcut, checklist with one item per line, or app name: " +
                appNames.join(", ") +
                (process.platform === "linux"
                  ? ""
                  : ", or the name of any other app installed here") +
                ". For a click: the label of the target, exactly as in the list of controls, if it is there. For browse: a web address, words to search for, current or show. For close: the app whose window to close, or current. For sketch: the whole picture as SVG path, circle, ellipse, line, polyline, polygon or rect elements.",
            },
            to: {
              type: "string",
              description:
                "For hand: the colleague's name. For mail: the name as it would be written in the address book, in Latin letters, or an address the person gave.",
            },
            subject: {
              type: "string",
              description: "For mail: a short fitting subject.",
            },
            kind: {
              type: "string",
              enum: fileKinds,
              description: "For find: only files of this kind.",
            },
            sort: {
              type: "string",
              enum: ["newest", "largest"],
              description: "For find. Default newest.",
            },
            place: {
              type: "string",
              description:
                "For find and tidy: desktop, downloads, documents, pictures, videos, or a drive such as D:. Give it for find only when the person names that place; without it find searches everywhere.",
            },
            numbers: {
              type: "array",
              maxItems: 20,
              items: { type: "integer" },
              description:
                "For open_file and show_file: one number from the last list. For clear: the numbers the person agreed to.",
            },
            dy: {
              type: "integer",
              description: "Scroll amount. Positive down.",
            },
            dx: {
              type: "integer",
              description: "Sideways scroll amount. Positive right.",
            },
            seconds: {
              type: "number",
              description: "Recording length, 1–15 seconds",
            },
            effect: {
              type: "string",
              enum: effects,
              description:
                "What this step itself causes. pay: buys, books or orders. delete: removes anything. send: sends, posts, publishes or shares. move: moves or renames files. run: runs a command. agree: accepts terms, installs or grants access. Otherwise none. Ishara asks the person first.",
            },
          },
        },
      },
    },
  },
};
const drawings = ["label", "box", "circle", "line", "arrow", "checklist"];
// Only a person’s own words may open an address in their browser. An AI could
// hide something in it, and it has Ishara’s browser for websites.
// A built-in command matched from the person's own spoken words. Like a
// typed one, it may open a site.
const heardStep = (step) => validate([step], true);
// English words for an AI's Bangla answer, said when this computer has no
// Bangla voice, so the person still hears that the work is done.
function englishTwin(text, acted, kind) {
  if (typeof text !== "string" || !/[\u0980-\u09FF]/.test(text))
    return undefined;
  if (!acted) return "The answer is on screen.";
  return kind === "done" ? "Done." : "Done. The details are on screen.";
}
// The AI ends a Bangla answer with “Say: …” in English, for a computer with
// no Bangla voice. That line is said, never shown.
function splitSay(message) {
  const found = /\s*\bSay:\s*([^\n]{1,300})\s*$/.exec(message || "");
  const text = found ? message.slice(0, found.index).trim() : "";
  if (!found || !text) return { text: message, say: "" };
  return { text, say: found[1].trim() };
}
// Some models write notes on their work, then “Answer: …”. Only the answer
// is shown and said.
function onlyAnswer(message) {
  const at = String(message || "").lastIndexOf("Answer:");
  if (at < 0 || (at > 0 && !/[\s.!?।]/u.test(message[at - 1]))) return message;
  const answer = message.slice(at + "Answer:".length).trim();
  return answer || message;
}
function validate(steps, own = false) {
  if (!Array.isArray(steps) || !steps.length || steps.length > maxSteps)
    throw Error(`Expected 1–${maxSteps} actions`);
  for (const s of steps) {
    // Moving a window is only for a person's own words, never an AI's.
    if (own && s?.action === "window") {
      if (!["minimize", "maximize", "restore", "list"].includes(s.op))
        throw Error("Unsupported action");
      if (s.op !== "list")
        s.text =
          typeof s.text === "string" && s.text.trim() && s.text.length <= 100
            ? s.text
            : "current";
      continue;
    }
    if (!s || !actions.includes(s.action)) throw Error("Unsupported action");
    // Small models often put a drawing’s caption in “label”.
    if (drawings.includes(s.action) && s.text == null)
      if (typeof s.label === "string") s.text = s.label;
    // Only the words of “expect” are compared, so punctuation such as
    // Bangla’s “।” becomes a space. An empty check is dropped rather than
    // failing the whole batch; it can only stop a step, never start one.
    if (s.expect !== undefined) {
      let words =
        typeof s.expect === "string"
          ? s.expect.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()
          : "";
      if (words.length > 120)
        words = words.slice(0, 121).replace(/\s+\S*$/, "");
      if (words) s.expect = words;
      else delete s.expect;
    }
    const { action: a, x, y, w, h } = s;
    if (
      ["open", "browse", "type", "press", "label", "sketch"].includes(a) &&
      (typeof s.text !== "string" || !s.text || s.text.length > 5000)
    )
      throw Error("Invalid text");
    if (a === "open" && own && link(s.text)) s.text = link(s.text);
    else if (a === "open") {
      const name = appName(s.text);
      const other = !appNames.includes(name) && findApp(s.text);
      if (!other && !appNames.includes(name)) throw Error("Unsupported app");
      s.text = other ? other.name : name;
    }
    if (a === "mail") {
      const short = (value, most) =>
        typeof value === "string"
          ? value.replace(/\s+/g, " ").trim().slice(0, most)
          : "";
      s.to = short(s.to, 120);
      s.subject = short(s.subject, 200);
      if (!s.to || typeof s.text !== "string" || !s.text.trim())
        throw Error("Invalid text: mail needs to, subject and text");
      if (s.text.length > 4000) throw Error("Invalid text");
      if (steps.length > 1)
        throw Error("Unsupported action: send mail as the only step");
      continue;
    }
    if (a === "hand") {
      if (typeof s.to !== "string" || !s.to.trim() || s.to.length > 40)
        throw Error("Invalid text: hand needs to and text");
      if (typeof s.text !== "string" || !s.text.trim() || s.text.length > 2000)
        throw Error("Invalid text");
      continue;
    }
    if (fileActions.includes(a)) {
      if (s.text != null && (typeof s.text !== "string" || s.text.length > 200))
        throw Error("Invalid text");
      if (!fileKinds.includes(s.kind)) delete s.kind;
      if (s.sort !== "largest") delete s.sort;
      if (typeof s.place !== "string") delete s.place;
      const numbers = [s.numbers ?? s.number ?? []].flat();
      if (!numbers.every((n) => Number.isInteger(n) && n > 0 && n < 100))
        throw Error("Invalid text");
      s.numbers = numbers;
      continue;
    }
    if (a === "close") {
      if (typeof s.text !== "string" || !s.text.trim() || s.text.length > 100)
        s.text = "current";
      if (process.platform !== "win32")
        throw Error("Unsupported action: press primary+q instead");
      // Only a person's own words close a page or every window of an app.
      if (!own || s.text === "current") delete s.all;
      if (!own || s.text !== "current") delete s.page;
      if (s.all !== true) delete s.all;
      if (s.page !== true) delete s.page;
    }
    if (a === "press") {
      s.text = normalizeShortcut(s.text);
      // This is what the shortcut does, and a window can be closed directly.
      if (s.text === "alt+f4" && process.platform === "win32") {
        Object.assign(s, { action: "close", text: "current" });
        continue;
      }
      if (!chordOnly.test(s.text)) throw Error("Unsupported shortcut");
      if (
        /(?:volume|media)[a-z]+$/.test(s.text) &&
        process.platform !== "win32"
      )
        throw Error("Unsupported shortcut");
      s.times ??= 1;
      if (!Number.isInteger(s.times) || s.times < 1 || s.times > 20)
        throw Error("Press a key 1–20 times");
      if (s.times === 1) delete s.times;
    }
    if (a === "click") {
      if (!Number.isInteger(s.times) || s.times < 2) delete s.times;
      else s.times = Math.min(20, s.times);
    }
    if (["drag", "arrow"].includes(a)) {
      if (
        ![x, y, s.to_x, s.to_y].every(
          (n) => Number.isFinite(n) && n >= 0 && n <= 1000,
        )
      )
        throw Error("Invalid position");
      if (a === "drag") {
        s.path ??= [];
        if (
          !Array.isArray(s.path) ||
          s.path.length > 60 ||
          !s.path.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1000),
          )
        )
          throw Error("Invalid position");
        // A closed curve ends where it starts.
        if (!s.path.length && Math.hypot(s.to_x - x, s.to_y - y) < 2)
          throw Error("A drag needs two places");
        if (!s.path.length) delete s.path;
      }
    }
    if (a === "checklist") {
      if (typeof s.text !== "string" || !s.text.trim() || s.text.length > 1000)
        throw Error("Invalid text");
      if (!Number.isInteger(s.done) || s.done < 0) s.done = 0;
    }
    if (drawings.includes(a)) {
      // A wrong color is not worth losing a drawing for.
      if (!colors.includes(s.color)) delete s.color;
      if (!sizes.includes(s.size)) delete s.size;
    }
    if (a === "scroll") {
      if (Number.isInteger(s.dx) && s.dy == null) s.dy = 0;
      if (
        !Number.isInteger(s.dy) ||
        Math.abs(s.dy) > 3000 ||
        (s.dx != null && (!Number.isInteger(s.dx) || Math.abs(s.dx) > 3000))
      )
        throw Error("Invalid scroll amount");
    }
    if (
      a === "record" &&
      (!Number.isInteger(s.seconds) || s.seconds < 1 || s.seconds > 15)
    )
      throw Error("Record 1–15 seconds");
    if (
      ["move", "label", "checklist", "copy_region", "zoom"].includes(a) ||
      ["line", "box", "circle"].includes(a) ||
      x != null ||
      y != null
    ) {
      if (![x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1000))
        throw Error("Invalid position");
    }
    if (
      ["box", "circle", "line", "copy_region", "zoom", "sketch"].includes(a) &&
      (![w, h].every((n) => Number.isFinite(n) && n > 0) ||
        x + w > 1000 ||
        y + h > 1000)
    )
      throw Error("Invalid region");
    if (a === "sketch") readSketch(s.text);
  }
  return steps;
}
module.exports = {
  englishTwin,
  onlyAnswer,
  splitSay,
  heardStep,
  said,
  siteLabel,
  aimScroll,
  answersIn,
  drawings,
  fileActions,
  chineseCommands,
  spoken,
  withoutCommandPrefix,
  local,
  normalizeShortcut,
  LocalCommands,
  programs,
  folders,
  validate,
  tool,
  maxSteps,
};
