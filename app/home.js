// Ishara's window: what is happening, what happened lately and the field at
// the bottom. The team has its own page, with its list beside it. See design/COMPONENTS.md, “Home window”.
const $ = (id) => document.getElementById(id);
$("mic").append(draw("mic"), h("span"));
$("send").prepend(draw("send"));
$("stop").append(draw("stop"));
$("brain").onclick = () => openSettings("ai");
for (const [id, name] of [
  ["nav-home", "home"],
  ["nav-team", "team"],
  ["nav-history", "history"],
  ["nav-help", "help"],
  ["nav-settings", "gear"],
])
  $(id).append(draw(name), h("span"));

let state,
  clock,
  shown = "",
  // Which section the rail shows, and whom in the team.
  page = "home",
  picked = "";
// Short, so someone can see at a glance what Ishara is good for.
const ideas = [
  "Open Chrome and tell me today’s top news",
  "Open Calculator and work out 2,450 × 18",
  "Make a folder called Trips in my Documents",
];
const results = {
  done: "Done",
  stopped: "Stopped",
  paused: "Paused",
  problem: "That didn’t work",
};
const seconds = (ms) => {
  const s = ms / 1000;
  if (s < 10) return tr("{seconds} s", { seconds: s.toFixed(1) });
  if (s < 60) return tr("{seconds} s", { seconds: Math.round(s) });
  const minutes = Math.floor(s / 60);
  return minutes + ":" + String(Math.round(s % 60)).padStart(2, "0");
};
const run = (name, value) =>
  sky.home(name, value).then(
    (next) => {
      if (next) render(next);
      if (next?.said) problem(next.said);
    },
    (error) => problem(tr(reason(error))),
  );
function problem(text) {
  $("said").textContent = text;
  $("said").hidden = !text;
}
function answered(text) {
  const node = reply(text, (url) => run("openLink", url));
  node.classList.add("answer");
  return node;
}
const worker = (id) => state.team?.workers.find((w) => w.id === id);
const sinceAt = (at) =>
  h("span.s", { "data-since": at }, seconds(Date.now() - at));

