const test = require("node:test");
const assert = require("node:assert/strict");
const { hearWithGoogle } = require("../app/hearing");
const {
  hearElsewhere,
  transcribe,
  voiceReady,
} = require("../app/local-services");
const { Speech, saysStop } = require("../app/speech");
const { Subscription } = require("../app/codex");

const wav = "data:audio/wav;base64,AAA=";
const says = (text) =>
  Response.json({ candidates: [{ content: { parts: [{ text }] } }] });

test("Google gets the sound once, with the key only in its header", async () => {
  const seen = [];
  const request = async (url, init) => {
    seen.push([url, init]);
    return says("ক্যালকুলেটর খোলো");
  };
  assert.equal(
    await hearWithGoogle(wav, { key: "secret", language: "bn", request }),
    "ক্যালকুলেটর খোলো",
  );
  const [[url, init]] = seen;
  assert(!url.includes("secret") && !init.body.includes("secret"));
  assert.equal(init.headers["x-goog-api-key"], "secret");
  assert.equal(init.redirect, "error");
  assert.equal(
    JSON.parse(init.body).contents[0].parts[1].inlineData.data,
    "AAA=",
  );
});
test("silence is nothing, a busy model is replaced, and a bad key is final", async () => {
  assert.equal(
    await hearWithGoogle(wav, { key: "k", request: async () => says("NONE.") }),
    "",
  );
  let calls = 0;
  const busy = async () =>
    calls++ ? says("hi") : new Response("", { status: 429 });
  assert.equal(await hearWithGoogle(wav, { key: "k", request: busy }), "hi");
  calls = 0;
  const refused = async () => (calls++, new Response("", { status: 403 }));
  await assert.rejects(
    hearWithGoogle(wav, { key: "k", request: refused }),
    /403/,
  );
  assert.equal(calls, 1);
});
test("answers to questions never leave this computer", async (t) => {
  t.after(() => hearElsewhere(() => null));
  const used = [];
  hearElsewhere(() => async () => (used.push("google"), "yes"));
  const local = async () => (used.push("here"), Response.json({ text: "yes" }));
  await voiceReady();
  const { signal } = new AbortController();
  assert.equal(await transcribe(wav, local, signal, "bn"), "yes");
  assert.deepEqual(used, ["google"]);
  await transcribe(wav, local, signal, "bn", undefined, true);
  assert.deepEqual(used, ["google", "here"]);
});
test("a pause in the middle of a sentence doesn't end it", () => {
  const clips = [];
  const speech = new Speech(
    () => {},
    (audio) => clips.push(audio),
    undefined,
    16000,
  );
  speech.useLocalTranscription(async () => "");
  const push = (n, level) => {
    for (let i = 0; i < n; i++) speech.push(Buffer.alloc(640, level));
  };
  push(20, 20);
  push(30, 0); // 0.6 s
  push(20, 20);
  assert.equal(clips.length, 0);
  push(40, 0);
  assert.equal(clips.length, 1);
});
test("a quiet microphone is heard once the room is known", () => {
  let started = 0;
  const speech = new Speech(
    () => started++,
    () => {},
    undefined,
    16000,
  );
  const soft = Buffer.alloc(640);
  for (let i = 0; i < 640; i += 2) soft.writeInt16LE(i % 4 ? 220 : -220, i);
  for (let i = 0; i < 150; i++) speech.push(Buffer.alloc(640));
  for (let i = 0; i < 10; i++) speech.push(soft);
  assert.equal(started, 1);
});
test("stop is understood in English and Bangla", () => {
  for (const text of ["Stop.", "Ishara, stop", "থামো।", "বন্ধ করো"])
    assert(saysStop(text), text);
  for (const text of ["Stop the music", "Open the bus stop page"])
    assert(!saysStop(text), text);
});

test("while ChatGPT works, noise is ignored, stop stops and a correction replaces", async () => {
  const events = [];
  const turns = [];
  class Transport {
    async account() {
      return true;
    }
    async request(method, params) {
      if (method === "model/list")
        return {
          data: [
            {
              id: "m",
              model: "m",
              displayName: "M",
              inputModalities: ["text", "image"],
            },
          ],
        };
      if (method === "thread/start") return { thread: { id: "t" } };
      if (method === "turn/start") {
        turns.push(params.input.at(-1).text);
        return { turn: { id: "turn" + turns.length } };
      }
      if (method === "turn/interrupt") events.push("interrupt");
      return {};
    }
    send() {}
    close() {}
  }
  let heard = "";
  let slow;
  hearElsewhere(() => async () => {
    const text = heard;
    await slow;
    return text;
  });
  const bot = new Subscription(
    null,
    {
      localVoice: true,
      hearsElsewhere: true,
      language: "bn",
      status() {},
      arm() {},
      cancel() {},
      partial() {},
      frame: async () => "sample",
      done: () => events.push("done"),
      error: (message) => events.push(message),
      stopped: () => events.push("stopped"),
    },
    Transport,
  );
  const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
  const speak = async (text) => {
    heard = text;
    for (let i = 0; i < 12; i++) bot.audio(Buffer.alloc(640, 20));
    for (let i = 0; i < 40; i++) bot.audio(Buffer.alloc(640));
    await tick();
  };
  await bot.ready;
  await speak("আজকের খবর দেখাও");
  assert.deepEqual(turns, ["আজকের খবর দেখাও"]);
  await speak("");
  await speak("হুম");
  assert.deepEqual(events, []);
  assert(bot.current);
  await speak("না, খেলার খবর দেখাও");
  assert.deepEqual(events, ["interrupt"]);
  // Nothing was done yet, so both halves belong to one request.
  assert.equal(turns.at(-1), "আজকের খবর দেখাও … না, খেলার খবর দেখাও");
  bot.current.rounds = 1;
  await speak("এখন আবহাওয়া দেখাও");
  assert.equal(turns.at(-1), "এখন আবহাওয়া দেখাও");
  await speak("থামো");
  assert.deepEqual(events, ["interrupt", "interrupt", "interrupt", "stopped"]);
  // A cough while the words are still being written down used to lose them.
  let written;
  slow = new Promise((resolve) => (written = resolve));
  await speak("ক্যালকুলেটরে যাও");
  assert(!turns.includes("ক্যালকুলেটরে যাও"));
  slow = null;
  await speak("");
  written();
  await tick();
  assert.equal(turns.at(-1), "ক্যালকুলেটরে যাও");
  bot.close();
  hearElsewhere(() => null);
});
test("a model that doesn't answer in time is replaced", async (t) => {
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort());
  let calls = 0;
  const request = async (_, { signal }) => {
    if (!calls++) signal.throwIfAborted();
    return says("hello");
  };
  assert.equal(await hearWithGoogle(wav, { key: "k", request }), "hello");
  assert.equal(calls, 2);
});

// Spoken "ক্যালকুলেটর খোলো" came back as "Calculator खोलो", in Hindi
// letters, so Ishara didn't know it and asked a model: 3.1 s, not 0.5 s.
test("Google is asked to write Bangla in Bangla letters", async () => {
  let prompt;
  const request = async (url, init) => {
    prompt = JSON.parse(init.body).contents[0].parts[0].text;
    return says("ক্যালকুলেটর খোলো");
  };
  await hearWithGoogle(wav, { key: "k", language: "auto", request });
  assert.match(prompt, /Bangla in Bangla letters/);
  assert.match(prompt, /never in Hindi letters/);
});
