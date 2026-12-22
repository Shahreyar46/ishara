const test = require("node:test");
const assert = require("node:assert/strict");
const {
  VERBS,
  KINDS,
  EMPTY,
  plainWords,
  sameWord,
  wanted,
  pickTab,
  pick,
} = require("../app/controls/direct");

let next = 0;
const thing = (role, name, id) => ({
  id: id ?? `n${next++}`,
  role,
  name,
  x: 10,
  y: 10,
  width: 50,
  height: 20,
});
const query = (request) => wanted(request);

test("only a verb and a name is wanted", () => {
  assert.deepEqual(query("open the funny cats video"), ["funny", "cats"]);
  assert.deepEqual(query("click on export"), ["export"]);
  assert.deepEqual(query("play cats compilation 2024"), [
    "cats",
    "compilation",
    "2024",
  ]);
  for (const no of [
    "open the",
    "what is this",
    "type hello",
    "find cats",
    "open",
    "খোলো",
    "খোলো এই বাটন",
  ])
    assert.equal(wanted(no), null, no);
});

test("Bangla verbs work as whole words anywhere", () => {
  assert.deepEqual(query("এক্সপোর্ট খোলো"), ["এক্সপোর্ট"]);
  assert.deepEqual(query("খুলো ইউটিউব ট্যাব"), ["ইউটিউব"]);
  assert.deepEqual(query("এক্সপোর্ট ক্লিক করো"), ["এক্সপোর্ট"]);
  assert.deepEqual(query("ভিডিও চালাও"), ["ভিডিও"]);
  assert.deepEqual(query("সেটিংস দেখাও"), ["সেটিংস"]);
});

test("Bangla combining marks stay inside a word", () => {
  assert.deepEqual(plainWords("Hello, World-2"), ["hello", "world", "2"]);
  assert.deepEqual(plainWords("কিছু করো"), ["কিছু", "করো"]);
  assert.ok(sameWord("cats", "cat"));
  assert.ok(!sameWord("cat", "dog"));
  assert.ok(VERBS.length && KINDS.includes("link") && EMPTY.includes("the"));
});

test("one clear match is picked", () => {
  const page = [
    thing("link", "Funny Cats Compilation 2024", "v1"),
    thing("link", "Funny Cats Compilation 2024", "v1"),
    thing("link", "Dogs being dogs", "v2"),
    thing("button", "Export"),
    thing("button", "Export as PDF"),
  ];
  assert.equal(pick(query("play the funny cat compilation"), page), page[0]);
  assert.equal(pick(query("open dogs being dogs"), page), page[2]);
  assert.equal(pick(query("click export"), page), page[3]);
  assert.equal(pick(query("click export as pdf"), page), page[4]);
});

test("a named tab is one that is open", () => {
  const tabs = [
    thing("link", "YouTube"),
    thing("tab", "YouTube - High memory usage - 1.2 GB"),
    thing("tab", "Facebook"),
  ];
  assert.equal(pickTab(query("open youtube tab"), tabs), tabs[1]);
  assert.equal(pickTab(query("open new youtube tab"), tabs), null);
  tabs.push(thing("tab", "Cats - YouTube"));
  assert.equal(pickTab(query("open youtube tab"), tabs), null);
  assert.equal(pickTab(query("open cats youtube tab"), tabs), tabs[3]);
});

test("anything unclear goes to the brain", () => {
  const page = [
    thing("link", "Funny Cats Compilation", "v1"),
    thing("link", "Funny Cats Fails", "v3"),
    thing("link", "Cats", "v4"),
    thing("checkbox", "Remember me"),
    thing("radio", "Hats"),
    thing("switch", "Search"),
    thing("edit", "Search box"),
  ];
  assert.equal(pick(query("open funny cats"), page), null);
  assert.equal(pick(query("open cats"), page), page[2]);
  assert.equal(pick(query("click remember me"), page), null);
  assert.equal(pick(query("click hats"), page), null);
  assert.equal(pick(query("open search"), page), null);
  assert.equal(pick(query("play funny hats"), page), null);
});

test("two same-word things: different ids are unclear, same id is the first", () => {
  const two = [
    thing("link", "Pricing page", "a"),
    thing("link", "Pricing", "b"),
  ];
  assert.equal(pick(["pricing"], two), two[1]);
  const clash = [
    thing("link", "Cats show", "a"),
    thing("link", "Cats list", "b"),
  ];
  assert.equal(pick(["cats"], clash), null);
  const same = [
    thing("link", "Cats show", "a"),
    thing("link", "Cats show", "a"),
  ];
  assert.equal(pick(["cats"], same), same[0]);
});

test("a one-word query only names things of three words or fewer", () => {
  const page = [thing("link", "Cats are great fun today", "x")];
  assert.equal(pick(["cats"], page), null);
  assert.equal(pick(["cats", "great"], page), page[0]);
});

test("empty-size things are ignored", () => {
  const hidden = { ...thing("button", "Export"), width: 0 };
  const flat = { ...thing("tab", "Export"), height: -1 };
  assert.equal(pick(["export"], [hidden]), null);
  assert.equal(pickTab(["export"], [flat]), null);
});