// The request: its steps in order, each with how long it took.
function told(item) {
  const last = item.steps.length - 1;
  // “Working” between two real steps says nothing once it is over.
  return item.steps.filter(
    (step, i) =>
      step.text !== tr("Working") || (i === last && item.state === "working"),
  );
}
function current(item, { past = false } = {}) {
  if (!item) return empty();
  const working = item.state === "working";
  const steps = told(item);
  const list = steps.slice(-8);
  const offset = steps.length - list.length;
  const when = past
    ? moment(item.ended || item.at)
    : working
      ? tr("Now")
      : tr("Last request");
  return h(
    ".home-card",
    null,
    h(
      "div",
      null,
      h("span.cap", { dir: "auto" }, when + (item.by ? " · " + item.by : "")),
      h("h2", { dir: "auto" }, item.text),
    ),
    item.answer && h("p.home-note", null, answered(item.answer)),
    list.length &&
      h(
        "ol.home-steps",
        null,
        list.map((step, i) => {
          const running = working && step === steps.at(-1) && !step.ms;
          return h(
            "li.home-step",
            null,
            h("span.st." + (running ? "go" : "ok"), { "aria-hidden": "true" }),
            h("span.n", null, offset + i + 1 + "/" + steps.length),
            h("span", { dir: "auto" }, step.text),
            running ? sinceAt(step.at) : h("span.s", null, seconds(step.ms)),
          );
        }),
      ),
    !working &&
      steps.length &&
      h(
        ".home-total",
        null,
        h("span.st." + (item.state === "done" ? "ok" : "no"), {
          "aria-hidden": "true",
        }),
        item.state === "done"
          ? steps.length === 1
            ? tr("Done")
            : tr("All {count} steps done", { count: steps.length })
          : tr(results[item.state]),
        h("b", null, seconds(item.ended - item.at)),
      ),
    meta(item),
    !past &&
      state.browser &&
      two(
        btn("sec", tr("Show Ishara’s browser"), () => run("browser"), {
          "data-browser": true,
        }),
      ),
    !past &&
      !working &&
      item.again &&
      two(btn("pri", tr("Carry on"), () => run("carry"))),
  );
}
// Home when nothing is running: a welcome, three cards and quick ways in.
function empty() {
  const named = state.ai.ready ? tr(serviceName(state.ai.service)) : "";
  const fill = (text) => () => {
    $("text").value = text;
    typed();
    $("text").focus();
  };
  const idea = tr(ideas[new Date().getDate() % ideas.length]);
  const rows = recentRows(null).slice(0, 3);
  return h(
    ".home-start",
    null,
    h(
      ".home-hello",
      null,
      h("img", { src: "../assets/icon.svg", alt: "" }),
      h("h1", null, tr("What should Ishara do?")),
      h(
        "p",
        null,
        tr("Say it or type it. You watch, and can stop it any time."),
      ),
    ),
    h(
      ".home-cards",
      null,
      h(
        ".home-feature",
        null,
        h(
          ".home-feature-top",
          null,
          h("img", { src: "../assets/icon.svg", alt: "" }),
          h("b", null, "Ishara"),
          named && h("span.home-badge", null, named),
        ),
        h(
          "p",
          null,
          tr(
            "Ishara moves the pointer and types while you watch. Touch the mouse and it pauses.",
          ),
        ),
      ),
      h(
        ".home-tile",
        null,
        h(
          ".home-tile-body",
          null,
          rows.length
            ? rows.map((row) =>
                h(
                  "button.home-task",
                  { onclick: row.open },
                  draw("history"),
                  h("span", { dir: "auto" }, row.line),
                ),
              )
            : ideas.map((text) =>
                h(
                  "button.home-task",
                  { onclick: fill(tr(text)) },
                  draw("chat"),
                  h("span", { dir: "auto" }, tr(text)),
                ),
              ),
        ),
        h(
          ".home-tile-foot",
          null,
          h("span", null, tr("Recent")),
          h(
            "button.link",
            { onclick: () => goTo("history") },
            tr("All history"),
          ),
        ),
      ),
      h(
        "button.home-tile.home-suggest",
        { onclick: fill(idea) },
        h(".home-tile-body", null, h("p", { dir: "auto" }, idea)),
        h(".home-tile-foot", null, h("span", null, tr("Suggested request"))),
      ),
    ),
    h(
      ".home-pills",
      null,
      [
        ["team", tr("Hire"), "ok", () => (goTo("team"), showForm("hire"))],
        ["chat", tr("What you can say"), "sky", () => openSettings("commands")],
        ["here", tr("Memory"), "warn", () => openSettings("memory")],
        ["bar", tr("Shortcut"), "stop", () => openSettings("shortcut")],
      ].map(([icon, label, tint, onclick]) =>
        h(
          "button.home-pill",
          { onclick },
          h("span.home-dot." + tint, null, draw(icon)),
          label,
        ),
      ),
    ),
  );
}
// Somebody at work beside the request above.
const lane = (item) =>
  h(
    ".home-card",
    null,
    h(
      "div",
      null,
      h("span.cap", { dir: "auto" }, tr("Now") + " · " + item.by),
      h("h2", { dir: "auto" }, item.text),
    ),
    h(
      "ol.home-steps",
      null,
      told(item)
        .slice(-4)
        .map((step, i, all) =>
          h(
            "li.home-step",
            null,
            h("span.st." + (i === all.length - 1 ? "go" : "ok"), {
              "aria-hidden": "true",
            }),
            h("span.n"),
            h("span", { dir: "auto" }, step.text),
            i === all.length - 1 && !step.ms
              ? sinceAt(step.at)
              : h("span.s", null, step.ms ? seconds(step.ms) : ""),
          ),
        ),
    ),
    two(btn("sec", tr("Stop"), () => run("stopLane", item.id))),
  );
// One quiet line: how soon the first step came and which AI did the work.
function meta(item) {
  const [service] = (item.brain || "").split(" ");
  const first =
    item.firstAt &&
    tr("First step after {time}", { time: seconds(item.firstAt - item.at) });
  if (item.state === "working")
    return h(
      "span.home-meta",
      null,
      first ? first + " · " : "",
      h(
        "span",
        { "data-since": item.at, "data-more": " " + tr("so far") },
        seconds(Date.now() - item.at) + " " + tr("so far"),
      ),
    );
  const brain =
    !service || service === "none" ? tr("No AI") : tr(serviceName(service));
  return h("span.home-meta", null, [first, brain].filter(Boolean).join(" · "));
}
// What happened lately, yours and the team's, newest first.
function recentRows(shownItem) {
  const mine = state.journal.recent
    .filter((item) => item !== shownItem && item.text !== shownItem?.text)
    .map((item) => ({
      who: item.by || tr("You"),
      line: item.answer || item.text,
      at: item.ended || item.at,
      open: () => goTo("history"),
    }));
  const theirs = (state.team?.workers || [])
    .filter((w) => w.last)
    .map((w) => ({
      who: w.name,
      line: w.last.answer,
      at: w.last.at,
      open: () => pickPerson(w.id),
    }));
  return [...mine, ...theirs].sort((a, b) => b.at - a.at);
}
function recent(shownItem) {
  const rows = recentRows(shownItem).slice(0, 3);
  if (!rows.length) return null;
  return h(
    ".home-reports",
    null,
    h(
      "header",
      null,
      h("h3", null, tr("Recent")),
      h("button.link", { onclick: () => goTo("history") }, tr("All history")),
    ),
    rows.map((row) =>
      h(
        "button.home-report",
        { onclick: row.open },
        h(
          "span",
          { dir: "auto" },
          h("b", null, row.who),
          " ",
          h("span.cap", null, row.line),
        ),
        h("time", null, moment(row.at)),
      ),
    ),
  );
}
// Without an AI nothing beyond the instant commands works: say so here.
const needs = () =>
  !state.ai.ready &&
  opens(tr("Your AI"), tr("Not set up yet"), () => openSettings("ai"), {
    warn: true,
  });
