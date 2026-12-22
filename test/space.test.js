const test = require("node:test");
const assert = require("node:assert/strict");
const {
  usesPixels,
  pixelTool,
  pixelInstructions,
  imageSize,
  toGrid,
  hintToPixels,
} = require("../app/space");
const { tool, validate } = require("../app/commands");
const { instructions } = require("../app/realtime");

test("GPT and Claude use pixels, Gemini and others keep the grid", () => {
  for (const id of [
    "gpt-6.1-terra",
    "openai/gpt-6.1-terra",
    "claude-haiku-5-5",
  ])
    assert.ok(usesPixels(id), id);
  for (const id of ["gemini-4-neon", "deepseek-flash", "qwen3-vl:4b", "", null])
    assert.ok(!usesPixels(id), String(id));
});
test("the tool and instructions ask for one kind of position only", () => {
  assert.notEqual(pixelTool.description, tool.description);
  assert.doesNotMatch(JSON.stringify(pixelTool), /1000/);
  assert.notEqual(pixelInstructions(instructions), instructions);
  assert.doesNotMatch(pixelInstructions(instructions), /1000/);
});
test("reads the size of JPEG and PNG pictures", () => {
  const jpeg = Buffer.from("ffd8ffe000040000ffc0000b08032a05a001011100", "hex");
  assert.deepEqual(
    imageSize("data:image/jpeg;base64," + jpeg.toString("base64")),
    {
      width: 1440,
      height: 810,
    },
  );
  assert.equal(imageSize("data:image/jpeg;base64,AA=="), null);
});
test("places turn into the same spot, and stay outside if they were", () => {
  const size = { width: 1440, height: 810 };
  const [drag] = toGrid(
    [{ action: "drag", x: 720, y: 405, to_x: 1440, to_y: 81, text: "a" }],
    size,
  );
  assert.deepEqual(drag, {
    action: "drag",
    x: 500,
    y: 500,
    to_x: 1000,
    to_y: 100,
    text: "a",
  });
  assert.throws(() =>
    validate(toGrid([{ action: "click", x: 1600, y: 10 }], size)),
  );
  assert.deepEqual(toGrid(undefined, size), undefined);
  assert.equal(
    hintToPixels('Rows. [["button","Save",500,500]]', size),
    'Rows. [["button","Save",720,405]]',
  );
});

test("a list of controls becomes pixels, whatever the page says before it", () => {
  const { hintToPixels } = require("../app/space");
  const hint =
    'Visible now:\nsee [["a"]] and [[1]]\nControls: [["button","Send [[x",500,250]]';
  assert.match(
    hintToPixels(hint, { width: 1280, height: 800 }),
    /see \[\["a"\]\] and \[\[1\]\]\nControls: \[\["button","Send \[\[x",640,200\]\]$/,
  );
});
