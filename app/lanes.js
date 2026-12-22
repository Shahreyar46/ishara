// Employees who work at the same time. There is one mouse, so work on the screen
// still goes one by one. Work on websites needs no mouse: each gets a browser
// tab and a conversation with the AI of its own, beside whatever else goes on.
const { WebWork } = require("./web-work");
const { KnowHow } = require("./know-how");

const most = 3;
const longest = 10 * 60000;
// These work in a page. Anything else belongs to the screen.
const inPage =
  /^(?:browse|move|drag|scroll|type|press|wait|(?:double_|right_|middle_)?click)$/;
const needsPerson =
  "Not done. This step needs the person's own yes, and they are doing something else. Don't look for another way. Leave the page as it is, and say in your report what is waiting for them and where.";
const rule =
  "WEB: You work in a browser tab of your own, behind the person's windows, while they and your colleagues do other things. Start with browse: an address, or words to search for. Images and positions are of that tab. " +
  "To read several pages, such as one for each product, send up to 12 browse steps together: you get the exact words of every page in one reply. The links of a page are listed with their addresses, so browse to them instead of opening menus; an address that starts with / is on the same site. " +
  "You can't see or use the person's screen, programs, files or the page they look at. If the task needs one of those, such as WhatsApp or a file, send open with its name as the only step: the task then moves to the screen. Never type passwords. " +
  "A page that doesn't belong to the task is no result and no reason to stop: browse to the right address. Report that something failed only after you tried it there.";
const startFirst = "Nothing is open yet. Start with browse.";

class Lane {
  // `on` is what the rest of Ishara offers it. See main.js.
  constructor(item, entry, web, on) {
    Object.assign(this, { item, entry, web, on });
    this.controller = new AbortController();
    this.tips = new KnowHow();
    this.over = false;
    this.work = new WebWork({
      web: () => this.web,
      started: () => !!this.web.url,
      start: () => {},
      signal: () => this.controller.signal,
      alive: () => !this.over,
      tell: (step) => this.tell(on.doing(step)),
      plainly: async (step) => {
        const need = this.least(step, null);
        if (need === "refuse") throw Error(on.notAsked);
        if (need) throw Error("Unsupported action: " + needsPerson);
      },
      strict: () => !item.watched,
      said: () => this.said(),
      asks: (step, control, kind) =>
        on.asks(step, control, kind) || !!this.least(step, kind),
      approve: async () => needsPerson,
    });
  }
  // The person's own words, not what a colleague made of them.
  said() {
    const { from, project, origin, text } = this.item;
    return from || project ? origin || "" : text;
  }
  least(step, kind) {
    return this.on.least(step, kind, {
      said: this.said(),
      here: URL.parse(this.web.url || "")?.hostname || "",
    });
  }
  tell(text) {
    if (this.over || !text) return;
    const last = this.entry.steps.at(-1);
    if (last?.text === text) return;
    if (last && !last.ms) last.ms = Math.max(1, Date.now() - last.at);
    this.entry.steps.push({ text, at: Date.now() });
    if (this.entry.steps.length > 60) this.entry.steps.shift();
    this.on.changed();
  }
  start(connect) {
    this.timer = setTimeout(() => {
      this.end("problem", this.on.tr("It took too long."), "timeout");
    }, longest);
    this.timer.unref?.();
    this.web.task = this.entry;
    this.client = connect({
      preferences: rule,
      observe: async (frame, share = true) =>
        share
          ? [
              this.web.url ? await this.web.note() : startFirst,
              this.on.brief(this),
              this.tips.for(this.item.text, this.entry),
              this.web.url && (await this.web.controls()),
            ]
              .filter(Boolean)
              .join("\n")
          : "",
      frame: () => this.picture(),
      act: (steps) => this.act(steps),
      done: (text) =>
        text.startsWith("Paused")
          ? this.end("problem", text)
          : this.end("done", text),
      error: (text) => this.end("problem", text),
      status: (text) => this.tell(text),
    });
    return this.client.ask(this.item.text).catch((error) => {
      this.end("problem", error.message);
    });
  }
  async picture() {
    if (!this.web.url) return this.on.blank();
    for (let i = 0; ; i++)
      try {
        return await this.web.frame();
      } catch (error) {
        // A slow browser is no reason to give up. A private page is.
        if (!/didn’t answer|Couldn’t see/.test(error.message)) throw error;
        if (i) return this.on.blank();
      }
  }
  async act(steps) {
    if (steps.some((s) => s.action === "hand"))
      return this.on.hand(this, steps);
    // A closer look only helps with small print, which it gets as text anyway.
    const near = steps.filter((s) => s.action !== "zoom");
    if (!near.length)
      return "No close-up here. Use the exact text of the page and the list of controls.";
    steps = near;
    const other = steps.find((s) => !inPage.test(s.action));
    if (other) {
      this.end("desk", other.text || "");
      throw Error("Cancelled");
    }
    if (!this.web.url && steps[0].action !== "browse")
      throw Error("Unsupported action: " + startFirst);
    if (steps.some((s) => s.action === "type")) this.wrote = true;
    this.acted = true;
    const said = await this.work.run(steps);
    // The pages it read. If the answer was there, they are the way next time.
    // The addresses it asked for, since the tab may report a page late.
    for (const url of [
      ...steps.filter((s) => s.action === "browse").map((s) => s.text),
      this.web.url,
    ])
      if (/^https:\/\/\S+$/.test(String(url || "").trim()))
        this.read = [
          ...(this.read || []).filter((u) => u !== url.trim()),
          url.trim(),
        ].slice(-6);
    this.on.did?.(
      this.item,
      steps
        .map((s) => [s.action, s.text].filter(Boolean).join(" ").slice(0, 80))
        .join(", "),
    );
    return said;
  }
  end(state, answer = "", why = "") {
    if (this.over) return;
    this.over = true;
    clearTimeout(this.timer);
    this.controller.abort();
    const last = this.entry.steps.at(-1);
    if (last && !last.ms) last.ms = Math.max(1, Date.now() - last.at);
    this.client?.close();
    // A page that was only read is of no use to anyone. One with something
    // written in it may be what the person has to look at.
    this.web.leave?.(this.wrote);
    this.on.ended(this, state, withWay(this, state, String(answer)), why);
  }
}