// The person, task or project picked in the team, in full.
function teamPage() {
  const { team } = state;
  if (!team) return [];
  const w = worker(picked);
  if (w) {
    const jobs = team.jobs.filter((j) => j.worker === w.id);
    return [
      workerCard(w),
      w.last &&
        h(
          ".home-card",
          null,
          h("span.cap", null, moment(w.last.at)),
          h("p.home-note", null, answered(w.last.answer)),
        ),
      ...jobs.map(jobCard),
    ];
  }
  const job = team.jobs.find((j) => "job:" + j.id === picked);
  if (job) return [jobCard(job)];
  const project = team.projects.find((p) => "project:" + p.id === picked);
  if (project) return [projectCard(project)];
  return [
    h(
      ".home-card.empty",
      null,
      h(
        "p",
        null,
        tr(
          "Hire an employee for work you do often. Work on websites goes on side by side, and tasks can repeat by the clock.",
        ),
      ),
      team.workers.length > 1 &&
        h(
          "p",
          null,
          tr(
            "The head splits a big request, checks the reports and gives you one result. Start with “Team, …”.",
          ),
        ),
      two(
        btn("sec", tr("Hire an employee"), () => showForm("hire")),
        btn("sec", tr("Plan a task"), () => showForm("plan:")),
      ),
    ),
  ];
}
function pickPerson(id) {
  picked = id;
  goTo("team");
  $("text").focus();
}
function goTo(next) {
  page = next;
  // “page”, as the rail's style and screen readers expect.
  for (const name of ["home", "team", "history", "settings"])
    if (name === page) $("nav-" + name).setAttribute("aria-current", "page");
    else $("nav-" + name).removeAttribute("aria-current");
  shown = "";
  if (state) render(state);
}
function typed() {
  const any = !!$("text").value.trim();
  if ($("text").value.length === 1) sky.home("warm");
  $("keys").hidden = any || state?.busy || !state?.keys.length;
}
// The field: whom it is for, what it waits for, and Stop while Ishara works.
function askField() {
  const { busy, voice, journal } = state;
  const { listening } = voice;
  const who = page === "team" && worker(picked);
  $("chip").hidden = !who;
  $("chip").textContent = who ? tr("To {name}", { name: who.name }) : "";
  $("text").placeholder = busy
    ? tr("Ishara is working. Press Esc to stop.")
    : listening
      ? journal.heard || tr("Listening")
      : who
        ? tr("Ask for a follow-up")
        : tr("Ask Ishara to do something");
  $("mic").hidden = busy || !voice.on;
  $("mic").classList.toggle("on", listening);
  $("mic").title = tr(listening ? "Stop listening" : "Start listening");
  $("mic").setAttribute("aria-label", $("mic").title);
  $("mic").setAttribute("aria-pressed", String(listening));
  $("stop").hidden = !busy;
  $("stop").title = tr("Stop");
  $("stop").setAttribute("aria-label", tr("Stop"));
  $("send").disabled = busy;
  $("keys").textContent = state.keys.join(
    state.platform === "darwin" ? " " : " + ",
  );
  typed();
}
function render(next) {
  state = next;
  const { journal, busy } = state;
  const who = page === "team" && worker(picked);
  $("state-mark").className =
    "st " +
    (state.kind === "busy" && busy
      ? "go"
      : state.kind === "warn"
        ? "no"
        : "ok");
  $("state-text").textContent =
    who && who.last ? tr("Report from {name}", { name: who.name }) : state.text;
  askField();
  // The list beside the page belongs to the team or to Settings, not to Home.
  const settings = page === "settings";
  const list = (["home", "team"].includes(page) && !!state.team) || settings;
  $("win").classList.toggle("nolist", !list);
  $("team").hidden = settings || !list;
  $("sections").hidden = !settings;
  $("top").hidden = settings;
  $("ask-box").hidden = settings;
  $("settings").hidden = !settings;
  $("page").hidden = settings;
  if (settings) refreshPrefs();
  const [service, model] = [state.ai.service, state.ai.model];
  $("brain").hidden = !state.ai.ready;
  // “Claude Code Sonnet”, not “Claude Code Claude Sonnet”.
  const named = service ? tr(serviceName(service)) : "";
  const family = named.split(" ")[0] + " ";
  const shortModel = model
    ? modelName(model).replace(new RegExp("^" + family), "")
    : "";
  $("brain").replaceChildren(named, shortModel && h("b", null, shortModel));
  // Redraw only what changed, so focus and selected text stay.
  const view = JSON.stringify([
    page,
    picked,
    journal.current,
    journal.recent,
    busy,
    state.browser,
    state.lanes,
    state.team,
    state.ai.ready,
  ]);
  if (view !== shown && !settings) {
    shown = view;
    const beside = state.lanes || [];
    $("page").replaceChildren(
      ...(page === "team"
        ? teamPage()
        : page === "history"
          ? journal.recent.length
            ? journal.recent.map((past) => current(past, { past: true }))
            : [h("p.cap", null, tr("No requests yet"))]
          : journal.current || beside.length
            ? [
                ...(journal.current ? [current(journal.current)] : []),
                ...beside.map(lane),
                recent(journal.current),
                needs(),
              ]
            : [needs(), empty()]
      ).filter(Boolean),
    );
  }
  drawTeam(state.team);
  if ($("mode").dataset.value !== state.mode) {
    $("mode").dataset.value = state.mode;
    $("mode").replaceChildren(
      segments(
        tr("How Ishara acts"),
        [
          ["act", tr("Do it")],
          ["preview", tr("Show only")],
          ["guide", tr("Guide")],
        ],
        state.mode,
        (mode) => run("mode", mode),
      ),
    );
    const marks = ["pointer", "eye", "flag"];
    for (const [i, button] of $("mode").querySelectorAll("button").entries())
      button.prepend(draw(marks[i]));
  }
  clearInterval(clock);
  if (journal.current?.state === "working" || state.lanes?.length)
    clock = setInterval(() => {
      for (const node of document.querySelectorAll("[data-since]"))
        node.textContent =
          seconds(Date.now() - +node.dataset.since) + (node.dataset.more || "");
    }, 200);
}
$("text").oninput = typed;
$("ask").onsubmit = (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (!text || state?.busy) return;
  $("text").value = "";
  typed();
  const who = page === "team" && worker(picked);
  run("ask", who ? who.name + ", " + text : text);
};
$("mic").onclick = () => run(state.voice.listening ? "stop" : "listen");
$("stop").onclick = () => run("stop");
$("hire").onclick = () => showForm("hire");
$("nav-home").onclick = () => goTo("home");
$("nav-team").onclick = () => {
  if (!picked && state?.team?.workers[0]) picked = state.team.workers[0].id;
  goTo("team");
};
$("nav-history").onclick = () => goTo("history");
// Before the first-run setup is done, main opens that instead.
$("nav-settings").onclick = () =>
  state?.onboarded ? openSettings(topOf(settingsPage)) : run("settings");
