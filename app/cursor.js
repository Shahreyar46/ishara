// Ishara's own cursor: shows where it acts, also when it presses a button
// without moving the person's mouse. It is left out of screen pictures, so it
// can't look like a change to the app underneath. Only Windows does that
// reliably, so only Windows shows it.
const { setTimeout: wait } = require("node:timers/promises");
const tip = 12;

class Cursor {
  constructor({ create, delay = wait }) {
    Object.assign(this, { create, delay });
  }
  async go({ x, y }, press = false) {
    if (this.closed) return;
    this.win ??= this.create();
    const { win } = this;
    clearTimeout(this.hiding);
    const turn = (this.turn = {});
    const from = win.isVisible() ? this.at : { x: x + 60, y: y + 60 };
    if (!win.isVisible()) {
      win.setPosition(Math.round(from.x - tip), Math.round(from.y - tip));
      win.showInactive();
    }
    const frames = 8;
    for (let i = 1; i <= frames; i++) {
      const t = 1 - (1 - i / frames) ** 3;
      this.at = { x: from.x + (x - from.x) * t, y: from.y + (y - from.y) * t };
      win.setPosition(Math.round(this.at.x - tip), Math.round(this.at.y - tip));
      await this.delay(12);
      // A newer target, Stop or quitting wins.
      if (turn !== this.turn || win.isDestroyed()) return;
    }
    if (press) win.webContents.send("mark", "press");
    this.hiding = setTimeout(() => this.hide(), 2500);
    this.hiding.unref?.();
  }
  hide() {
    this.turn = null;
    clearTimeout(this.hiding);
    if (this.win && !this.win.isDestroyed()) this.win.hide();
  }
  close() {
    this.closed = true;
    this.hide();
  }
}
module.exports = { Cursor, size: 60 };
