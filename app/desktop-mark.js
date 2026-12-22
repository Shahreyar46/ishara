// Ishara on the desktop, seen from the main process. It keeps the mood, so
// the window receives a single word and never the text of a request, a
// screenshot or a reply. The window is click-through except over the mark,
// and always while Ishara works, so it can't catch one of Ishara's clicks.
// The person can drag it: the window sends only how far the pointer moved,
// and the main process keeps the mark whole on a screen.
const {
  moodFor,
  settlesIn,
  place,
  fits,
  keepInside,
} = require("./mark-motion");

// No real drag moves further than this; anything more is refused.
const farthest = 100000;
const distance = (n) =>
  typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= farthest;

const size = 144;

class DesktopMark {
  constructor({
    create,
    area,
    look,
    areas = () => [area()],
    saved = () => undefined,
    save = () => {},
    hidden = () => {},
    timers = globalThis,
  }) {
    Object.assign(this, {
      create,
      area,
      look,
      areas,
      saved,
      save,
      hidden,
      timers,
    });
    this.mood = "idle";
    this.busy = false;
    this.hovering = false;
    this.settle = 0;
  }
  get shown() {
    return !!this.win && !this.win.isDestroyed();
  }
  apply(on) {
    if (!on) {
      if (this.shown) this.win.destroy();
      this.win = null;
      this.hovering = false;
      this.start = this.moved = null;
      return;
    }
    if (this.shown) return;
    const win = (this.win = this.create({
      ...this.home(),
      width: size,
      height: size,
    }));
    win.setIgnoreMouseEvents(true, { forward: true });
    // Ishara's own screenshots leave it out, as they do the cursor.
    win.setContentProtection(true);
    win.webContents.on("did-finish-load", () => {
      this.send({ ...this.look(), mood: this.mood, appear: true });
      if (this.shown) win.showInactive();
    });
  }
  // Where the person left it, while that is still on a screen.
  home() {
    const at = this.saved();
    return fits(at, size, this.areas())
      ? { x: at.x, y: at.y }
      : place(this.area(), size);
  }
  // Another display or a moved taskbar.
  position() {
    if (this.shown)
      this.win.setBounds({ ...this.home(), width: size, height: size });
  }
  // A press on the mark. Moves count from where it was then.
  grab(sender) {
    if (!this.from(sender) || this.busy) return false;
    const { x, y } = this.win.getBounds();
    this.start = { x, y };
    this.moved = null;
    return true;
  }
  move(sender, dx, dy) {
    if (!this.from(sender) || this.busy || !this.start) return false;
    if (!distance(dx) || !distance(dy)) return false;
    const at = keepInside(
      { x: this.start.x + Math.round(dx), y: this.start.y + Math.round(dy) },
      size,
      this.areas(),
    );
    this.win.setBounds({ ...at, width: size, height: size });
    this.moved = at;
    return true;
  }
  // The press ends. A moved mark keeps its new place.
  drop(sender) {
    if (!this.from(sender) || !this.start) return false;
    const at = this.moved;
    this.start = this.moved = null;
    if (at) this.save(at);
    return true;
  }
  // The × on the mark. The setting does the rest.
  hide(sender) {
    if (!this.from(sender) || this.busy) return false;
    this.hidden();
    return true;
  }
  // One of Ishara's real clicks: the arrow presses once.
  tap() {
    this.send({ tap: true });
  }
  restyle() {
    this.send(this.look());
  }
  send(message) {
    if (this.shown) this.win.webContents.send("mark:state", message);
  }
  event(name, data) {
    if (name === "busy" || name === "reset") {
      this.busy = name === "busy" && !!data;
      // Work starting ends a drag where it is, unsaved.
      if (this.busy) this.start = this.moved = null;
      this.clickable();
    }
    const next = moodFor(name, data, this.mood);
    if (next === this.mood) return;
    this.mood = next;
    this.timers.clearTimeout(this.settle);
    const after = settlesIn(next);
    if (after)
      this.settle = this.timers.setTimeout(() => {
        if (this.mood !== next) return;
        this.mood = "idle";
        this.send({ mood: "idle" });
      }, after);
    this.send({ mood: next });
  }
  from(sender) {
    return this.shown && sender === this.win.webContents;
  }
  hover(sender, over) {
    if (!this.from(sender)) return false;
    this.hovering = over === true;
    this.clickable();
    return true;
  }
  clickable() {
    if (this.shown)
      this.win.setIgnoreMouseEvents(!this.hovering || this.busy, {
        forward: true,
      });
  }
}

// Off until the person turns it on: the Ask bar, the tray and the shortcut
// already open Ishara and show its work.
const markShown = (config) => config.mark === true;
module.exports = { DesktopMark, size, markShown };
