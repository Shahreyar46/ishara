// Turns a small SVG picture into pencil strokes. A model that places each part
// on the screen by itself leaves gaps between them. In one picture with one
// set of coordinates the parts meet, and here it is only moved and scaled.
const strokes = 80;
const points = 4000;
const problem = (text) => Error(`Invalid sketch: ${text}`);

const numbers = (text) =>
  (
    String(text ?? "").match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || []
  ).map(Number);
const along = (count, at) =>
  Array.from({ length: count }, (_, i) => at((i + 1) / count));

function ellipse(cx, cy, rx, ry) {
  return Array.from({ length: 41 }, (_, i) => {
    const angle = (i / 40) * 2 * Math.PI - Math.PI / 2;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
}
// The SVG specification's own steps from end points to a center (F.6.5).
function arc([x1, y1], [rx, ry, turn, large, sweep, x2, y2]) {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry || (x1 === x2 && y1 === y2)) return [[x2, y2]];
  const cos = Math.cos((turn * Math.PI) / 180),
    sin = Math.sin((turn * Math.PI) / 180);
  const dx = (x1 - x2) / 2,
    dy = (y1 - y2) / 2;
  const px = cos * dx + sin * dy,
    py = cos * dy - sin * dx;
  const grow = Math.sqrt(
    Math.max(1, (px * px) / (rx * rx) + (py * py) / (ry * ry)),
  );
  rx *= grow;
  ry *= grow;
  const part = rx * rx * py * py + ry * ry * px * px;
  const k =
    (!!large === !!sweep ? -1 : 1) *
    Math.sqrt(Math.max(0, (rx * rx * ry * ry - part) / part));
  const qx = (k * rx * py) / ry,
    qy = (-k * ry * px) / rx;
  const cx = cos * qx - sin * qy + (x1 + x2) / 2,
    cy = sin * qx + cos * qy + (y1 + y2) / 2;
  const from = Math.atan2((py - qy) / ry, (px - qx) / rx);
  let by = Math.atan2((-py - qy) / ry, (-px - qx) / rx) - from;
  if (sweep && by < 0) by += 2 * Math.PI;
  if (!sweep && by > 0) by -= 2 * Math.PI;
  return along(Math.max(4, Math.ceil(Math.abs(by) * 7)), (t) => {
    if (t === 1) return [x2, y2];
    const x = rx * Math.cos(from + by * t),
      y = ry * Math.sin(from + by * t);
    return [cx + cos * x - sin * y, cy + sin * x + cos * y];
  });
}
const takes = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
function pathLines(d) {
  const lines = [];
  let line = null,
    at = [0, 0],
    start = [0, 0],
    bend = null,
    last = "";
  const to = (more) => {
    if (!line) lines.push((line = [at]));
    line.push(...more);
    at = line.at(-1);
  };
  for (const [, letter, rest] of d.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    const name = letter.toUpperCase();
    if (!(name in takes)) throw problem(`unknown path command ${letter}`);
    if (name === "Z") {
      if (line) to([start]);
      line = null;
      at = start;
      last = name;
      continue;
    }
    // The two flags of an arc may be written without a space after them.
    const values =
      name === "A"
        ? [
            ...rest.matchAll(
              /([\d.eE+-]+)[\s,]+([\d.eE+-]+)[\s,]+([\d.eE+-]+)[\s,]+([01])[\s,]*([01])[\s,]*([+-]?[\d.]+)[\s,]*([+-]?[\d.]+)/g,
            ),
          ].flatMap((m) => m.slice(1).map(Number))
        : numbers(rest);
    const size = takes[name];
    if (!values.length || values.length % size)
      throw problem(`wrong number of values after ${letter}`);
    for (let i = 0; i < values.length; i += size) {
      const v = values.slice(i, i + size);
      const [ox, oy] = letter === name ? [0, 0] : at;
      const place = (n) => [v[n] + ox, v[n + 1] + oy];
      const kind = name === "M" && i ? "L" : name;
      if (kind === "M") {
        at = start = place(0);
        line = null;
      } else if (kind === "L") to([place(0)]);
      else if (kind === "H") to([[v[0] + ox, at[1]]]);
      else if (kind === "V") to([[at[0], v[0] + oy]]);
      else if (kind === "A") {
        const end = place(5);
        to(arc(at, [...v.slice(0, 5), ...end]));
      } else {
        const cubic = kind === "C" || kind === "S";
        const smooth = kind === "S" || kind === "T";
        const follows = (cubic ? "CS" : "QT").includes(last) && bend;
        const a = at;
        const first = !smooth
          ? place(0)
          : follows
            ? [2 * a[0] - bend[0], 2 * a[1] - bend[1]]
            : a;
        const second = kind === "C" ? place(2) : kind === "S" ? place(0) : null;
        const end = place(size - 2);
        bend = second || first;
        to(
          along(14, (t) =>
            [0, 1].map((n) =>
              second
                ? (1 - t) ** 3 * a[n] +
                  3 * (1 - t) ** 2 * t * first[n] +
                  3 * (1 - t) * t * t * second[n] +
                  t ** 3 * end[n]
                : (1 - t) ** 2 * a[n] +
                  2 * (1 - t) * t * first[n] +
                  t * t * end[n],
            ),
          ),
        );
      }
      last = kind;
    }
  }
  return lines;
}
function pairs(text) {
  const all = numbers(text);
  return Array.from({ length: all.length >> 1 }, (_, i) => [
    all[i * 2],
    all[i * 2 + 1],
  ]);
}
// The lines of the picture in its own coordinates.
function readSketch(text) {
  const svg = String(text ?? "");
  if (/\stransform\s*=/i.test(svg))
    throw problem("write final coordinates without transform");
  const lines = [];
  const shapes = svg.matchAll(
    /<(path|circle|ellipse|line|polyline|polygon|rect)\b([^>]*)>/gi,
  );
  for (const [, tag, rest] of shapes) {
    const read = (name) =>
      rest.match(
        new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`, "i"),
      )?.[1];
    const value = (name, other = 0) => numbers(read(name))[0] ?? other;
    const name = tag.toLowerCase();
    if (name === "path") lines.push(...pathLines(read("d") || ""));
    else if (name === "circle")
      lines.push(ellipse(value("cx"), value("cy"), value("r"), value("r")));
    else if (name === "ellipse")
      lines.push(ellipse(value("cx"), value("cy"), value("rx"), value("ry")));
    else if (name === "line")
      lines.push([
        [value("x1"), value("y1")],
        [value("x2"), value("y2")],
      ]);
    else if (name === "rect") {
      const [x, y] = [value("x"), value("y")];
      const [r, b] = [x + value("width"), y + value("height")];
      lines.push([
        [x, y],
        [r, y],
        [r, b],
        [x, b],
        [x, y],
      ]);
    } else {
      const line = pairs(read("points"));
      if (name === "polygon" && line.length) line.push(line[0]);
      lines.push(line);
    }
  }
  // Some models send only the path itself.
  if (!lines.length && /^\s*m[\s\d.+-]/i.test(svg))
    lines.push(...pathLines(svg));
  const drawn = lines.filter(
    (line) =>
      line.length > 1 &&
      line.some(([x, y]) => Math.hypot(x - line[0][0], y - line[0][1]) > 0),
  );
  if (!drawn.length) throw problem("no lines in it");
  if (drawn.length > strokes) throw problem(`at most ${strokes} lines`);
  if (drawn.flat().length > points) throw problem("too many points");
  if (!drawn.flat(2).every(Number.isFinite)) throw problem("bad number");
  return drawn;
}
// Fits the picture into the given part of the screen without stretching it.
// `ratio` is the screen's width divided by its height, because the grid has
// 1000 steps both ways.
function sketchStep(step, ratio) {
  const lines = readSketch(step.text);
  const xs = lines.flat().map((p) => p[0]),
    ys = lines.flat().map((p) => p[1]);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  const wide = Math.max(...xs) - left,
    high = Math.max(...ys) - top;
  const scale = Math.min(
    wide ? (step.w * ratio) / wide : Infinity,
    high ? step.h / high : Infinity,
  );
  const x = step.x + (step.w - (wide * scale) / ratio) / 2,
    y = step.y + (step.h - high * scale) / 2;
  const round = (n) => Math.round(Math.max(0, Math.min(1000, n)) * 10) / 10;
  const parts = lines.map((line) => {
    const placed = line.map((p) => [
      round(x + ((p[0] - left) * scale) / ratio),
      round(y + (p[1] - top) * scale),
    ]);
    const [from, to] = [placed.shift(), placed.pop()];
    return {
      action: "drag",
      x: from[0],
      y: from[1],
      to_x: to[0],
      to_y: to[1],
      path: placed,
    };
  });
  // One step, so the screen is compared once and not after every line.
  return { ...parts[0], effect: step.effect ?? "none", more: parts.slice(1) };
}
const inStrokes = (steps, ratio) =>
  steps.map((s) => (s.action === "sketch" ? sketchStep(s, ratio) : s));
module.exports = { readSketch, sketchStep, inStrokes };
