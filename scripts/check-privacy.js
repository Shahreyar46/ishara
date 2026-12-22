// Opens a real system app and checks that privacy.js finds its window, and
// hides it once its name counts as private. Nothing is captured.
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");
const { windowReader, plan, shown } = require("../app/privacy");

async function main() {
  const mac = process.platform === "darwin";
  const program = mac ? "textedit" : "charmap";
  const read = windowReader();
  if (mac) execFileSync("open", ["-a", "TextEdit", "README.md"]);
  else spawn("charmap.exe", { detached: true, stdio: "ignore" }).unref();
  let state, target;
  for (let i = 0; i < 40 && !target; i++) {
    await wait(500);
    state = read();
    target = state.windows.find((w) => w.program === program && !w.desktop);
  }
  console.log(
    state.windows.map((w) => [w.program, w.desktop, !!w.title]).slice(0, 20),
  );
  assert.ok(target, "The app’s window was not found.");
  assert.ok(target.rect.w > 100 && target.rect.h > 100);
  console.log("Window found. Title readable:", !!target.title);
  const unit = { x: 0, y: 0, w: 1, h: 1 };
  const windows = [{ ...target, title: target.title || "Notes", rect: unit }];
  assert.ok(shown(plan(windows, target.id), 500, 500));
  const secret = [{ ...windows[0], title: "Passwords" }];
  assert.equal(plan(secret, target.id).area, null);
  console.log("Privacy check passed on " + process.platform);
  if (mac) execFileSync("pkill", ["-x", "TextEdit"]);
  else execFileSync("taskkill", ["/IM", "charmap.exe", "/F"]);
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
