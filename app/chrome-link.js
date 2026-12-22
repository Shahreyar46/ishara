// The line to Ishara's extension in the person's own Chrome. Ishara writes the
// extension's folder itself, with a port and a secret that only the two of
// them know. A web page or another program can't answer for either side.
const {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { WebSocketServer } = require("ws");

const source = path.join(__dirname, "chrome");
const parts = ["manifest.json", "worker.js"];
const sign = (secret, side, nonce) =>
  createHmac("sha256", secret)
    .update(side + ":" + nonce)
    .digest("hex");
const same = (a, b) =>
  typeof a === "string" &&
  a.length === b.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
const closed = "Paused · Chrome isn’t connected to Ishara.";

class ChromeLink {
  constructor({ folder, icon, changed = () => {}, event = () => {} }) {
    Object.assign(this, { folder, icon, changed, event });
    this.waiting = new Map();
    this.next = 1;
  }
  get connected() {
    return !!this.socket;
  }
  get version() {
    return JSON.parse(fs.readFileSync(path.join(source, parts[0]), "utf8"))
      .version;
  }
  // Writes the folder that the person loads in Chrome once. The secret stays
  // the same, so an update of Ishara doesn't ask them to do it again.
  prepare() {
    const file = path.join(this.folder, "link.json");
    let link;
    try {
      link = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      // Not made yet.
    }
    if (!/^[\da-f]{64}$/.test(link?.secret) || !Number.isInteger(link?.port))
      link = {
        secret: randomBytes(32).toString("hex"),
        port: randomInt(20000, 45000),
      };
    fs.mkdirSync(this.folder, { recursive: true });
    for (const name of parts)
      fs.writeFileSync(
        path.join(this.folder, name),
        fs.readFileSync(path.join(source, name)),
      );
    if (this.icon)
      fs.writeFileSync(
        path.join(this.folder, "icon.png"),
        fs.readFileSync(this.icon),
      );
    fs.writeFileSync(file, JSON.stringify(link), { mode: 0o600 });
    return link;
  }
  start() {
    if (this.server) return;
    const { port, secret } = this.prepare();
    this.server = new WebSocketServer({
      host: "127.0.0.1",
      port,
      maxPayload: 64 << 20,
      // Browsers always say which page or extension is asking.
      verifyClient: ({ origin }) => /^chrome-extension:\/\//.test(origin || ""),
    });
    this.server.on("error", () => this.stop());
    this.server.on("connection", (socket) => this.meet(socket, secret));
  }
  meet(socket, secret) {
    const nonce = randomBytes(32).toString("hex");
    let state = "new";
    const late = setTimeout(() => socket.terminate(), 5000);
    socket.on("error", () => {});
    socket.on("message", (data) => {
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return socket.terminate();
      }
      if (state === "new") {
        if (!/^[\da-f]{64}$/.test(message?.nonce)) return socket.terminate();
        state = "asked";
        socket.send(
          JSON.stringify({
            proof: sign(secret, "ishara", message.nonce),
            nonce,
          }),
        );
      } else if (state === "asked") {
        if (!same(message?.proof, sign(secret, "chrome", nonce)))
          return socket.terminate();
        clearTimeout(late);
        state = "ready";
        if (message.version !== this.version)
          return socket.send(JSON.stringify({ id: 0, do: "update" }));
        this.socket?.terminate();
        this.socket = socket;
        this.changed();
      } else if (message.event) {
        if (message.event !== "alive") this.event(message);
      } else {
        const wait = this.waiting.get(message.id);
        this.waiting.delete(message.id);
        if (message.error !== undefined) wait?.reject(Error(message.error));
        else wait?.resolve(message.value);
      }
    });
    socket.on("close", () => {
      clearTimeout(late);
      if (this.socket !== socket) return;
      this.socket = null;
      this.fail();
      this.changed();
    });
  }
  fail() {
    for (const { reject } of this.waiting.values()) reject(Error(closed));
    this.waiting.clear();
  }
  ask(what, values, timeout = 15000) {
    if (!this.socket) return Promise.reject(Error(closed));
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(Error("Paused · Chrome didn’t answer."));
      }, timeout);
      const done = (end) => (value) => {
        clearTimeout(timer);
        end(value);
      };
      this.waiting.set(id, { resolve: done(resolve), reject: done(reject) });
      this.socket.send(JSON.stringify({ ...values, id, do: what }));
    });
  }
  stop() {
    this.server?.close();
    this.server = null;
    this.socket?.terminate();
    this.socket = null;
    this.fail();
    this.changed();
  }
}
module.exports = { ChromeLink };
