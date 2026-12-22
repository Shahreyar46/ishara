// Compares the pixels around a click, as 4 bytes each.
//
// Before the pointer arrives, only small JPEG noise and a text cursor may
// differ. Moving the pointer there changes the picture by itself: the pointer
// is drawn over it and many buttons darken a little. With `hover`, skip the
// pointer and ignore such light changes. Other words still count as a change.
function samePatch(first, second, width, hover, most = 320) {
  if (!first.length || first.length !== second.length) return false;
  const pixels = first.length / 4;
  const limit = Math.min(most, Math.ceil(pixels * (hover ? 0.005 : 0.003)));
  const least = hover ? 240 : 84;
  let different = 0;
  for (let i = 0; i < first.length; i += 4) {
    if (
      Math.abs(first[i] - second[i]) +
        Math.abs(first[i + 1] - second[i + 1]) +
        Math.abs(first[i + 2] - second[i + 2]) <=
      least
    )
      continue;
    if (hover) {
      const x = ((i / 4) % width) - hover.x;
      const y = Math.floor(i / 4 / width) - hover.y;
      // In the small core, skip just the pointer's own outline.
      const skipped = hover.tip
        ? x > -3 && x < 14 && y > -3 && y < 21
        : x > -14 && x < 26 && y > -16 && y < 30;
      if (skipped) continue;
    }
    if (++different > limit) return false;
  }
  return true;
}
function onlyCaret(first, second, width) {
  let from = Infinity;
  let to = -1;
  for (let i = 0; i < first.length; i += 4) {
    const off =
      Math.abs(first[i] - second[i]) +
      Math.abs(first[i + 1] - second[i + 1]) +
      Math.abs(first[i + 2] - second[i + 2]);
    if (off <= 84) continue;
    const x = (i / 4) % width;
    from = Math.min(from, x);
    to = Math.max(to, x);
    if (to - from > 2) return false;
  }
  return true;
}
// The same words or picture in other colors: what a menu or link shows while the
// pointer is over it. Compares where the marks are, not how dark they are.
function sameInk(first, second) {
  const marks = (pixels) => {
    const light = [];
    for (let i = 0; i < pixels.length; i += 4)
      light.push(pixels[i] + pixels[i + 1] + pixels[i + 2]);
    const ground = light.slice().sort((a, b) => a - b)[light.length >> 1];
    return light.map((l) => Math.abs(l - ground) > 110);
  };
  const [one, two] = [marks(first), marks(second)];
  let both = 0;
  let either = 0;
  for (let i = 0; i < one.length; i++) {
    if (one[i] && two[i]) both++;
    if (one[i] || two[i]) either++;
  }
  return either > 20 && both / either > 0.6;
}
// Only what is right under the click: the words or picture of one button. A
// tooltip or a list opening next to it doesn't change what gets clicked.
function sameCore(first, second, width, at, hover = false) {
  if (!first.length || first.length !== second.length) return false;
  const height = first.length / 4 / width;
  const left = Math.max(0, at.x - 36);
  const right = Math.min(width, at.x + 36);
  const top = Math.max(0, at.y - 12);
  const bottom = Math.min(height, at.y + 12);
  const cut = (pixels) =>
    Buffer.concat(
      Array.from({ length: bottom - top }, (_, row) =>
        pixels.subarray(
          ((top + row) * width + left) * 4,
          ((top + row) * width + right) * 4,
        ),
      ),
    );
  // A text cursor that blinks in an empty box is one thin upright line.
  const [one, two] = [cut(first), cut(second)];
  if (onlyCaret(one, two, right - left)) return true;
  if (hover && sameInk(one, two)) return true;
  return samePatch(one, two, right - left, {
    x: at.x - left,
    y: at.y - top,
    tip: true,
  });
}
module.exports = { samePatch, sameCore };
