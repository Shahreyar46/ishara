const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { PassThrough } = require("node:stream");
const { once } = require("node:events");
const { Agents, call } = require("../app/agents");
const { serve, serveHttp } = require("../app/mcp");

function setup(t, handlers) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-agents-"));
  const agents = new Agents({ folder, handlers });
  t.after(() => {
    agents.stop();
    fs.rmSync(folder, { recursive: true, force: true });
  });
  return { folder, agents };
}
test("an agent reaches the app only while it's turned on", async (t) => {
  const { folder, agents } = setup(t, {
    look: async () => ({ text: "Seen" }),
    act: async () => {
      throw Error("Action cancelled");
    },
  });
  await assert.rejects(call(folder, "look"), /isn’t ready/);
  agents.start();
  await once(agents.server, "listening");
  assert.deepEqual(await call(folder, "look"), { text: "Seen" });
  await assert.rejects(call(folder, "act", {}), /cancelled/);
  await assert.rejects(call(folder, "constructor"), /Unknown request/);
  agents.stop();
  await assert.rejects(call(folder, "look"), /isn’t ready/);
});
test("a wrong token is disconnected without an answer", async (t) => {
  let seen = 0;
  const { agents } = setup(t, { look: async () => seen++ });
  agents.start();
  await once(agents.server, "listening");
  const socket = net.connect(agents.address);
  let data = "";
  socket.on("data", (d) => (data += d)).on("error", () => {});
  socket.write('{"token":"guess","method":"look"}\n');
  await once(socket, "close");
  assert.equal(data, "");
  assert.equal(seen, 0);
});
test("MCP lists its tools and returns pictures and refusals", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const calls = [];
  serve({
    input,
    output,
    request: async (name, args) => {
      calls.push([name, args]);
      if (name === "act") throw Error("Action cancelled");
      return { text: "Here", image: "data:image/jpeg;base64,QUJD" };
    },
  });
  const ask = async (message) => {
    input.write(JSON.stringify(message) + "\n");
    return JSON.parse(String((await once(output, "data"))[0]));
  };
  const start = await ask({
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-06-18" },
  });
  assert.equal(start.result.protocolVersion, "2025-06-18");
  const { result } = await ask({ id: 2, method: "tools/list" });
  assert.deepEqual(
    result.tools.map((t) => t.name),
    ["look", "windows", "focus", "act", "ask", "status", "stop"],
  );
  const look = await ask({
    id: 3,
    method: "tools/call",
    params: { name: "look" },
  });
  assert.deepEqual(look.result.content[1], {
    type: "image",
    data: "QUJD",
    mimeType: "image/jpeg",
  });
  const act = await ask({
    id: 4,
    method: "tools/call",
    params: { name: "act", arguments: { steps: [] } },
  });
  assert.equal(act.result.isError, true);
  assert.equal(calls.length, 2);
  assert.equal((await ask({ id: 5, method: "nope" })).error.code, -32601);
});
test("HTTP needs the secret and refuses web pages", async (t) => {
  const token = "s".repeat(40);
  assert.throws(() => serveHttp({ token: "short" }), /32/);
  const server = serveHttp({
    port: 0,
    token,
    greet: async () => {},
    request: async (name) => ({ text: name + " ok" }),
  });
  t.after(() => server.close());
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/mcp`;
  const post = (headers, body) =>
    fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const authorization = "Bearer " + token;
  const call = {
    id: 1,
    method: "tools/call",
    params: { name: "status" },
  };
  assert.equal((await post({}, call)).status, 401);
  const page = { authorization, origin: "https://evil.example" };
  assert.equal((await post(page, call)).status, 403);
  const good = await (await post({ authorization }, call)).json();
  assert.equal(good.result.content[0].text, "status ok");
  const note = { method: "notifications/initialized" };
  assert.equal((await post({ authorization }, note)).status, 202);
});
