// Waits for a web page to come to rest before the AI sees it. A picture of a
// page that is still loading costs a whole round: the AI can only wait, or aims
// at something that has moved by the time it answers.
const size = { width: 64, height: 36 };
// A small grey copy of a screen, as one number for each cell.
function thumb(frame, nativeImage) {
  const image = nativeImage.createFromDataURL(frame);
  if (image.isEmpty()) return null;
  const pixels = image.resize({ ...size, quality: "good" }).toBitmap();
  const cells = [];
  for (let i = 0; i + 3 < pixels.length; i += 4)
    cells.push((pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3);
  return cells;
}
// The share of cells that differ. A video or an advert fills only a part.
function moved(a, b) {
  if (!a || !b || a.length !== b.length || !a.length) return 1;
  let count = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 10) count++;
  return count / a.length;
}
// Which cells differ.
function changing(a, b) {
  const set = new Set();
  if (a && b && a.length === b.length)
    for (let i = 0; i < a.length; i++)
      if (Math.abs(a[i] - b[i]) > 10) set.add(i);
  return set;
}
// The same cells changed twice and nothing else did: a video plays there.
function playing(earlier, later) {
  if (!earlier?.size || !later?.size) return false;
  let same = 0;
  for (const i of later) if (earlier.has(i)) same++;
  return same / later.size > 0.9 && same / earlier.size > 0.9;
}
// Nearly one color below the browser's own bars: nothing has been drawn yet.
function empty(cells) {
  if (!cells?.length) return false;
  const page = cells.slice(size.width * 5, -size.width * 2);
  const counts = new Map();
  for (const c of page) {
    const tone = Math.round(c / 6);
    counts.set(tone, (counts.get(tone) || 0) + 1);
  }
  return Math.max(...counts.values()) / page.length > 0.965;
}
// Returns the first picture of a page at rest, or the latest one when the page
// never rests. `look` takes a picture and `stop` says that the request ended.
async function calm(
  look,
  { view, delay, stop = () => false, now, most = 2600 },
) {
  const start = now();
  let frame = await look();
  let before = view(frame);
  let last = null;
  while (frame && !stop() && now() - start < most) {
    await delay(140);
    const next = await look();
    if (!next) return frame;
    const cells = view(next);
    const change = moved(before, cells);
    const cellsChanged = changing(before, cells);
    // A large video never rests. Waiting the whole time cost every look on
    // YouTube 2.6 s.
    if (playing(last, cellsChanged) && !empty(cells)) return next;
    last = cellsChanged;
    frame = next;
    before = cells;
    // What still moves after a second is a video, not a page that loads.
    const still = change < (now() - start > 1000 ? 0.25 : 0.015);
    if (still && !empty(cells)) break;
  }
  return frame;
}
module.exports = { calm, thumb, moved, empty };
