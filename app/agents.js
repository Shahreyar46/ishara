// Lets an agent the person already runs (Claude Code, Codex, Cursor) look at
// the screen and act through Ishara. Off by default. The running app does the
// work, so its privacy view, questions, takeover and Escape apply as usual.
// A random token in the person's own app folder keeps other accounts out.
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { randomBytes, timingSafeEqual, createHash } = require("node:crypto");

const limit = 64 * 1024;
const tokenFile = (folder) => path.join(folder, "agents-token");
function address(folder, platform = process.platform) {
  const id = createHash("sha256").update(folder).digest("hex").slice(0, 16);
  return platform === "win32"
    ? "\\\\.\\pipe\\ishara-" + id
    : path.join(folder, "agents.sock");
}
const equal = (a, b) => {
  const [x, y] = [a, b].map((v) =>
    createHash("sha256")
      .update(String(v ?? ""))
      .digest(),
  );
  return timingSafeEqual(x, y);
};

class Agents {
  constructor({ folder, handlers, platform }) {
    Object.assign(this, { folder, handlers });
    this.address = address(folder, platform);
    this.sockets = new Set();
  }
  start() {
    if (this.server) return;
    const token = randomBytes(32).toString("hex");
    fs.writeFileSync(tokenFile(this.folder), token, { mode: 0o600 });
    if (!this.address.startsWith("\\\\"))
      fs.rmSync(this.address, { force: true });
    this.server = net.createServer((socket) => this.connection(socket, token));
    this.server.on("error", () => this.stop());
    this.server.listen(this.address, () => {
      if (!this.address.startsWith("\\\\")) fs.chmodSync(this.address, 0o600);
    });
  }
  connection(socket, token) {
    this.sockets.add(socket);
    socket.on("close", () => this.sockets.delete(socket));
    socket.on("error", () => {});
    socket.setEncoding("utf8");
    let text = "";
    let queue = Promise.resolve();
    socket.on("data", (part) => {
      text += part;
      if (text.length > limit) return socket.destroy();
      const lines = text.split("\n");
      text = lines.pop();
      for (const line of lines)
        queue = queue.then(() => this.answer(socket, line, token));
    });
  }
  async answer(socket, line, token) {
    let reply;
    try {
      const message = JSON.parse(line);
      if (!equal(message?.token, token)) return socket.destroy();
      if (!Object.hasOwn(this.handlers, message.method))
        throw Error("Unknown request.");
      reply = { value: await this.handlers[message.method](message.params) };
    } catch (error) {
      reply = { error: error.message || "Failed." };
    }
    if (!socket.destroyed) socket.write(JSON.stringify(reply) + "\n");
  }
  stop() {
    this.server?.close();
    this.server = null;
    for (const socket of this.sockets) socket.destroy();
    fs.rmSync(tokenFile(this.folder), { force: true });
  }
}

// The agent's side. Each call is one line out and one line back.
function call(folder, method, params, timeout = 180000) {
  return new Promise((resolve, reject) => {
    const closed = () =>
      reject(
        Error(
          "Ishara isn’t ready. Open it and turn on Settings → More → Other agents.",
        ),
      );
    let token;
    try {
      token = fs.readFileSync(tokenFile(folder), "utf8");
    } catch {
      return closed();
    }
    const socket = net.connect(address(folder));
    socket.setEncoding("utf8");
    const timer = setTimeout(() => {
      socket.destroy();
      reject(Error("No answer from Ishara."));
    }, timeout);
    let text = "";
    socket.on("connect", () =>
      socket.write(JSON.stringify({ token, method, params }) + "\n"),
    );
    socket.on("data", (part) => {
      text += part;
      if (!text.endsWith("\n")) return;
      clearTimeout(timer);
      socket.end();
      const { value, error } = JSON.parse(text);
      if (error) reject(Error(error));
      else resolve(value);
    });
    socket.on("error", closed);
    socket.on("close", () => {
      clearTimeout(timer);
      closed();
    });
  });
}
module.exports = { Agents, call };
