// Ishara on the desktop. The main process sends only a mood, never text; a
// click opens the bar, a drag moves the mark, the × hides it and a
// right-click opens Ishara's menu. Nothing here can approve, start or stop
// an action.
const { turned, appear, pulse, said, dragged } = markMotion;
const mark = document.getElementById("mark");
const coin = document.getElementById("coin");
const float = document.getElementById("float");
const hide = document.getElementById("hide");
// The back of the coin is the same mark, so it never reads backwards.
coin.append(coin.querySelector(".dmark-face").cloneNode(true));

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let mood = "idle";
let angle = 0;
let shown = performance.now();
let changed = -Infinity;
let last = shown;
let frame = 0;

function label() {
  coin.setAttribute("aria-label", said(mood, tr));
  coin.title = coin.getAttribute("aria-label");
  hide.setAttribute("aria-label", tr("Hide from the desktop"));
  hide.title = hide.getAttribute("aria-label");
}

function draw(now) {
  frame = 0;
  const elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;
  const still = reduce.matches;
  angle = turned(angle, mood, elapsed, still);
  const scale = appear(now - shown, still) * pulse(now - changed, still);
  coin.style.transform = `perspective(320px) scale(${scale.toFixed(3)}) rotateY(${angle.toFixed(1)}deg)`;
  const moving =
    mood === "working" ||
    angle !== 0 ||
    now - shown < 450 ||
    now - changed < 320;
  if (moving && !still) frame = requestAnimationFrame(draw);
}
function wake() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(draw);
}

function become(next) {
  if (next === mood) return;
  mood = next;
  mark.dataset.mood = mood;
  changed = performance.now();
  label();
  wake();
}

markBridge.state((message) => {
  if (!message || typeof message !== "object") return;
  if (typeof message.theme === "string")
    document.documentElement.dataset.theme = message.theme;
  if (typeof message.locale === "string") {
    setUiLanguage(message.locale);
    label();
  }
  // One of Ishara's real clicks: the arrow presses once.
  if (message.tap === true && !reduce.matches) {
    mark.classList.remove("is-tap");
    void mark.offsetWidth;
    mark.classList.add("is-tap");
  }
  if (message.appear) {
    shown = performance.now();
    wake();
  }
  if (
    ["idle", "listening", "working", "asking", "done", "stopped"].includes(
      message.mood,
    )
  )
    become(message.mood);
});

// Only a real press opens Ishara or moves it. A press that moves 5 px or
// more is a drag; the main process hears only how far, and places the mark.
let press = null;
coin.addEventListener("pointerdown", (event) => {
  if (!event.isTrusted || event.button !== 0) return;
  coin.setPointerCapture(event.pointerId);
  press = { x: event.screenX, y: event.screenY, moved: false };
  markBridge.grab();
});
coin.addEventListener("pointermove", (event) => {
  if (!press || !event.isTrusted) return;
  const dx = event.screenX - press.x;
  const dy = event.screenY - press.y;
  if (!press.moved && !dragged(dx, dy)) return;
  if (!press.moved) mark.classList.add("is-dragging");
  press.moved = true;
  markBridge.move(dx, dy);
});
function release(event, done) {
  if (!press || !event.isTrusted) return;
  const { moved } = press;
  press = null;
  mark.classList.remove("is-dragging");
  markBridge.drop();
  if (done && !moved && event.button === 0) markBridge.open();
}
coin.addEventListener("pointerup", (event) => release(event, true));
coin.addEventListener("pointercancel", (event) => release(event, false));
hide.addEventListener("click", (event) => {
  if (event.isTrusted && event.button === 0) markBridge.hide();
});
coin.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  if (event.isTrusted) markBridge.menu();
});
// Pointer events tell the main process when the mark is under the pointer,
// so the rest of the window lets clicks pass.
float.addEventListener("pointerenter", () => {
  mark.classList.add("is-over");
  markBridge.over(true);
});
float.addEventListener("pointerleave", () => {
  mark.classList.remove("is-over");
  markBridge.over(false);
});
mark.addEventListener("animationend", (event) => {
  if (event.animationName === "dmark-tap") mark.classList.remove("is-tap");
});
reduce.addEventListener("change", wake);

label();
wake();
