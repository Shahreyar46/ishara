const assert = require("node:assert/strict");
const test = require("node:test");
const { Speech } = require("../app/speech");

const block = (volume) => {
  const data = Buffer.alloc(640);
  for (let i = 0; i < 320; i++)
    data.writeInt16LE(i % 2 ? volume : -volume, i * 2);
  return data;
};
test("blocks pushed while muted are dropped, and 300 ms after unmute too", () => {
  let submitted = 0;
  const speech = new Speech(
    () => {},
    () => submitted++,
    undefined,
    16000,
  );
  speech.mute(true);
  for (let i = 0; i < 60; i++) speech.push(block(3000));
  speech.mute(false);
  for (let i = 0; i < 14; i++) speech.push(block(3000));
  assert.equal(submitted, 0);
  assert.equal(speech.active, false);
  for (let i = 0; i < 50; i++) speech.push(block(3000));
  for (let i = 0; i < 45; i++) speech.push(block(0));
  assert.equal(submitted, 1);
});
