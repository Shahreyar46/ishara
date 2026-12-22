// Chrome draws nothing while its window is minimized or behind others, so no
// picture can be taken then. The page itself still knows where everything is.
// This runs in the page, away from its own scripts, and draws what would be on
// screen: backgrounds, text, boxes and pictures, each in its exact place.
function sketch() {
  const W = innerWidth;
  const H = innerHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const pen = canvas.getContext("2d");
  const probe = document.createElement("canvas").getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, W, H);
  pen.textBaseline = "middle";
  const clear = (color) =>
    !color || color === "transparent" || /,\s*0\)$|\/\s*0\)$/.test(color);
  const inside = (box) =>
    box.width > 0 &&
    box.height > 0 &&
    box.bottom > 0 &&
    box.right > 0 &&
    box.top < H &&
    box.left < W;
  // What is really on top there, also inside web components.
  const top = (x, y) => {
    let hit = document.elementFromPoint(x, y);
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  const seen = (element, box) => {
    const x = Math.max(1, Math.min(W - 2, box.left + box.width / 2));
    const y = Math.max(1, Math.min(H - 2, box.top + box.height / 2));
    const hit = top(x, y);
    if (!hit) return true;
    for (let node = hit; node; node = node.parentNode || node.host)
      if (node === element) return true;
    // Text and icons often let clicks through to what is behind them.
    return (
      element.contains(hit) ||
      getComputedStyle(element).pointerEvents === "none"
    );
  };
  const write = (text, box, style, color) => {
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    pen.fillStyle = color || style.color;
    pen.fillText(text, box.left, box.top + box.height / 2, box.width + 2);
  };
  const label = (element) =>
    (
      element.getAttribute("aria-label") ||
      element.getAttribute("alt") ||
      element.getAttribute("title") ||
      element.closest("[aria-label]")?.getAttribute("aria-label") ||
      ""
    ).slice(0, 60);
  const note = (element, box) => {
    pen.strokeStyle = "#999";
    pen.lineWidth = 1;
    pen.strokeRect(box.left, box.top, box.width, box.height);
    const text = label(element);
    if (!text) return;
    pen.save();
    pen.beginPath();
    pen.rect(box.left, box.top, box.width, box.height);
    pen.clip();
    pen.font = "11px sans-serif";
    pen.fillStyle = "#555";
    pen.fillText(text, box.left + 2, box.top + box.height / 2);
    pen.restore();
  };
  const picture = (element, box) => {
    try {
      // A picture from another site would lock the whole drawing.
      probe.clearRect(0, 0, 1, 1);
      probe.drawImage(element, 0, 0, 1, 1);
      probe.getImageData(0, 0, 1, 1);
      pen.drawImage(element, box.left, box.top, box.width, box.height);
    } catch {
      probe.canvas.width = 1;
      note(element, box);
    }
  };
  const field = (element, box, style) => {
    const type = (element.type || "").toLowerCase();
    if (type === "hidden") return;
    pen.lineWidth = element.matches(":focus") ? 3 : 1;
    pen.strokeStyle = element.matches(":focus") ? "#06c" : "#888";
    pen.strokeRect(box.left, box.top, box.width, box.height);
    if (type === "checkbox" || type === "radio") {
      if (element.checked) {
        pen.fillStyle = "#06c";
        pen.fillRect(
          box.left + 3,
          box.top + 3,
          Math.max(2, box.width - 6),
          Math.max(2, box.height - 6),
        );
      }
      return;
    }
    const value =
      element.tagName === "SELECT"
        ? element.selectedOptions[0]?.text || ""
        : element.value || "";
    const text =
      type === "password"
        ? "•".repeat(Math.min(12, value.length))
        : value || element.placeholder || "";
    pen.save();
    pen.beginPath();
    pen.rect(box.left, box.top, box.width, box.height);
    pen.clip();
    const pad = parseFloat(style.paddingLeft) || 4;
    const line = parseFloat(style.fontSize) * 1.3;
    const tall = element.tagName === "TEXTAREA";
    for (const [i, part] of text.split("\n").slice(0, 60).entries())
      write(
        part.slice(0, 400),
        {
          left: box.left + pad,
          top: tall ? box.top + pad + i * line : box.top,
          width: 4000,
          height: tall ? line : box.height,
        },
        style,
        value ? style.color : "#888",
      );
    pen.restore();
  };
  const words = (node, style) => {
    const range = document.createRange();
    // Most of a long page is out of sight. Don't look at every word of it.
    range.selectNodeContents(node);
    if (!node.data.trim() || !inside(range.getBoundingClientRect())) return;
    for (const match of node.data.matchAll(/[^\s-]+-?|-+/g)) {
      if (left-- < 0) return;
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      if (!inside(box) || !seen(node.parentElement, box)) continue;
      const upper = style.textTransform === "uppercase";
      write(upper ? match[0].toUpperCase() : match[0], box, style);
    }
  };
  let left = 6000;
  const later = [];
  const draw = (element, deep) => {
    if (
      left < 0 ||
      /^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(element.tagName)
    )
      return;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.opacity === "0") return;
    // Menus, dialogs and bars lie on top of the rest.
    if (
      !deep &&
      (style.position === "fixed" ||
        style.position === "sticky" ||
        Number(style.zIndex) > 0)
    )
      return void later.push([Number(style.zIndex) || 0, element]);
    const box = element.getBoundingClientRect();
    const visible = style.visibility === "visible" && inside(box);
    if (visible) {
      left--;
      // A waiting layer that lets clicks through must not cover the page.
      if (
        !clear(style.backgroundColor) &&
        style.pointerEvents !== "none" &&
        (!deep || seen(element, box))
      ) {
        pen.fillStyle = style.backgroundColor;
        pen.fillRect(box.left, box.top, box.width, box.height);
      }
      if (parseFloat(style.borderTopWidth) && !clear(style.borderTopColor)) {
        pen.lineWidth = parseFloat(style.borderTopWidth);
        pen.strokeStyle = style.borderTopColor;
        if (parseFloat(style.borderLeftWidth))
          pen.strokeRect(box.left, box.top, box.width, box.height);
        else pen.fillRect(box.left, box.top, box.width, pen.lineWidth);
      }
      if (/^(?:IMG|CANVAS|VIDEO)$/.test(element.tagName))
        return void (seen(element, box) && picture(element, box));
      if (/^(?:svg|IFRAME|OBJECT|EMBED)$/.test(element.tagName))
        return void (seen(element, box) && note(element, box));
      if (/^(?:INPUT|TEXTAREA|SELECT)$/.test(element.tagName))
        return void (seen(element, box) && field(element, box, style));
    } else if (style.overflow !== "visible" && !inside(box)) return;
    for (const child of (element.shadowRoot || element).childNodes)
      if (child.nodeType === 3) {
        if (style.visibility === "visible") words(child, style);
      } else if (child.nodeType === 1) {
        if (child.tagName === "SLOT")
          for (const part of child.assignedElements()) draw(part);
        draw(child);
      }
  };
  draw(document.documentElement, true);
  for (let i = 0; i < later.length && i < 400; i++) {
    const rest = later.splice(i).sort((a, b) => a[0] - b[0]);
    later.push(...rest);
    draw(later[i][1], true);
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}
module.exports = { sketchPage: `(${sketch})()` };
