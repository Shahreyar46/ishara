// Plain English that needs no AI: bare shortcuts, polite and misheard ways to
// open an app, window and volume commands. The wording and the matching rules
// follow Mikuda (MIT), src/instant/words.rs. This only reads what was said. The
// step it returns is done by the same code, with the same checks, as any other.

// Said before or after the request itself. Taken off, again and again.
const before = [
  "hey ",
  "ok ",
  "okay ",
  "so ",
  "now ",
  "and ",
  "ishara ",
  "eshara ",
  "please ",
  "can you ",
  "could you ",
  "would you ",
  "will you ",
  "let's ",
  "lets ",
  "let us ",
  "go ahead and ",
  "i want you to ",
  "i want to ",
  "i need you to ",
  "i need to ",
  "i told you to ",
  "i told you ",
  "i said to ",
  "i said ",
  "just ",
];
const after = [" please", " for me", " now", " again"];
// “Can you open Figma from the taskbar, please” is “open figma”.
function bare(words) {
  let text = String(words)
    .replace(/[’‘]/g, "'")
    .replace(/[,?!]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .trim();
  for (;;) {
    const was = text;
    for (const start of before)
      if (text.startsWith(start)) text = text.slice(start.length);
    for (const end of after)
      if (text.endsWith(end)) text = text.slice(0, -end.length);
    text = text.trim();
    if (text === was) return text;
  }
}
// The name in “the Figma app from the bottom task bar”.
function bareName(name) {
  let text = name;
  const from = text.indexOf(" from ");
  if (
    from >= 0 &&
    /\b(?:taskbar|task bar|bar|bottom|desktop|below|start menu|dock)\b/.test(
      text.slice(from + 6),
    )
  )
    text = text.slice(0, from);
  for (let again = true; again;) {
    again = false;
    for (const word of ["the ", "my ", "up "])
      if (text.startsWith(word)) {
        text = text.slice(word.length);
        again = true;
      }
  }
  for (const word of [" app", " application", " window", " program"])
    if (text.endsWith(word)) text = text.slice(0, -word.length);
  return text.trim();
}
// Speech recognition sometimes spells a name out, as in “F-I-G-M-A”.
function unspell(text) {
  return text
    .split(" ")
    .map((word) => {
      const letters = word.split("-");
      return letters.length > 2 && letters.every((l) => l.length === 1)
        ? letters.join("")
        : word;
    })
    .join(" ");
}
// How speech recognition has been heard to write some names.
const heard = {
  fema: "figma",
  female: "figma",
  sigma: "figma",
  "fig ma": "figma",
  calc: "calculator",
  "vs code": "visual studio code",
  "windows settings": "settings",
};
// Letters to change, add or remove to turn one word into the other.
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    let diagonal = row[0];
    row[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const next = Math.min(
        diagonal + (a[i] === b[j] ? 0 : 1),
        row[j] + 1,
        row[j + 1] + 1,
      );
      diagonal = row[j + 1];
      row[j + 1] = next;
    }
  }
  return row[b.length];
}
// The one name that sounds like a misheard `name`: the same first letter, a
// letter or two off, and nothing else as near.
function closest(name, names) {
  // Only plain words: never a path, an address or an option.
  if (name.length < 4 || !/^[\p{L}\p{N} ]+$/u.test(name)) return;
  const near = [...new Set(names)]
    .filter((one) => one[0] === name[0])
    .map((one) => [distance(name, one), one])
    .filter(
      ([far, one]) =>
        far > 0 && far <= (one.length >= 8 ? 2 : 1) + +(name.length === 4),
    )
    .sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  if (near.length === 1) return near[0][1];
  if (near.length > 1 && near[0][0] < near[1][0]) return near[0][1];
}

// Bare words that press one shortcut. “mod” is Ctrl, or Command on a Mac.
const shortcuts = {
  copy: "mod+c",
  paste: "mod+v",
  cut: "mod+x",
  undo: "mod+z",
  redo: ["mod+y", "mod+shift+z"],
  save: "mod+s",
  "select all": "mod+a",
  "close tab": "mod+w",
  "close the tab": "mod+w",
  "close this tab": "mod+w",
  "reopen tab": "mod+shift+t",
  "reopen the tab": "mod+shift+t",
  "reopen closed tab": "mod+shift+t",
  "reopen the closed tab": "mod+shift+t",
  "reopen the last tab": "mod+shift+t",
  "new tab": "mod+t",
  refresh: ["f5", "mod+r"],
  reload: ["f5", "mod+r"],
  "refresh page": ["f5", "mod+r"],
  "reload page": ["f5", "mod+r"],
  "refresh the page": ["f5", "mod+r"],
  "reload the page": ["f5", "mod+r"],
  "refresh this page": ["f5", "mod+r"],
  "reload this page": ["f5", "mod+r"],
  "go back": ["alt+left", "mod+["],
  "go forward": ["alt+right", "mod+]"],
  "zoom in": "mod+=",
  "zoom out": "mod+-",
  "show desktop": "win+d",
  "show the desktop": "win+d",
  "minimize all": "win+d",
  "minimise all": "win+d",
  "minimize everything": "win+d",
  "minimise everything": "win+d",
  "minimize all windows": "win+d",
  "minimise all windows": "win+d",
  "minimize all the windows": "win+d",
  "minimise all the windows": "win+d",
  "switch window": ["alt+tab", "mod+tab"],
  "switch windows": ["alt+tab", "mod+tab"],
};
// “copy that” is “copy”.
const editing = /^(copy|cut|paste|undo|redo|save)(?: (?:it|that|this))?$/;
function shortcutFor(words, platform) {
  const key = editing.exec(words)?.[1] ?? words;
  if (!Object.hasOwn(shortcuts, key)) return;
  const mac = platform === "darwin";
  const chord = [shortcuts[key]].flat()[mac ? 1 : 0] ?? shortcuts[key];
  // Only Windows has a key for the desktop.
  if (chord === "win+d" && platform !== "win32") return;
  return chord.replace("mod", "primary").replace("win", "meta");
}

