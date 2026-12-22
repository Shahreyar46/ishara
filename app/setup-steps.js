// The order of first-run setup, shared by the setup window and the tests.
// Six frames, always in this order. Choosing a way to connect an AI opens its
// own screens inside frame 2, and the practice runs on the desktop as part of
// frame 5. Only names live here; every word people read is in setup.js.
const Steps = (() => {
  const order = ["welcome", "ai", "voice", "access", "try", "ready"];
  // Screens that belong to a frame without being one.
  const inside = {
    chatgpt: "ai",
    claude: "ai",
    local: "ai",
    key: "ai",
    server: "ai",
    practice: "try",
  };
  // Steps that earlier versions saved. Opening Ishara again lands on the one
  // that took their place.
  const earlier = { mic: "voice", shortcut: "try", practice: "try" };
  // From here on Ishara can be used, so closing the window doesn't start the
  // setup over.
  const usable = ["try", "practice", "ready"];
  const frame = (name) => order.indexOf(inside[name] || name) + 1;
  const stepFor = (saved) => {
    const name = earlier[saved] || saved;
    return order.includes(name) || name in inside ? name : "welcome";
  };
  const onboards = (step) => usable.includes(step);
  return { order, inside, frame, stepFor, onboards };
})();
if (typeof module !== "undefined") module.exports = Steps;
