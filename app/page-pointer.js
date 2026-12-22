// Small scripts for the page itself. The first shows the person where Ishara
// clicks. The other two keep a click on its target when the page moves.

// A pointer that glides to the spot and fades away. It takes no clicks.
const pointAt = (x, y, press) => `(() => {
  const root = document.documentElement;
  const old = globalThis.isharaPointer;
  const from = old?.at || { x: innerWidth / 2, y: innerHeight / 2 };
  old?.node.remove();
  const node = document.createElement("div");
  node.setAttribute("aria-hidden", "true");
  node.style.cssText = "all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none";
  const make = (name, values) => {
    const part = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const key in values) part.setAttribute(key, values[key]);
    return part;
  };
  const art = make("svg", { width: 72, height: 72, viewBox: "-36 -36 72 72" });
  art.style.cssText = "position:absolute;left:-36px;top:-36px;overflow:visible;pointer-events:none";
  const ring = make("circle", { r: 9, fill: "none", stroke: "#16a37b", "stroke-width": 3, opacity: 0 });
  const arrow = make("path", { d: "M0 0V23L6 17.5 10 26.5 14 24.7 10.2 16H18Z", fill: "#16a37b", stroke: "#fff", "stroke-width": 2, "stroke-linejoin": "round" });
  art.append(ring, arrow);
  node.attachShadow({ mode: "closed" }).append(art);
  root.append(node);
  const at = (p) => "translate(" + p.x + "px," + p.y + "px)";
  const to = { x: ${x}, y: ${y} };
  node.animate([{ transform: at(from) }, { transform: at(to) }], { duration: 180, easing: "ease-out", fill: "forwards" });
  if (${!!press}) ring.animate([{ r: "5px", opacity: 1 }, { r: "32px", opacity: 0 }], { delay: 180, duration: 480, easing: "ease-out" });
  node.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 1500, duration: 300, fill: "forwards" }).onfinish = () => node.remove();
  globalThis.isharaPointer = { node, at: to };
})()`;

// Remembers what is at each place, as the AI saw it. Choosing a suggestion
// often closes a list, and everything below it moves up.
const remember = (points) => `(() => {
  globalThis.isharaAims = ${JSON.stringify(points)}.map((point) => {
    if (!point) return null;
    const x = point[0] * innerWidth / 1000, y = point[1] * innerHeight / 1000;
    const node = document.elementFromPoint(x, y)?.closest("a,button,input,select,textarea,label,summary,[role],[onclick],[contenteditable='true']");
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return { node, x, y, left: box.left, top: box.top };
  });
})()`;
const follow = (index) => `(() => {
  const aim = globalThis.isharaAims?.[${index}];
  if (!aim?.node.isConnected) return null;
  const box = aim.node.getBoundingClientRect();
  const dx = box.left - aim.left, dy = box.top - aim.top;
  if (!box.width || (Math.abs(dx) < 3 && Math.abs(dy) < 3)) return null;
  const x = aim.x + dx, y = aim.y + dy;
  const hit = document.elementFromPoint(x, y);
  if (!hit || !(aim.node.contains(hit) || hit.contains(aim.node))) return null;
  return { x: x * 1000 / innerWidth, y: y * 1000 / innerHeight };
})()`;
module.exports = { pointAt, remember, follow };