$("nav-help").onclick = () =>
  state?.onboarded ? openSettings("how") : run("settings");
// Light or dark: the person's choice, or the system's when they left it.
const systemLight = matchMedia("(prefers-color-scheme: light)");
let appearance = "";
function applyLook(data) {
  if (data) appearance = data.appearance || "";
  const light = appearance === "light" || (!appearance && systemLight.matches);
  const look = light ? "day" : "";
  if (document.documentElement.dataset.look === look && data) return;
  document.documentElement.dataset.look = look;
  sky.home("look", look);
}
systemLight.addEventListener("change", () => applyLook());
sky.on((name, data) => {
  if (name === "state") {
    document.documentElement.dataset.theme = data.theme || "";
    applyLook(data);
    render(data);
  } else if (name === "focus") {
    if (page !== "settings") $("text").focus();
  } else if (name === "settings") openSettings(data);
});
sky.home("state").then((first) => {
  setPlatform(first.platform);
  setUiLanguage(first.locale);
  for (const [id, text] of [
    ["nav-home", "Home"],
    ["nav-team", "Team"],
    ["nav-history", "History"],
    ["nav-help", "How it works"],
    ["nav-settings", "Settings"],
  ]) {
    $(id).querySelector("span").textContent = tr(text);
    $(id).title = tr(text);
  }
  $("esc").textContent = tr("Esc stops it");
  $("mic").querySelector("span").textContent = tr("Voice");
  $("foot").textContent = tr("Ishara can make mistakes, so check its work.");
  document.documentElement.dataset.theme = first.theme || "";
  applyLook(first);
  render(first);
  $("text").focus();
});
