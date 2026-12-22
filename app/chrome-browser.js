// The same work as in Ishara's own browser, but in a tab of its own in the
// person's Chrome, where they're signed in. Their mouse, their keyboard and
// the tab they're looking at stay theirs.
const { OwnBrowser, address } = require("./own-browser");
const { sketchPage } = require("./page-sketch");
const { isPrivate } = require("./privacy");

// A link that opens a new tab would jump in front of the person.
const stayHere = (x, y) => `(() => {
  const link = document.elementFromPoint(${x}, ${y})?.closest("a[target]");
  if (link && /^https?:/.test(link.href)) link.target = "_self";
})()`;

class ChromeBrowser extends OwnBrowser {
  constructor({ link, words = () => [], forward = () => {}, ...options }) {
    super({ create() {}, ...options });
    Object.assign(this, { link, words, forward, kind: "chrome" });
    this.info = {};
    this.messages = [];
  }
  get exists() {
    return this.link.connected && this.tab != null;
  }
  get page() {
    if (!this.exists) return null;
    const nav = (to) => this.link.ask("nav", { tab: this.tab, to });
    return {
      getTitle: () => this.info.title || "",
      getURL: () => this.info.url || "",
      reload: () => nav("reload"),
      navigationHistory: {
        canGoBack: () => true,
        canGoForward: () => true,
        goBack: () => nav("back"),
        goForward: () => nav("forward"),
      },
    };
  }
  happened({ event, tab, from, text, accept }) {
    if (event === "tab" && from === this.tab) this.tab = tab;
    if (tab !== this.tab) return;
    if (event === "gone" || event === "stopped") {
      this.tab = null;
      this.info = {};
      this.changed();
    }
    if (event === "dialog")
      this.messages.push(
        `The page said “${text}” and Ishara ${accept ? "closed it" : "answered Cancel"}.`,
      );
  }
  send(method, params) {
    if (!this.exists) throw Error("Paused · The tab was closed.");
    return this.link.ask("cdp", { tab: this.tab, method, params });
  }
  async ask(expression) {
    const { frameTree } = await this.send("Page.getFrameTree");
    const { executionContextId: contextId } = await this.send(
      "Page.createIsolatedWorld",
      { frameId: frameTree.frame.id, worldName: "ishara" },
    );
    const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
      expression,
      contextId,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) throw Error("The page couldn’t be read.");
    return result.value;
  }
  async look() {
    if (!this.exists) throw Error("Paused · The tab was closed.");
    this.info = await this.link.ask("info", { tab: this.tab });
    const title =
      this.info.title + " " + (URL.parse(this.info.url)?.host || "");
    // The same rule as on the screen: an AI never sees these pages.
    if (isPrivate({ program: "", title }, this.words()))
      throw Error("Paused · This page looks private, so your AI can’t see it.");
    return this.info;
  }
  async open(text, signal) {
    const word = text.trim().toLowerCase();
    if (word === "current" || word === "show") {
      if (!this.url) return "No page is open. Browse an address first.";
      if (word === "show") await this.show();
      else await this.reveal();
      return "";
    }
    const url = address(text);
    const { tab, error } = await this.link.ask("open", {
      url,
      tab: this.tab,
      fresh: this.opened !== this.task || !this.task,
    });
    this.tab = tab;
    this.opened = this.task;
    await this.reveal();
    // A download or a second redirect stops the first one. That's no failure.
    if (error && !/ERR_ABORTED/.test(error)) {
      const code = /ERR_[A-Z_]+/.exec(error)?.[0] || "";
      return `The page didn't open (${code}). Check the address or try another one.`;
    }
    await this.settle(signal, 12000);
    return "";
  }
  async settle(signal, longest = 5000) {
    await this.delay(220);
    const start = performance.now();
    while (performance.now() - start < longest) {
      signal?.throwIfAborted();
      const { status } = await this.look();
      if (status === "complete") break;
      if (performance.now() - start > 2500 && (await this.interactive())) break;
      await this.delay(120);
    }
    signal?.throwIfAborted();
    await this.calm(signal);
    await this.look();
  }
  async frame() {
    this.used = Date.now();
    await this.look();
    this.drawn = false;
    // A busy page such as a dashboard can take a few seconds to draw.
    const shoot = (wait) =>
      Promise.race([
        this.send("Page.captureScreenshot", {
          format: "jpeg",
          quality: 82,
          optimizeForSpeed: true,
        }).catch(() => null),
        this.delay(wait).then(() => null),
      ]).then((shot) =>
        shot?.data ? "data:image/jpeg;base64," + shot.data : "",
      );
    const sketch = () =>
      this.ask(sketchPage)
        .catch(() => null)
        .then((p) =>
          /^data:image\/jpeg;base64,.{100}/.test(p || "") ? p : "",
        );
    // Chrome draws nothing while its window is covered or minimized. After one
    // miss, don't wait for that again on every look.
    if (!(Date.now() - this.covered < 20000)) {
      const shot = await shoot(3500);
      if (shot) return shot;
      this.covered = Date.now();
    }
    let picture = await sketch();
    // One more try before asking the person: the page may still be loading.
    if (!picture) {
      await this.delay(800);
      picture = await shoot(6000);
      if (!picture) {
        picture = await sketch();
        this.drawn = !!picture;
      }
    } else this.drawn = true;
    if (!picture) throw Error("Paused · Couldn’t see the page. Ask again.");
    return picture;
  }
  async note() {
    const said = this.messages.splice(0);
    const note = await super.note();
    return [
      note.replace("Ishara's own browser", "your tab in the person's Chrome"),
      this.drawn &&
        "The image is a simple drawing of the page, since its window is covered. Places and words are exact; icons and some photos are only boxes.",
      ...said,
    ]
      .filter(Boolean)
      .join("\n");
  }
  async step(step, signal) {
    if (step.action.includes("click") && Number.isFinite(step.x)) {
      const { x, y } = await this.place(step.x, step.y);
      await this.ask(stayHere(x, y)).catch(() => {});
    }
    return super.step(step, signal);
  }
  async show() {
    if (!this.exists) return false;
    await this.link.ask("show", { tab: this.tab });
    this.covered = 0;
    this.info = await this.link.ask("info", { tab: this.tab });
    // Windows may only blink Chrome's button in the taskbar.
    await this.forward(this.info.title || "");
    return true;
  }
  shownIn() {
    return this.tab;
  }
  bring() {
    return this.show().catch(() => {});
  }
  // The work is over: Chrome's “started debugging” bar may go.
  rest() {
    if (this.exists) this.link.ask("rest", { tab: this.tab }).catch(() => {});
  }
  // Work beside the person is over. A tab that was only read goes away again,
  // unless they are looking at it.
  leave(keep) {
    const { tab } = this;
    if (!this.exists) return;
    this.rest();
    this.tab = null;
    if (!keep)
      this.link
        .ask("info", { tab })
        .then(({ active }) => !active && this.link.ask("close", { tab }))
        .catch(() => {});
  }
  // The tab and the sign-ins are the person's. Nothing to clean up.
  async forget() {}
  destroy() {}
}
module.exports = { ChromeBrowser };
