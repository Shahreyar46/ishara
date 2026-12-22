const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { Knowledge } = require("../app/knowledge");

const place = (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "ishara-knowledge-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "knowledge.json");
};

test("a LEARN line is kept, and the person never sees it", (t) => {
  const file = place(t);
  const known = new Knowledge({ file });
  const shown = known.take(
    "ShopHub sold 4 today.\nLEARN: Freemius (spelled Freemius) is the person's license system for ShopHub and NotesHub.\nWAY: sales: https://dashboard.freemius.com",
  );
  assert.equal(
    shown,
    "ShopHub sold 4 today.\nWAY: sales: https://dashboard.freemius.com",
  );
  const again = new Knowledge({ file });
  assert.deepEqual(again.list(), [
    "Freemius (spelled Freemius) is the person's license system for ShopHub and NotesHub.",
  ]);
  assert.ok(again.names().includes("Freemius"));
  assert.ok(again.names().includes("ShopHub"));
});

test("secrets are never kept, and the same fact is kept once", (t) => {
  const known = new Knowledge({ file: place(t) });
  known.take("Done\nLEARN: The password for the shop is hunter22");
  assert.deepEqual(known.list(), []);
  known.add("Work mail is in the Chrome profile Work");
  known.add("work mail is in the chrome profile work.");
  assert.equal(known.list().length, 1);
});

test("the facts that fit a request come with it, once per request", (t) => {
  const known = new Knowledge({ file: place(t) });
  for (let i = 0; i < 30; i++) known.add(`Old unrelated fact number ${i} here`);
  known.add("Freemius dashboard is https://dashboard.freemius.com");
  const task = {};
  const brief = known.for("check freemius sales", task);
  assert.match(brief, /Freemius dashboard is/);
  assert.match(brief, /LEARN:/);
  assert.equal(known.for("check freemius sales", task), "");
  assert.doesNotMatch(known.for("open notepad", {}), /fact number 3 /);
});

test("the person can remove one fact or all of them", (t) => {
  const known = new Knowledge({ file: place(t) });
  known.add("A first fact to keep");
  known.add("A second fact to remove");
  known.remove("A second fact to remove");
  assert.deepEqual(known.list(), ["A first fact to keep"]);
  known.forget();
  assert.deepEqual(known.list(), []);
});
