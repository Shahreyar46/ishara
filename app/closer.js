// A second, larger picture of one part of the screen. Models aim and read far
// better in a close-up: on the ScreenSpot-Pro test, looking again at a cut-out
// around the first guess doubled the hits. It is sent when the AI asks for it
// with “zoom”, and by itself when a click had no visible effect.
const across = 1200;
const least = 120;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// Around a click: wide enough to recognize the place, small enough to read.
function around(x, y, size = 280) {
  return {
    x: clamp(x - size / 2, 0, 1000 - size),
    y: clamp(y - size / 2, 0, 1000 - size),
    w: size,
    h: size,
    mark: { x, y },
  };
}
// A tiny region would show a blur without anything around it.
function region({ x, y, w, h }) {
  const wide = clamp(w, least, 1000);
  const high = clamp(h, least, 1000);
  return {
    x: clamp(x + w / 2 - wide / 2, 0, 1000 - wide),
    y: clamp(y + h / 2 - high / 2, 0, 1000 - high),
    w: wide,
    h: high,
  };
}
// Says which part it is, in the numbers this model uses for places.
function closerNote(part, size) {
  const { width, height } = size || { width: 1000, height: 1000 };
  const at = (n, length) => Math.round((n * length) / 1000);
  const box = [
    `x ${at(part.x, width)} to ${at(part.x + part.w, width)}`,
    `y ${at(part.y, height)} to ${at(part.y + part.h, height)}`,
  ].join(", ");
  return (
    `This is an enlarged close-up of the screen from ${box}. Only use it to see better. Give every position on the full screen, not on the close-up.` +
    (part.mark
      ? " The pink ring shows where your click went. If it isn't on the thing you meant, click that thing instead."
      : "")
  );
}
// Splits a trailing “zoom” from the steps that really do something.
function withoutZoom(steps) {
  const zoom = steps.findLast((s) => s.action === "zoom");
  return {
    rest: steps.filter((s) => s.action !== "zoom"),
    part: zoom ? region(zoom) : null,
  };
}
module.exports = { across, around, region, closerNote, withoutZoom };