// Keys for the volume and the music, said as words. A key of Windows only.
const media = [
  [
    /^(?:volume up|turn (?:the )?volume up|turn up (?:the )?volume|(?:increase|raise) (?:the )?volume|louder|turn it up)$/,
    "volumeup",
    5,
  ],
  [
    /^(?:volume down|turn (?:the )?volume down|turn down (?:the )?volume|(?:decrease|lower|reduce) (?:the )?volume|quieter|turn it down)$/,
    "volumedown",
    5,
  ],
  [/^(?:mute|unmute)(?: (?:the )?(?:volume|sound|audio))?$/, "volumemute"],
  [
    /^(?:next (?:song|track)|skip (?:(?:this|the) )?(?:song|track))$/,
    "medianext",
  ],
  [
    /^(?:previous (?:song|track)|last (?:song|track)|play (?:the )?previous (?:song|track))$/,
    "mediaprev",
  ],
  [
    /^(?:(?:play|pause|resume|play or pause|play pause) (?:the )?(?:music|song|video|track|media)|play pause)$/,
    "mediaplay",
  ],
  [/^stop (?:the )?(?:music|song|track|playing music)$/, "mediastop"],
];
function mediaFor(words, platform) {
  if (platform !== "win32") return;
  for (const [pattern, key, times] of media)
    if (pattern.test(words))
      return { action: "press", text: key, ...(times ? { times } : {}) };
}

// “what is open”, answered from the window list.
const listing = new Set([
  "what is open",
  "what's open",
  "whats open",
  "what apps are open",
  "which apps are open",
  "what windows are open",
  "which windows are open",
  "what programs are open",
  "what is running",
  "what's running",
]);

const here =
  /^(?:it|this|that|this window|the window|window|current window|the current window|this app|the app)$/;
// “minimize it”, “restore Slack”, “close all notepad windows”. `resolve` gives
// the exact name of an app, or nothing: a window is never guessed.
function windowFor(words, platform, resolve) {
  if (platform !== "win32") return;
  if (listing.has(words)) return { action: "window", op: "list" };
  const arrange = /^(minimi[sz]e|maximi[sz]e|restore)(?: (.+))?$/.exec(words);
  if (arrange) {
    const op = arrange[1].replace(/i[sz]e$/, "ize");
    const name = arrange[2]?.trim();
    if (!name || here.test(name))
      return { action: "window", op, text: "current" };
    const found = resolve(bareName(name));
    return found && { action: "window", op, text: found };
  }
  if (/^close (?:it|this|that)$/.test(words))
    return { action: "close", text: "current", page: true };
  if (
    /^close (?:this window|the window|window|current window|the current window)$/.test(
      words,
    )
  )
    return { action: "close", text: "current" };
  const every = /^(?:close|quit) all (?:the |my )?(.+?)(?: windows?)?$/.exec(
    words,
  );
  if (
    every &&
    !/^(?:windows?|things?|apps?|tabs?|of them|of it)$/.test(every[1])
  ) {
    const found = resolve(bareName(every[1]));
    // Explorer also draws the desktop and the taskbar's own windows.
    if (found && !/^(?:files|file explorer|explorer)$/i.test(found))
      return { action: "close", text: found, all: true };
  }
}

// Words that open an app. `loose` ones may be misheard; the others only take
// the exact name, because much else can follow “run” or “show”.
const verbs = [
  ["open", true],
  ["launch", true],
  ["start", true],
  ["switch to", true],
  ["switched to", true],
  ["bring up", true],
  ["run", false],
  ["show me", false],
  ["show", false],
  ["i need", false],
];
function openFor(words, { resolve, near }) {
  for (const [verb, loose] of verbs) {
    if (!words.startsWith(verb + " ")) continue;
    let name = words.slice(verb.length + 1);
    if (verb === "i need") name = name.replace(/^an? /, "");
    // “The downloads app” is not the folder.
    const program = / (?:app|application|program)(?: from .*)?$/.test(name);
    name = bareName(name);
    if (!name || name.split(" ").length > 4) return;
    const options = { sites: loose, program };
    // The exact name, then how it has been heard to be written.
    const found = resolve(name, options) ?? resolve(heard[name], options);
    if (found) return { action: "open", text: found };
    // Not an exact name: one that sounds like an app that is here.
    const sounds = loose && !name.includes(" and ") && closest(name, near());
    const match = sounds && resolve(sounds, options);
    return match ? { action: "open", text: match } : undefined;
  }
}

// One request, said plainly. `resolve(name, {sites})` finds an app by its exact
// name, and `near()` lists every name it knows, for the misheard ones.
function understand(words, platform, env) {
  const text = bare(unspell(words));
  const keys = shortcutFor(text, platform);
  if (keys) return { action: "press", text: keys };
  return (
    mediaFor(text, platform) ||
    windowFor(text, platform, env.resolve) ||
    openFor(text, env)
  );
}
module.exports = {
  bare,
  bareName,
  closest,
  distance,
  heard,
  understand,
  unspell,
};
