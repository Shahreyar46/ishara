// What Ishara is doing and did lately, for its window. Kept in memory only and
// gone when Ishara closes.
const kept = 20;
const outcomes = {
  done: "done",
  reply: "done",
  paused: "paused",
  note: "stopped",
  missed: "stopped",
  notice: "problem",
};

class Journal {
  constructor({
    now = () => Date.now(),
    changed = () => {},
    ended = () => {},
  } = {}) {
    Object.assign(this, { now, changed, ended });
    this.recent = [];
    this.current = null;
    this.listening = false;
    this.heard = "";
    this.waiting = false;
  }
  view() {
    const { current, recent, listening, heard, waiting } = this;
    return { current, recent, listening, heard, waiting };
  }
  begin(text, { lane = "screen", brain = "" } = {}) {
    if (this.current) this.recent.unshift(this.settle(this.current));
    this.recent.length = Math.min(this.recent.length, kept);
    this.heard = "";
    this.current = {
      text,
      steps: [],
      at: this.now(),
      state: "working",
      lane,
      brain,
      replies: 0,
    };
    this.changed();
  }
  settle(item) {
    if (item.state === "working") {
      Object.assign(item, { state: "stopped", ended: this.now() });
      this.closeStep(item);
      this.ended(item);
    } else this.closeStep(item);
    return item;
  }
  // Which way the request went: instant, direct, workflow or screen.
  lane(name) {
    if (this.current) this.current.lane = name;
  }
  // The first real action. Looking and waiting don't count.
  acted() {
    const { current } = this;
    if (!current) return;
    current.acted = true;
    current.firstAt ??= this.now();
  }
  reply() {
    if (this.current) this.current.replies = (this.current.replies || 0) + 1;
  }
  closeStep(item = this.current) {
    const last = item?.steps.at(-1);
    if (last && !last.ms) last.ms = Math.max(1, this.now() - last.at);
  }
  // Follows the same messages as the bar.
  event(name, data) {
    const { current } = this;
    const working = current?.state === "working";
    if (name === "status" && working) {
      const last = current.steps.at(-1);
      if (last && last.text === data && !last.ms) return;
      this.closeStep();
      current.steps.push({ text: data, at: this.now() });
      // Long tasks repeat the same few steps. The latest ones say enough.
      if (current.steps.length > 60) current.steps.shift();
    } else if (name === "answering" && working) current.answer = data;
    else if (name === "partial") this.heard = data || "";
    else if (name === "listening") this.listening = true;
    else if (name === "review") this.waiting = !!data;
    else if (name === "end" && Object.hasOwn(outcomes, data?.kind)) {
      // A reminder in the bar isn't the end of a request.
      if (!working || (data.kind === "missed" && !current.steps.length)) return;
      this.closeStep();
      const { notice } = data;
      Object.assign(current, {
        state: outcomes[data.kind],
        ended: this.now(),
        answer: notice ? notice.title + ". " + notice.text : data.text,
        // Only a real pause can go on from where it was.
        again:
          data.kind === "paused" ||
          [notice?.left, notice?.right].some((b) =>
            ["carry", "retry"].includes(b?.act),
          ),
      });
      this.ended(current);
    } else if (name === "reset") {
      this.listening = this.waiting = false;
      this.heard = "";
      if (working) {
        this.closeStep();
        Object.assign(current, { state: "stopped", ended: this.now() });
        this.ended(current);
      }
    } else return;
    this.changed();
  }
  // Work that went on beside the current request.
  keep(item) {
    this.recent.unshift(item);
    this.recent.length = Math.min(this.recent.length, kept);
    this.changed();
  }
  forget() {
    this.recent = [];
    if (this.current?.state !== "working") this.current = null;
    this.changed();
  }
}
module.exports = { Journal };
