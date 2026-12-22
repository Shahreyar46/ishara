const test = require("node:test");
const assert = require("node:assert/strict");
const { texts, translateTeam, Remembered } = require("../app/team-language");

const team = () => ({
  workers: [
    {
      id: "w1",
      name: "গবেষক",
      role: "গবেষক",
      job: "ইন্টারনেট ঘেঁটে উত্তর দেয়। https://example.com দেখে।",
      notes: ["উৎস দেয়"],
      log: [{ at: 1, text: "খোঁজো", answer: "পেয়েছি" }],
    },
  ],
  jobs: [{ id: "j1", text: "রিপোর্ট বানাও", runs: [{ answer: "রিপোর্ট" }] }],
  projects: [{ id: "p1", goal: "লক্ষ্য", parts: [{ text: "ভাগ", answer: "" }] }],
});
const english = {
  গবেষক: "Researcher",
  "ইন্টারনেট ঘেঁটে উত্তর দেয়। https://example.com দেখে।":
    "Finds answers online. Looks at https://example.com.",
  "উৎস দেয়": "Gives sources",
  খোঁজো: "Search",
  পেয়েছি: "Found it",
  "রিপোর্ট বানাও": "Make a report",
  রিপোর্ট: "Report",
  লক্ষ্য: "Goal",
  ভাগ: "Part",
};
// A fake AI that answers with a JSON array, as the prompt asks.
const fakeAi =
  (calls = []) =>
  async (prompt) => {
    calls.push(prompt);
    const list = JSON.parse(prompt.slice(prompt.indexOf("[")));
    return (
      "```json\n" + JSON.stringify(list.map((t) => english[t] ?? t)) + "\n```"
    );
  };

test("collects every text people see, once, and skips empty ones", () => {
  const all = texts(team()).map((t) => t.get());
  assert.ok(all.includes("গবেষক"));
  assert.ok(all.includes("পেয়েছি"));
  assert.ok(all.includes("ভাগ"));
  assert.ok(!all.includes(""));
});

test("translates the whole team and reports progress", async () => {
  const t = team();
  const seen = [];
  const result = await translateTeam({
    team: t,
    to: "English",
    ask: fakeAi(),
    remembered: new Remembered(),
    progress: (done, total) => seen.push([done, total]),
  });
  assert.equal(result.failed, 0);
  assert.equal(t.workers[0].name, "Researcher");
  assert.equal(t.workers[0].role, "Researcher");
  assert.equal(t.workers[0].notes[0], "Gives sources");
  assert.equal(t.workers[0].log[0].answer, "Found it");
  assert.equal(t.jobs[0].runs[0].answer, "Report");
  assert.equal(t.projects[0].parts[0].text, "Part");
  assert.deepEqual(seen.at(-1), [seen.at(-1)[1], seen.at(-1)[1]]);
});

test("switching back uses what it remembers, without asking the AI", async () => {
  const t = team();
  const remembered = new Remembered();
  await translateTeam({
    team: t,
    to: "English",
    language: "en",
    from: "bn",
    ask: fakeAi(),
    remembered,
  });
  const calls = [];
  await translateTeam({
    team: t,
    to: "বাংলা",
    language: "bn",
    ask: fakeAi(calls),
    remembered,
    from: "en",
  });
  assert.equal(calls.length, 0);
  assert.equal(t.workers[0].name, "গবেষক");
  assert.equal(t.jobs[0].runs[0].answer, "রিপোর্ট");
});

test("keeps a text as it was when the AI drops a link or breaks a name", async () => {
  const t = team();
  const bad = async (prompt) => {
    const list = JSON.parse(prompt.slice(prompt.indexOf("[")));
    return JSON.stringify(
      list.map((s) =>
        s.includes("https://")
          ? "Finds answers online."
          : s === "গবেষক"
            ? "!!!"
            : (english[s] ?? s),
      ),
    );
  };
  await translateTeam({
    team: t,
    to: "English",
    ask: bad,
    remembered: new Remembered(),
  });
  assert.match(t.workers[0].job, /https:\/\/example\.com/);
  assert.equal(t.workers[0].name, "গবেষক");
  assert.equal(t.workers[0].notes[0], "Gives sources");
});

test("a failing AI leaves the team as it was and says how many are left", async () => {
  const t = team();
  const result = await translateTeam({
    team: t,
    to: "English",
    ask: async () => {
      throw Error("offline");
    },
    remembered: new Remembered(),
  });
  assert.ok(result.failed > 0);
  assert.equal(t.workers[0].name, "গবেষক");
});

test("stops between batches when asked", async () => {
  const t = team();
  const stop = new AbortController();
  stop.abort();
  const calls = [];
  const result = await translateTeam({
    team: t,
    to: "English",
    ask: fakeAi(calls),
    remembered: new Remembered(),
    signal: stop.signal,
  });
  assert.equal(calls.length, 0);
  assert.equal(result.stopped, true);
});

test("an answer of the wrong length changes nothing", async () => {
  const t = team();
  await translateTeam({
    team: t,
    to: "English",
    ask: async () => '["one"]',
    remembered: new Remembered(),
  });
  assert.equal(t.workers[0].name, "গবেষক");
});

test("a batch that fails is tried again in two halves", async () => {
  const t = team();
  let first = true;
  const flaky = async (prompt) => {
    if (first) {
      first = false;
      throw Error("too long");
    }
    return fakeAi()(prompt);
  };
  const result = await translateTeam({
    team: t,
    to: "English",
    ask: flaky,
    remembered: new Remembered(),
  });
  assert.equal(result.failed, 0);
  assert.equal(t.workers[0].name, "Researcher");
});

test("a text already in the target language isn't remembered as the old language", async () => {
  const t = team();
  t.workers[0].name = "Head of Team";
  t.workers[0].role = "Head of Team";
  const remembered = new Remembered();
  await translateTeam({
    team: t,
    to: "English",
    language: "en",
    from: "bn",
    ask: fakeAi(),
    remembered,
  });
  assert.equal(remembered.find("Head of Team", "bn"), undefined);
});
