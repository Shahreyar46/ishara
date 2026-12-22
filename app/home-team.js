// The team in Ishara's window: who works here, what repeats, and two short forms.
// A report on one line: no heading marks, bold marks or line breaks.
const oneLine = (text) =>
  String(text)
    .replace(/(^|\s)#{1,6}\s/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
const starters = [
  [
    "Sales reporter",
    "Opens my sales page, reads today's numbers and compares them with the day before. Reports only, changes nothing.",
  ],
  [
    "Inbox assistant",
    "Reads my new mail, lists what needs an answer and writes drafts. Never sends by itself.",
  ],
  [
    "Researcher",
    "Finds answers on the web, compares several sources and gives the links.",
  ],
  [
    "File keeper",
    "Keeps Downloads and the desktop in order. Asks before anything is deleted.",
  ],
  [
    "Messenger",
    "Sends messages in WhatsApp, Slack or Messenger. Checks the name of the chat first, sends once, and only to the person I name.",
  ],
  [
    "Designer",
    "Looks at pages and pictures like a designer: spacing, colors, type and what confuses people. Says what to change and why, and makes simple pictures.",
  ],
  [
    "Developer",
    "Looks into bugs and code in my editor and on GitHub, finds the cause and explains the fix step by step. Changes code only when I ask.",
  ],
  [
    "CTO",
    "Judges technical plans: risks, security, cost and time. Compares options and recommends one, with the reason.",
  ],
  [
    "HR",
    "Reads applications and CVs, compares them with the job and writes a short list with reasons. Drafts replies, never decides alone.",
  ],
  [
    "Marketer",
    "Writes posts, product texts and campaign ideas for my audience, and checks which ones did well.",
  ],
  [
    "Customer support",
    "Reads new questions and reviews from customers, groups the problems and drafts friendly answers.",
  ],
  [
    "Accountant",
    "Adds up income, costs and refunds from pages and files I name, and points out what looks wrong. Pays nothing.",
  ],
];
const teamRun = (value) =>
  sky.home("team", value).then((next) => {
    if (next) render(next);
  });
let form = "";
function showForm(name) {
  form = name;
  drawForm();
}
const dayName = (d, weekday = "short") =>
  new Date(2023, 0, 1 + d).toLocaleDateString(state.locale, { weekday });
const moment = (at) =>
  new Date(at).toLocaleString(state.locale, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function whenText({ every, days, at }) {
  if (every)
    return every === 1
      ? tr("Every hour")
      : tr("Every {count} hours", { count: every });
  if (days.length === 7) return tr("Every day at {time}", { time: at });
  return tr("{days} at {time}", {
    days: days.map((d) => dayName(d)).join(", "),
    time: at,
  });
}
// Which AI an employee works with. The first is the one Ishara uses.
const aiPicker = (value, props) => {
  const node = h(
    "select",
    { "aria-label": tr("Works with"), ...props },
    h("option", { value: "" }, tr("Same AI as Ishara")),
    planModels.map((m) =>
      h(
        "option",
        { value: [m.connection, m.id].filter(Boolean).join(" ") },
        m.name,
      ),
    ),
  );
  node.value = value;
  return node;
};
const small = (label, act, props) =>
  h("button.small", { onclick: act, ...props }, label);
function workerCard(w) {
  return h(
    ".card.team",
    null,
    h(
      ".head",
      null,
      h("span.face", { "aria-hidden": "true" }, [...w.name][0]),
      h("b", { dir: "auto" }, w.name),
      w.role && w.role !== w.name && h("span.role", { dir: "auto" }, w.role),
      w.lead && h("span.badge", null, tr("Head")),
      small(tr("Give a task"), () => pickPerson(w.id)),
    ),
    h("p", { dir: "auto" }, w.job),
    w.last &&
      h(
        "p.last",
        { dir: "auto" },
        moment(w.last.at) + " · " + oneLine(w.last.answer).slice(0, 160),
      ),
    h(
      ".tools",
      null,
      small(tr("Plan a task"), () => showForm("plan:" + w.id)),
      aiPicker(w.ai, {
        onchange: (event) =>
          teamRun({ act: "ai", id: w.id, ai: event.target.value }),
      }),
      (state.team?.workers.length > 1 || w.lead) &&
        small(tr(w.lead ? "Not the head" : "Make head"), () =>
          teamRun({ act: "head", id: w.id, on: !w.lead }),
        ),
      small(tr("Remove"), () => teamRun({ act: "dismiss", id: w.id })),
    ),
  );
}
const jobStates = {
  done: "ok",
  paused: "wait",
  stopped: "wait",
  problem: "bad",
};
function jobCard(j) {
  return h(
    ".card.team",
    null,
    h("p.when", null, whenText(j.when) + (j.by ? " · " + j.by : "")),
    h("b", { dir: "auto" }, j.text),
    j.failed >= 3 && !j.on
      ? h(
          "p.missed",
          null,
          tr("Stopped after 3 failures. Look at the reason, then turn it on."),
        )
      : null,
    j.missed
      ? h("p.missed", null, tr("Missed: {time}", { time: moment(j.missed) }))
      : null,
    j.last &&
      h(
        "p.last." + (jobStates[j.last.state] || "wait"),
        { dir: "auto" },
        moment(j.last.at) + " · " + oneLine(j.last.answer).slice(0, 220),
      ),
    j.last?.answer.length > 220 &&
      h(
        "details.report",
        null,
        h("summary", null, tr("Read the whole report")),
        answered(j.last.answer),
      ),
    j.runs.length > 1 &&
      h(
        "p.runs",
        { "aria-hidden": "true" },
        j.runs.map((r) =>
          h("i." + (jobStates[r.state] || "wait"), { title: moment(r.at) }),
        ),
      ),
    h(
      ".tools",
      null,
      small(tr("Run now"), () =>
        teamRun({ act: "now", id: j.id }).catch((e) => problem(tr(reason(e)))),
      ),
      small(tr(j.on ? "Pause" : "Turn on"), () =>
        teamRun({ act: "pause", id: j.id, on: !j.on }),
      ),
      state.canPost &&
        small(
          tr(j.send ? "Don’t send to my WhatsApp" : "Send to my WhatsApp"),
          () =>
            j.send || state.ownPhone
              ? teamRun({ act: "post", id: j.id, on: !j.send })
              : showForm("phone:" + j.id),
        ),
      state.canPost &&
        small(
          j.chat
            ? tr("Stop posting in {chat}", { chat: j.chat })
            : tr("Post in a WhatsApp group"),
          () =>
            j.chat
              ? teamRun({ act: "chat", id: j.id, chat: "" })
              : showForm("chat:" + j.id),
        ),
      small(tr("Remove"), () => teamRun({ act: "cancel", id: j.id })),
    ),
  );
}
// One request the head split: who has which part, and how far it is.
function projectCard(p) {
  return h(
    ".card.team",
    null,
    h(
      "p.when",
      null,
      p.by + (p.state === "checking" ? " · " + tr("Checking the reports") : ""),
    ),
    h("b", { dir: "auto" }, p.goal.slice(0, 200)),
    p.parts.map((part) =>
      h(
        "p.last." + (jobStates[part.state] || "wait"),
        { dir: "auto" },
        (part.state === "working" ? "▸ " : "") +
          part.by +
          ": " +
          part.text.slice(0, 110),
      ),
    ),
  );
}
// While the team is put into the language of the menus, and when that failed.
function languageNote({ running, done, total, failed } = {}) {
  if (running)
    return [
      h(
        "p.quiet",
        { role: "status" },
        tr("Translating your team with your AI: {done} of {total}", {
          done,
          total: total || "…",
        }),
      ),
      two(btn("sec", tr("Stop"), () => sky.home("teamLanguage", "stop"))),
    ];
  if (failed)
    return [
      h(
        "p.quiet",
        { role: "alert" },
        tr(
          "{count} texts are still in the old language. Your AI didn’t answer.",
          {
            count: failed,
          },
        ),
      ),
      two(btn("pri", tr("Try again"), () => sky.home("teamLanguage", "again"))),
    ];
  return [];
}
// Everyone and everything in the team, one row each. The one picked is
// shown in full in the main column.
const faces = ["--color-ok", "--color-sky", "--color-accent", "--color-warn"];
const personRow = (w, i) =>
  h(
    "button.home-person",
    {
      role: "option",
      "aria-selected": String(picked === w.id),
      onclick: () => pickPerson(w.id),
    },
    h(
      "span.home-face",
      { "aria-hidden": "true", style: "--face: var(" + faces[i % 4] + ")" },
      [...w.name][0],
    ),
    h(
      "span.who",
      null,
      h("b", { dir: "auto" }, w.name),
      (w.role || w.lead) &&
        (w.role || "").trim().toLowerCase() !== w.name.trim().toLowerCase() &&
        h("span.cap", { dir: "auto" }, w.role || tr("Head")),
    ),
    h("time", null, w.last ? moment(w.last.at) : ""),
    h("span.last", { dir: "auto" }, w.last ? oneLine(w.last.answer) : w.job),
  );
// Ishara itself, first in the list: Home is talking to it.
const selfRow = () =>
  h(
    "button.home-person.self",
    {
      role: "option",
      "aria-selected": String(page === "home"),
      onclick: () => goTo("home"),
    },
    h("img.home-face.logo", { src: "../assets/icon.svg", alt: "" }),
    h(
      "span.who",
      null,
      h("b", null, "Ishara"),
      h(
        "span.cap",
        null,
        state.ai.ready
          ? tr(serviceName(state.ai.service))
          : tr("Not set up yet"),
      ),
    ),
  );
const jobRow = (j) =>
  h(
    "button.home-person",
    {
      role: "option",
      "aria-selected": String(picked === "job:" + j.id),
      onclick: () => pickPerson("job:" + j.id),
    },
    h("span.home-face.clock", { "aria-hidden": "true" }, draw("history")),
    h(
      "span.who",
      null,
      h("b", { dir: "auto" }, j.text),
      h("span.cap", null, whenText(j.when) + (j.by ? " · " + j.by : "")),
    ),
    h("time", null, j.last ? moment(j.last.at) : ""),
    h(
      "span.last" + (j.last ? "." + (jobStates[j.last.state] || "wait") : ""),
      { dir: "auto" },
      j.last ? j.last.answer : tr(j.on ? "Waiting for its time" : "Paused"),
    ),
  );
const projectRow = (p) =>
  h(
    "button.home-person",
    {
      role: "option",
      "aria-selected": String(picked === "project:" + p.id),
      onclick: () => pickPerson("project:" + p.id),
    },
    h("span.home-face.clock", { "aria-hidden": "true" }, draw("team")),
    h(
      "span.who",
      null,
      h("b", { dir: "auto" }, p.goal.slice(0, 80)),
      h("span.cap", { dir: "auto" }, p.by),
    ),
    h("time", null, moment(p.at)),
    h(
      "span.last",
      null,
      tr("{done} of {total} parts done", {
        done: p.parts.filter((part) => part.state === "done").length,
        total: p.parts.length,
      }),
    ),
  );
function drawTeam(team) {
  if (!team) return;
  const view = JSON.stringify([
    team,
    state.teamLanguage,
    picked,
    page,
    state.ai.ready && state.ai.service,
  ]);
  if (view === drawTeam.shown) return;
  drawTeam.shown = view;
  const { workers, jobs, waiting } = team;
  const open = team.projects.filter((p) => p.state !== "done").slice(-2);
  $("team-list").replaceChildren(
    ...languageNote(state.teamLanguage),
    ...(workers.length || jobs.length
      ? []
      : [
          h(
            "p.quiet",
            null,
            tr(
              "Hire an employee for work you do often. Work on websites goes on side by side, and tasks can repeat by the clock.",
            ),
          ),
        ]),
    selfRow(),
    ...open.map(projectRow),
    ...workers.map(personRow),
    ...jobs.map(jobRow),
    ...waiting.map((w) =>
      h("p.quiet", { dir: "auto" }, tr("Next: {task}", { task: w.text })),
    ),
  );
}
const field = (label, node) =>
  h("label.ask-field", null, h("span", null, label), node);
// Hiring, planning and the rest open as a sheet over the team, so the list
// stays where it was. Escape or Cancel closes it.
function drawForm() {
  const place = $("team-form");
  if (!place.dataset.ready) {
    place.dataset.ready = "1";
    place.addEventListener?.("close", () => form && showForm(""));
  }
  fillForm();
  if (form && place.children.length && !place.open) {
    const focused = document.activeElement;
    place.showModal?.();
    focused?.focus?.();
  } else if (!form && place.open) place.close?.();
}
function fillForm() {
  const place = $("team-form");
  if (!form) return place.replaceChildren();
  const says = h("p.problem", { role: "alert", hidden: true });
  const done = (value) =>
    teamRun(value).then(
      () => showForm(""),
      (error) => {
        says.hidden = false;
        says.textContent = tr(reason(error));
      },
    );
  const buttons = (label) =>
    two(
      btn("sec", tr("Cancel"), () => showForm(""), { type: "button" }),
      btn("pri", label, null, { type: "submit" }),
    );
  if (form === "hire") {
    const name = h("input", { maxlength: 30, dir: "auto" });
    const role = h("input", { maxlength: 30, required: "", dir: "auto" });
    const job = h("textarea", {
      maxlength: 600,
      required: "",
      rows: 4,
      dir: "auto",
    });
    const ai = aiPicker("");
    place.replaceChildren(
      h(
        "form.card",
        {
          onsubmit: (event) => {
            event.preventDefault();
            done({
              act: "hire",
              name: name.value,
              role: role.value,
              job: job.value,
              ai: ai.value,
            });
          },
        },
        field(tr("Role, such as Designer"), role),
        field(tr("Name, if you want one"), name),
        field(tr("What does this employee do?"), job),
        h(
          ".tools",
          null,
          starters.map(([title, text]) =>
            small(
              tr(title),
              () => {
                role.value = tr(title);
                job.value = tr(text);
                role.focus();
              },
              { type: "button" },
            ),
          ),
        ),
        field(tr("Works with"), ai),
        says,
        buttons(tr("Hire")),
      ),
    );
    return role.focus();
  }
  if (form.startsWith("phone:")) {
    const id = form.slice(6);
    const phone = h("input", {
      type: "tel",
      maxlength: 24,
      required: "",
      placeholder: "+880 17…",
    });
    place.replaceChildren(
      h(
        "form.card",
        {
          onsubmit: (event) => {
            event.preventDefault();
            done({ act: "phone", id, phone: phone.value });
          },
        },
        field(tr("Your own WhatsApp number"), phone),
        h(
          "p.quiet",
          null,
          tr(
            "It stays on this computer. Reports go only to this number, when you haven’t touched the mouse for 20 seconds.",
          ),
        ),
        says,
        buttons(tr("Save")),
      ),
    );
    return phone.focus();
  }
  if (form.startsWith("chat:")) {
    const id = form.slice(5);
    const chat = h("input", {
      maxlength: 60,
      required: "",
      dir: "auto",
      placeholder: "News",
    });
    place.replaceChildren(
      h(
        "form.card",
        {
          onsubmit: (event) => {
            event.preventDefault();
            done({ act: "chat", id, chat: chat.value });
          },
        },
        field(tr("Name of the WhatsApp group or chat"), chat),
        h(
          "p.quiet",
          null,
          tr(
            "Write it exactly as WhatsApp shows it. Ishara posts there once a day, only after it sees that name on the message box, when you haven’t touched the mouse for 20 seconds.",
          ),
        ),
        says,
        buttons(tr("Save")),
      ),
    );
    return chat.focus();
  }
  const text = h("textarea", {
    maxlength: 2000,
    required: "",
    rows: 3,
    dir: "auto",
  });
  const time = h("input", { type: "time", required: "", value: "10:00" });
  const by = h(
    "select",
    null,
    h("option", { value: "" }, "Ishara"),
    (state.team?.workers || []).map((w) =>
      h("option", { value: w.id }, w.name),
    ),
  );
  by.value = form.slice(5);
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => {
    const day = h(
      "button.day",
      {
        type: "button",
        "aria-pressed": "true",
        "aria-label": dayName(d, "long"),
        onclick: () =>
          day.setAttribute(
            "aria-pressed",
            String(day.getAttribute("aria-pressed") !== "true"),
          ),
      },
      dayName(d),
    );
    return day;
  });
  place.replaceChildren(
    h(
      "form.card",
      {
        onsubmit: (event) => {
          event.preventDefault();
          done({
            act: "plan",
            text: text.value,
            worker: by.value,
            when: {
              at: time.value,
              days: days.flatMap((d, i) =>
                d.getAttribute("aria-pressed") === "true" ? [i] : [],
              ),
            },
          });
        },
      },
      field(tr("What has to be done?"), text),
      field(tr("Who does it?"), by),
      field(tr("At what time?"), time),
      h(".days", { role: "group", "aria-label": tr("On which days?") }, days),
      h(
        "p.quiet",
        null,
        tr("It starts when Ishara is open and you aren’t using the computer."),
      ),
      says,
      buttons(tr("Plan it")),
    ),
  );
  text.focus();
}
