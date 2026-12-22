// Corner shapes follow the system, as in Ishara's other windows.
if (!/Mac/.test(navigator.platform))
  document.documentElement.classList.add("win");
const place = (el, left, top, width, height) =>
  Object.assign(el.style, {
    left: left + "px",
    top: top + "px",
    width: width + "px",
    height: height + "px",
  });
function add(action) {
  const el = document.createElement("div");
  el.className = "mark " + action;
  document.body.append(el);
  return el;
}
// A box stands a little outside its target, but never off the screen.
function drawBox(el, x, y, w, h) {
  const edge = 4;
  const left = Math.max(edge, x - 10);
  const top = Math.max(edge, y - 10);
  const right = Math.min(innerWidth - edge, x + w + 10);
  const bottom = Math.min(innerHeight - edge, y + h + 10);
  place(el, left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}
function drawLine(el, x, y, w, h) {
  place(el, x, y, w, h);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.innerHTML = '<line x2="100%" y2="100%"/>';
  el.append(svg);
}
sky.on("clear", () => document.body.replaceChildren());
sky.on("theme", (id) => (document.documentElement.dataset.theme = id || ""));
sky.on("mark", (s) => {
  if (s.action === "numbers") {
    document.body.replaceChildren();
    for (const [i, { x, y }] of s.points.entries()) {
      const badge = add("number");
      badge.style.left = x + "px";
      badge.style.top = y + "px";
      badge.textContent = String(i + 1);
    }
    return;
  }
  // New words at the same place replace the old ones, and there is only one
  // checklist. Lines may share a corner.
  const spot = [s.action, Math.round(s.x / 12), Math.round(s.y / 12)].join(" ");
  for (const old of document.querySelectorAll(".mark"))
    if (
      (s.action === "label" && old.dataset.spot === spot) ||
      (s.action === "checklist" && old.classList.contains("checklist"))
    )
      old.remove();
  const el = add(s.action);
  el.dataset.spot = spot;
  if (s.color) el.classList.add("c-" + s.color);
  if (s.size) el.classList.add("s-" + s.size);
  const x = (s.x * innerWidth) / 1000;
  const y = (s.y * innerHeight) / 1000;
  if (s.action === "label") {
    place(el, x, y, 0, 0);
    placeLabel(el, s);
    return closable(el, s);
  }
  if (s.action === "checklist") {
    const list = document.createElement("span");
    const items = s.text.split("\n").filter((line) => line.trim());
    for (const [i, line] of items.slice(0, 12).entries()) {
      const item = document.createElement("div");
      item.textContent = line.replace(/^\s*(?:[-*•✓]|\d+[.)])\s*/, "");
      item.className = i < s.done ? "item done" : "item";
      list.append(item);
    }
    place(el, x, y, 0, 0);
    el.append(list);
    list.style.left = Math.min(0, innerWidth - 8 - x - list.offsetWidth) + "px";
    list.style.top =
      Math.min(0, innerHeight - 8 - y - list.offsetHeight) + "px";
    return closable(el, s);
  }
  if (s.action === "arrow") {
    drawArrow(
      el,
      x,
      y,
      (s.to_x * innerWidth) / 1000,
      (s.to_y * innerHeight) / 1000,
    );
    if (s.text) placeCaption(el, s.text);
    return closable(el, s);
  }
  const w = ((s.w || 0) * innerWidth) / 1000;
  const h = ((s.h || 0) * innerHeight) / 1000;
  if (s.action === "line") drawLine(el, x, y, w, h);
  else drawBox(el, x, y, w, h);
  if (s.text) placeCaption(el, s.text);
  closable(el, s);
});
function drawArrow(el, x, y, toX, toY) {
  const left = Math.min(x, toX);
  const top = Math.min(y, toY);
  place(el, left, top, Math.abs(toX - x), Math.abs(toY - y));
  const angle = Math.atan2(toY - y, toX - x);
  const tip = (turn) =>
    `${toX - left - 18 * Math.cos(angle + turn)},${toY - top - 18 * Math.sin(angle + turn)}`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  for (const points of [
    `${x - left},${y - top} ${toX - left},${toY - top}`,
    `${tip(0.45)} ${toX - left},${toY - top} ${tip(-0.45)}`,
  ]) {
    const path = document.createElementNS(svg.namespaceURI, "polyline");
    path.setAttribute("points", points);
    svg.append(path);
  }
  el.append(svg);
}
// The overlay lets every click through, except on this button.
function closable(el, { closable: allowed, x, y }) {
  if (!allowed) return;
  const button = document.createElement("button");
  button.className = "close";
  button.setAttribute("aria-label", "×");
  const { left, top } = (
    el.querySelector("span") || el
  ).getBoundingClientRect();
  const own = el.getBoundingClientRect();
  button.style.left = Math.max(4 - own.left, left - own.left - 11) + "px";
  button.style.top = Math.max(4 - own.top, top - own.top - 11) + "px";
  button.onmouseenter = () => sky.send("overMark", true);
  button.onmouseleave = () => sky.send("overMark", false);
  button.onclick = () => {
    el.remove();
    sky.send("overMark", false);
  };
  el.append(button);
}
