// Models name a place on a picture in one of two ways. Gemini and DeepSeek
// use a grid from 0 to 1000. GPT and Claude use the pixels of the picture,
// even when asked for a grid, so a click would land somewhere else. Ask each
// for what it does well and convert here. (Learned from Freefall.)
const { tool } = require("./commands");
const usesPixels = (model) =>
  /(?:^|[/:])(?:gpt|chatgpt|o\d|claude)/i.test(model || "");

const gridWords =
  "Coordinates are normalized to 1000 by 1000, origin top left.";
const toolWords = "All positions and dimensions use 0 to 1000 on each axis.";
const pixelInstructions = (text) =>
  text.replace(
    gridWords,
    "Coordinates are pixels of the newest image, origin top left. Its size is given with it.",
  );
const pixelTool = {
  ...tool,
  description: tool.description.replace(
    toolWords,
    "All positions and dimensions are pixels of the newest image.",
  ),
  parameters: JSON.parse(
    JSON.stringify(tool.parameters).replaceAll(
      '"minimum":0,"maximum":1000',
      '"minimum":0',
    ),
  ),
};

// Reads the size from the picture itself, so it can't disagree with it.
function imageSize(url) {
  const size = readSize(url);
  return size?.width >= 200 && size.height >= 200 ? size : null;
}
function readSize(url) {
  const data = Buffer.from(String(url).split(",")[1] || "", "base64");
  if (data.length > 24 && data.readUInt32BE(0) === 0x89504e47)
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  for (let i = 2; i + 9 < data.length && data[i] === 0xff;) {
    const kind = data[i + 1];
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind))
      return {
        width: data.readUInt16BE(i + 7),
        height: data.readUInt16BE(i + 5),
      };
    i += 2 + data.readUInt16BE(i + 2);
  }
  return null;
}
const sizeNote = (size) =>
  size ? `This image is ${size.width} by ${size.height} pixels.` : "";

const across = ["x", "w", "to_x"];
const down = ["y", "h", "to_y"];
// A place outside the picture stays outside, so the usual check refuses it.
function toGrid(steps, size) {
  if (!Array.isArray(steps) || !size) return steps;
  return steps.map((step) => {
    if (!step || typeof step !== "object") return step;
    const out = { ...step };
    if (Array.isArray(out.path))
      out.path = out.path.map((p) =>
        Array.isArray(p)
          ? [
              Math.round((p[0] * 10000) / size.width) / 10,
              Math.round((p[1] * 10000) / size.height) / 10,
            ]
          : p,
      );
    for (const [keys, length] of [
      [across, size.width],
      [down, size.height],
    ])
      for (const key of keys)
        if (Number.isFinite(out[key]))
          out[key] = Math.round((out[key] * 10000) / length) / 10;
    return out;
  });
}
// The list of button names carries centers on the grid.
function hintToPixels(hint, size) {
  // The list comes last. A page may have the same two characters in its text.
  const start = hint?.lastIndexOf(' [["') + 1 || -1;
  if (start < 0 || !size) return hint;
  try {
    const rows = JSON.parse(hint.slice(start)).map(([role, name, x, y]) => [
      role,
      name,
      Math.round((x * size.width) / 1000),
      Math.round((y * size.height) / 1000),
    ]);
    return hint.slice(0, start) + JSON.stringify(rows);
  } catch {
    return hint;
  }
}
module.exports = {
  usesPixels,
  pixelInstructions,
  pixelTool,
  imageSize,
  sizeNote,
  toGrid,
  hintToPixels,
};