// What a lane only read and answered from is remembered as a way, unless the
// model named one itself. Pages where it wrote something are not a recipe.
function withWay(lane, state, answer) {
  if (state !== "done" || lane.wrote || !lane.read?.length) return answer;
  if (/\n[\s*_>`-]*WAY[*_`]*:/u.test(answer)) return answer;
  const kind = String(lane.item?.text || "")
    .replace(/[:\s]+/g, " ")
    .trim()
    .slice(0, 80);
  return kind ? `${answer}\nWAY: ${kind}: ${lane.read.join(" ")}` : answer;
}

class Lanes {
  constructor(on) {
    this.on = on;
    this.list = [];
  }
  get room() {
    return this.list.length < most;
  }
  start(item, entry, web, connect) {
    const lane = new Lane(item, entry, web, {
      ...this.on,
      ended: (one, ...rest) => {
        this.list = this.list.filter((l) => l !== one);
        this.on.ended(one, ...rest);
      },
    });
    this.list.push(lane);
    lane.start(connect);
    return lane;
  }
  stop(id) {
    for (const lane of [...this.list])
      if (!id || lane.entry.id === id)
        lane.end("stopped", this.on.tr("Stopped"));
  }
  // What the extension says about a tab goes to whoever has that tab.
  happened(message) {
    for (const lane of [...this.list]) {
      const mine = lane.web.tab === message.tab;
      lane.web.happened?.(message);
      if (mine && message.event === "stopped")
        lane.end("stopped", this.on.tr("Stopped"));
    }
  }
  view() {
    return this.list.map(({ entry }) => entry);
  }
}
module.exports = { Lanes, Lane, needsPerson, withWay };
