const assert = require("node:assert/strict");
const test = require("node:test");
const { Speech } = require("../app/speech");

const block = (volume) => {
  const data = Buffer.alloc(640);
  for (let i = 0; i < 320; i++)
    data.writeInt16LE(i % 2 ? volume : -volume, i * 2);
  return data;
};
const settled = () => new Promise((resolve) => setImmediate(resolve));
async function speak(speech, volume, blocks) {
  for (let i = 0; i < blocks; i++) {
    speech.push(block(volume));
    await settled();
  }
}
function listen(text) {
  let ended = 0;
  const speech = new Speech(
    () => {},
    () => ended++,
    undefined,
    16000,
  );
  speech.useLocalTranscription(async () => text);
  speech.complete = (said) => said === "open calculator";
  return { speech, ended: () => ended };
}

test("a complete command doesn't wait for the whole pause", async () => {
  const quick = listen("open calculator");
  await speak(quick.speech, 3000, 30);
  await speak(quick.speech, 0, 19);
  assert.equal(quick.ended(), 1);
  const other = listen("open calculator and");
  await speak(other.speech, 3000, 30);
  await speak(other.speech, 0, 19);
  assert.equal(other.ended(), 0);
  await speak(other.speech, 0, 25);
  assert.equal(other.ended(), 1);
});
test("a fan that starts while someone speaks doesn't hold the sentence open", async () => {
  const { speech, ended } = listen("write a letter");
  await speak(speech, 3000, 30);
  await speak(speech, 500, 100);
  assert.equal(ended(), 1);
});
test("someone who speaks on, softer and louder, is not cut off", async () => {
  const { speech, ended } = listen("write a letter");
  for (let i = 0; i < 20; i++) {
    await speak(speech, 3000, 6);
    await speak(speech, 600, 4);
  }
  assert.equal(ended(), 0);
});
