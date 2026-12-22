const test = require("node:test");
const assert = require("node:assert/strict");
const { bengaliVoice, voice, model } = require("../app/speaking");

const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(40)]);
const reply = (data = wav.toString("base64")) =>
  Response.json({
    steps: [{ type: "model_output", content: [{ type: "audio", data }] }],
  });
const bangla = "ফেসবুক খুলেছি";
function fake(response = reply) {
  const seen = [];
  return {
    seen,
    request: async (url, init) => {
      seen.push([url, init]);
      return response();
    },
  };
}

test("off by default: nothing is sent", async () => {
  const { seen, request } = fake();
  assert.equal(
    await bengaliVoice(bangla, { enabled: false, key: "k", request }),
    "",
  );
  assert.equal(
    await bengaliVoice(bangla, { enabled: undefined, key: "k", request }),
    "",
  );
  assert.equal(seen.length, 0);
});
test("on, Bangla and a key: one request with only the text and a man's voice", async () => {
  const { seen, request } = fake();
  const audio = await bengaliVoice(bangla, {
    enabled: true,
    key: "secret",
    request,
  });
  assert.equal(audio, wav.toString("base64"));
  assert.equal(seen.length, 1);
  const [url, init] = seen[0];
  assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
  assert(!url.includes("secret") && !init.body.includes("secret"));
  assert.equal(init.headers["x-goog-api-key"], "secret");
  assert.equal(init.redirect, "error");
  const body = JSON.parse(init.body);
  assert.equal(body.model, model);
  assert(["Charon", "Puck", "Fenrir", "Orus"].includes(voice));
  assert.deepEqual(body.generation_config.speech_config, [{ voice }]);
  assert.equal(body.input[0].content[0].text, bangla);
  // Nothing else about the person travels with it.
  assert.deepEqual(Object.keys(body).sort(), [
    "generation_config",
    "input",
    "model",
    "response_format",
    "stream",
  ]);
});
test("English, mixed and oversized text is never sent", async () => {
  const { seen, request } = fake();
  for (const text of [
    "Opened Facebook",
    "Facebook খুলেছি",
    "",
    "১২৩",
    "ক".repeat(601),
    42,
    null,
  ])
    assert.equal(
      await bengaliVoice(text, { enabled: true, key: "k", request }),
      "",
    );
  assert.equal(seen.length, 0);
});
test("no saved key: nothing is sent", async () => {
  const { seen, request } = fake();
  for (const key of [undefined, "", null])
    assert.equal(
      await bengaliVoice(bangla, { enabled: true, key, request }),
      "",
    );
  assert.equal(seen.length, 0);
});
test("a failure is silent and is not retried", async () => {
  for (const response of [
    () => new Response("no", { status: 503 }),
    () => {
      throw Error("offline");
    },
    () => Response.json({ steps: [] }),
    () => reply("not base64 !!"),
  ]) {
    const { seen, request } = fake(response);
    assert.equal(
      await bengaliVoice(bangla, { enabled: true, key: "k", request }),
      "",
    );
    assert.equal(seen.length, 1);
  }
});
test("raw sound is wrapped so the bar can play it", async () => {
  const pcm = Buffer.alloc(100, 1);
  const { request } = fake(() => reply(pcm.toString("base64")));
  const out = Buffer.from(
    await bengaliVoice(bangla, { enabled: true, key: "k", request }),
    "base64",
  );
  assert.equal(out.subarray(0, 4).toString(), "RIFF");
  assert.equal(out.length, 144);
});
test("the choice is a plain on or off setting", () => {
  const { setOption } = require("../app/options");
  assert.equal(setOption({}, "googleVoice", true).googleVoice, true);
  assert.throws(() => setOption({}, "googleVoice", "yes"));
});
