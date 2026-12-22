const test = require("node:test");
const assert = require("node:assert/strict");
const { calm, moved, empty } = require("../app/calm");

const cells = 64 * 36;
const flat = Array(cells).fill(250);
const page = (seed) => flat.map((_, i) => ((i * 37 + seed) % 11) * 20);
async function watch(...screens) {
  let time = 0;
  let looks = 0;
  const frame = await calm(
    async () => screens[Math.min(looks++, screens.length - 1)].name,
    {
      view: (name) => screens.find((s) => s.name === name).cells,
      delay: async (ms) => (time += ms),
      now: () => time,
    },
  );
  return { frame, looks, time };
}
test("a page at rest costs one more look", async () => {
  const ready = { name: "ready", cells: page(1) };
  assert.deepEqual(await watch(ready), { frame: "ready", looks: 2, time: 140 });
});
test("an empty or changing page is waited for", async () => {
  const { frame } = await watch(
    { name: "old", cells: page(3) },
    { name: "blank", cells: flat },
    { name: "blank2", cells: flat },
    { name: "half", cells: page(5) },
    { name: "ready", cells: page(1) },
  );
  assert.equal(frame, "ready");
});
test("a page that stays empty or never rests doesn't hold a request up", async () => {
  assert((await watch({ name: "blank", cells: flat })).time <= 2800);
  const advert = [0, 1].map((n) => ({
    name: "ad" + n,
    cells: page(1).map((c, i) => (i < cells * 0.2 ? n * 200 : c)),
  }));
  const played = await watch(...Array(20).fill(advert).flat());
  assert(played.time < 1400);
});
test("a white page with words is not empty", () => {
  assert.equal(empty(flat), true);
  assert.equal(empty(flat.map((c, i) => (i % 12 ? c : 90))), false);
  assert.equal(moved(flat, flat), 0);
});
test("a large video that keeps playing is no page that loads", async () => {
  // YouTube's player fills about half the screen; only its cells change.
  const video = [0, 1, 2].map((n) => ({
    name: "video" + n,
    cells: page(1).map((c, i) =>
      i % 64 < 40 && i > 64 * 6 ? (n * 90 + i) % 250 : c,
    ),
  }));
  const played = await watch(...Array(20).fill(video).flat());
  assert(played.time <= 560, `waited ${played.time} ms`);
});
