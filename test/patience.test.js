const test = require("node:test");
const assert = require("node:assert/strict");
const { Patience, TookOver } = require("../app/patience");
const { Recovery } = require("../app/recover");

function person(moves) {
  let time = 0;
  const point = { x: 0, y: 0 };
  const patience = new Patience({
    cursor: async () => ({ ...point }),
    typing: () => false,
    now: () => time,
    delay: async (ms) => {
      time += ms;
      if (time < moves) point.x += 20;
    },
  });
  return { patience, time: () => time, point };
}
test("a moving mouse is waited for, and a still one costs nothing", async () => {
  const still = person(0);
  assert.equal(await still.patience.untilStill({}), true);
  assert.equal(still.time(), 0);

  const busy = person(2000);
  const told = [];
  busy.patience.watch({ x: -50, y: 0 });
  assert.equal(
    await busy.patience.untilStill({ waiting: () => told.push(1) }),
    true,
  );
  assert(busy.time() > 2600 && busy.time() < 3000, String(busy.time()));
  assert.equal(told.length, 1);
});
test("Stop ends the wait, and nobody waits forever", async () => {
  const { patience, time } = person(Infinity);
  patience.watch({ x: -50, y: 0 });
  await assert.rejects(
    patience.untilStill({
      check: () => {
        if (time() > 500) throw Error("Cancelled");
      },
    }),
    /Cancelled/,
  );
  assert.equal(await patience.untilStill({}), false);
});
test("keys count too, and Ishara's own pointer doesn't", () => {
  let time = 1000,
    typing = false;
  const patience = new Patience({ typing: () => typing, now: () => time });
  patience.watch({ x: 1, y: 1 });
  assert.equal(patience.idle, Infinity);
  patience.own({ x: 500, y: 500 });
  patience.watch({ x: 500, y: 500 });
  assert.equal(patience.idle, Infinity);
  typing = true;
  patience.watch({ x: 500, y: 500 });
  assert.equal(patience.idle, 0);
});
test("the AI goes on after the person used the mouse, but not after Stop", () => {
  const again = Object.assign(new TookOver(2), { again: true });
  const recovery = new Recovery();
  assert.match(recovery.advice(again), /finished before that: 2.*continue/);
  for (let i = 0; i < 14; i++) assert(recovery.advice(again));
  assert.equal(recovery.advice(again), null);
  assert.equal(new Recovery().advice(new TookOver()), null);
});
