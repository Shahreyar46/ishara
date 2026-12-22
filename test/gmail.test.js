const test = require("node:test");
const assert = require("node:assert/strict");
const { Gmail, readStep, asksToDelete } = require("../app/gmail");
const { WebWork } = require("../app/web-work");

// A Gmail with `mails` in the inbox. A search only knows -from: and from:.
function mailbox(mails, { stuck = false } = {}) {
  const state = { mails, url: "", picked: 0, clicks: 0 };
  const found = () => {
    const search = decodeURIComponent(
      state.url.split("#search/")[1].replace(/\+/g, " "),
    );
    const [, page = 1] = /\/p(\d+)$/.exec(search) || [];
    const keep = /-from:\(?([\w.]+)/.exec(search)?.[1];
    const only = /(?:^|\s)from:\(?([\w.]+)/.exec(search)?.[1];
    const all = state.mails.filter(
      (m) =>
        (!keep || !m.from.includes(keep)) && (!only || m.from.includes(only)),
    );
    return { all, shown: all.slice((page - 1) * 50, page * 50) };
  };
  const web = {
    get url() {
      return state.url;
    },
    open: async (url) => ((state.url = url), (state.picked = 0), ""),
    ask: async (code) => {
      const { all, shown } = found();
      if (code.includes("tr.zA")) return { list: shown, none: !shown.length };
      if (code.includes("checkbox")) return { x: 1, y: 1 };
      if (code.includes("bqY"))
        return state.picked && all.length > 50 ? { x: 2, y: 1 } : null;
      if (code.includes("act=")) return { x: 3, y: 1 };
      return null;
    },
    step: async ({ x }) => {
      state.clicks++;
      const { all, shown } = found();
      if (x === 1) state.picked = shown;
      if (x === 2) state.picked = all;
      if (x === 3 && !stuck)
        state.mails = state.mails.filter((m) => !state.picked.includes(m));
    },
  };
  return { state, gmail: new Gmail(web, { delay: async () => {} }), web };
}
const from = (address, n) =>
  Array.from({ length: n }, (_, i) => ({
    from: address,
    name: address.split("@")[0],
    subject: "No. " + i,
  }));

test("everybody in the inbox is listed at once, over all pages", async () => {
  const { gmail } = mailbox([
    ...from("ci@github.com", 70),
    ...from("a@bank.com", 5),
  ]);
  const said = await gmail.senders("in:inbox");
  assert.match(said, /^75 conversations, that is all/);
  assert.match(said, /70 × ci <ci@github\.com>: No\. 0 \|/);
  assert.match(said, /5 × a <a@bank\.com>/);
});
test("all but the kept ones go to Trash in a few clicks", async () => {
  const { gmail, state } = mailbox([
    ...from("ci@github.com", 170),
    ...from("a@bank.com", 5),
  ]);
  const said = await gmail.trash("in:inbox -from:(bank.com)");
  assert.match(said, /moved to Trash\. The search finds nothing now/);
  assert.equal(state.mails.length, 5);
  assert.ok(state.clicks < 8);
});
test("it never says done when mails stayed", async () => {
  const { gmail } = mailbox(from("ci@github.com", 3), { stuck: true });
  assert.match(await gmail.trash("in:inbox from:github.com"), /^Not finished/);
  await assert.rejects(gmail.trash("from:github.com"), /in:inbox/);
});
test("only the person's own words let mail be deleted", async () => {
  assert.deepEqual(readStep("trash: in:inbox a"), {
    what: "trash",
    search: "in:inbox a",
  });
  assert.equal(readStep("https://example.com/trash:x"), null);
  assert.ok(asksToDelete("সব মেইল ডিলিট করে দাও, ইনবক্স ফাঁকা করো"));
  assert.ok(!asksToDelete("আজকের মেইল পড়ে বলো"));
  for (const [words, left] of [
    ["read my mail", 3],
    ["delete the GitHub mails", 0],
  ]) {
    const { web, state } = mailbox(from("ci@github.com", 3));
    const work = new WebWork(
      {
        web: () => web,
        started: () => false,
        start: () => {},
        signal: () => new AbortController().signal,
        alive: () => true,
        tell: () => {},
        said: () => words,
        asks: () => false,
      },
      async () => {},
    );
    await work
      .run([{ action: "browse", text: "trash: in:inbox from:github.com" }])
      .catch((error) => assert.match(error.message, /didn't ask/));
    assert.equal(state.mails.length, left);
  }
});
