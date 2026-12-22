// The person keeps using their computer while Ishara thinks. Moving the mouse
// then is not a reason to throw the work away: wait until their hands are off,
// then go on. Stop and Esc still end everything at once.
const { setTimeout: wait } = require("node:timers/promises");

const stillFor = 700;
const longest = 180000;

class Patience {
  constructor({ cursor, typing, delay = wait, now = () => performance.now() }) {
    Object.assign(this, { cursor, typing, delay, now });
    this.place = null;
    this.at = -Infinity;
  }
  // Call often. Remembers when the mouse or keyboard was last used.
  watch(point) {
    const moved =
      this.place &&
      Math.hypot(point.x - this.place.x, point.y - this.place.y) > 3;
    if (!this.place || moved) this.place = point;
    if (moved || this.typing()) this.at = this.now();
  }
  // Ishara moved the pointer itself. That isn't the person.
  own(point) {
    this.place = point;
  }
  get idle() {
    return this.now() - this.at;
  }
  // Resolves to true once nobody has touched the mouse or keyboard for a
  // moment, or to false when that takes too long.
  async untilStill({ check = () => {}, waiting = () => {}, still = stillFor }) {
    const start = this.now();
    let told = false;
    for (;;) {
      check();
      this.watch(await this.cursor());
      check();
      if (this.idle >= still) return true;
      if (this.now() - start > longest) return false;
      if (!told) {
        told = true;
        waiting();
      }
      await this.delay(45);
    }
  }
}
// The person used the mouse in the middle of a step. The AI looks again and
// continues; nothing is lost.
class TookOver extends Error {
  constructor(done = 0) {
    super("Paused · You took control");
    this.done = done;
  }
}
module.exports = { Patience, TookOver, stillFor };
