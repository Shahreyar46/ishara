const test = require("node:test");
const assert = require("node:assert/strict");
const {
  Ears,
  after,
  cutIn,
  isBye,
  isFiller,
  isMadeUp,
  isEcho,
} = require("../app/voice-turns");

test("the name is found however speech spells it", () => {
  for (const [text, rest] of [
    ["Ishara, open calculator.", "open calculator."],
    ["Hey Isara open chrome", "open chrome"],
    ["Ishra scroll down", "scroll down"],
    ["a shara, open paint", "open paint"],
    ["Hey shara, open paint", "open paint"],
    ["hey Eshara. Stop", "Stop"],
    ["um, Ishara open mail", "open mail"],
    ["okay so hey Ishara open mail", "open mail"],
    ["Is hara open mail", "open mail"],
    ["ইশারা, নিচে নামো", "নিচে নামো"],
    ["হেই ইসারা নিচে নামো", "নিচে নামো"],
    ["Ishara", ""],
    ["Hey Ishara.", ""],
  ])
    assert.equal(after(text), rest, text);
  for (const text of [
    "Scroll down",
    "I told Ishara to stop",
    "Isharafat is here",
    "I shared it",
    "Is hard to say",
    "",
  ])
    assert.equal(after(text), null, text);
});
test("fillers, goodbyes and noise phrases are recognised", () => {
  for (const t of ["um", "Uh.", "Hmm", "আচ্ছা", "okay", "thanks"])
    assert.ok(isFiller(t), t);
  assert.ok(!isFiller("open chrome"));
  for (const t of [
    "bye",
    "Thanks, that's all",
    "Okay, bye.",
    "বিদায়",
    "ঠিক আছে থাক",
  ])
    assert.ok(isBye(t), t);
  assert.ok(!isBye("say bye to everyone in the document"));
  for (const t of [
    "Thanks for watching!",
    "Thank you so much for watching",
    "Please subscribe",
    "Please like and share",
    "Subtitles by the Amara.org community",
    "Subscribe",
  ])
    assert.ok(isMadeUp(t), t);
  assert.ok(!isMadeUp("Subscribe to the newsletter in Gmail"));
});
test("the name alone arms listening for 8 seconds", () => {
  const ears = new Ears();
  assert.deepEqual(ears.hear("Ishara", { now: 0 }), { kind: "listening" });
  // The next sentence needs no name, and a filler does not use it up.
  assert.deepEqual(ears.hear("um", { now: 1000 }), { kind: "ignore" });
  assert.deepEqual(ears.hear("open calculator.", { now: 2000 }), {
    kind: "command",
    text: "open calculator",
  });
  // Used up: another nameless sentence is for someone else.
  assert.deepEqual(ears.hear("what time is it", { now: 3000 }), {
    kind: "ignore",
  });
  ears.hear("Ishara", { now: 10000 });
  assert.deepEqual(ears.hear("open calculator", { now: 18500 }), {
    kind: "ignore",
  });
});
test("a follow-up after a task needs no name for 8 seconds", () => {
  const ears = new Ears();
  assert.deepEqual(ears.hear("now close it", { now: 0 }), { kind: "ignore" });
  ears.follow(1000);
  assert.deepEqual(ears.hear("hmm", { now: 2000 }), { kind: "ignore" });
  assert.equal(ears.hear("now close it", { now: 3000 }).kind, "command");
  ears.follow(1000);
  assert.deepEqual(ears.hear("now close it", { now: 9500 }), {
    kind: "ignore",
  });
});
test("goodbye ends the window; so do takeover and Stop", () => {
  const ears = new Ears();
  ears.follow(0);
  assert.deepEqual(ears.hear("thanks, that's all", { now: 100 }), {
    kind: "bye",
  });
  assert.deepEqual(ears.hear("open chrome", { now: 200 }), { kind: "ignore" });
  ears.follow(0);
  ears.close();
  assert.deepEqual(ears.hear("open chrome", { now: 300 }), { kind: "ignore" });
  ears.follow(0);
  assert.deepEqual(ears.hear("Ishara, bye", { now: 400 }), { kind: "bye" });
  assert.deepEqual(ears.hear("open chrome", { now: 500 }), { kind: "ignore" });
});
test("the follow-up waits while Ishara talks, then runs 8 s", () => {
  const ears = new Ears();
  ears.follow(0);
  ears.speaking(true, 1000);
  assert.equal(ears.hear("and the next one", { now: 20000 }).kind, "command");
  const two = new Ears();
  two.follow(0);
  two.speaking(true, 1000);
  two.speaking(false, 30000);
  assert.equal(two.hear("and the next one", { now: 37000 }).kind, "command");
  const three = new Ears();
  three.follow(0);
  three.speaking(true, 1000);
  three.speaking(false, 30000);
  assert.equal(three.hear("and the next one", { now: 39000 }).kind, "ignore");
});
test("our own voice is not a follow-up", () => {
  const ears = new Ears();
  ears.follow(0);
  assert.equal(
    ears.hear("I opened the calculator for you", {
      now: 100,
      own: "I opened the calculator for you.",
    }).kind,
    "ignore",
  );
  assert.ok(isEcho("I opened the calculator", "I opened the calculator now"));
});
test("a plain stop works while a task runs, never otherwise", () => {
  const ears = new Ears();
  assert.deepEqual(ears.hear("stop", { busy: true, now: 0 }), { kind: "stop" });
  assert.deepEqual(ears.hear("stop it", { busy: false, now: 5000 }), {
    kind: "ignore",
  });
});
test("a sentence asked twice gets the same answer", () => {
  const ears = new Ears();
  ears.arm(0);
  const a = ears.hear("open paint", { now: 100 });
  assert.deepEqual(ears.hear("open paint", { now: 120 }), a);
});
test("cutting in while Ishara talks", () => {
  assert.equal(cutIn("stop", "I am opening Chrome"), "stop");
  assert.equal(cutIn("থামো", "Chrome খুলছি"), "stop");
  assert.equal(cutIn("wait", "Done"), "quiet");
  assert.equal(cutIn("be quiet", "Done"), "quiet");
  assert.equal(cutIn("চুপ", "Done"), "quiet");
  assert.equal(cutIn("দাঁড়াও", "Done"), "quiet");
  assert.equal(cutIn("Ishara, no, dogs instead", "Done"), "name");
  // Words in Ishara's own sentence are not a cut-in.
  assert.equal(cutIn("stop", "Press stop to end the recording"), null);
  assert.equal(cutIn("Ishara", "I am Ishara and I opened it"), null);
  assert.equal(
    cutIn("Press stop to end the recording", "Press stop to end the recording"),
    null,
  );
  assert.equal(cutIn("[BLANK_AUDIO]", "Done"), null);
  assert.equal(cutIn("Thanks for watching", "Done"), null);
});
test("nothing here ever returns an approval", () => {
  const ears = new Ears();
  ears.arm(0);
  for (const t of ["yes", "approve", "Ishara, yes approve it", "ok"]) {
    const kind = ears.hear(t, { now: 10 }).kind;
    assert.ok(["ignore", "listening", "command", "stop", "bye"].includes(kind));
  }
});
test("while Ishara talks its room sound is read once a second for a cut-in", async () => {
  const { Speech } = require("../app/speech");
  const clips = [];
  const cuts = [];
  const submitted = [];
  const speech = new Speech(
    () => {},
    (audio) => submitted.push(audio),
    undefined,
    16000,
  );
  speech.useLocalTranscription(async (audio) => {
    clips.push(audio);
    return "stop";
  });
  speech.cutIn = (text) => cuts.push(text);
  const loud = Buffer.alloc(640);
  for (let i = 0; i < 640; i += 2) loud.writeInt16LE(i % 4 ? 3000 : -3000, i);
  speech.mute(true);
  for (let i = 0; i < 49; i++) speech.push(loud);
  assert.equal(clips.length, 0);
  speech.push(loud);
  await new Promise((r) => setImmediate(r));
  assert.equal(clips.length, 1);
  assert.deepEqual(cuts, ["stop"]);
  // Hearing it never starts a request.
  assert.equal(submitted.length, 0);
  // A silent room (headphones) sends nothing to be read.
  const quiet = new Speech(
    () => {},
    () => {},
    undefined,
    16000,
  );
  let read = 0;
  quiet.useLocalTranscription(async () => (read++, ""));
  quiet.cutIn = () => {};
  quiet.mute(true);
  for (let i = 0; i < 120; i++) quiet.push(Buffer.alloc(640));
  assert.equal(read, 0);
});
