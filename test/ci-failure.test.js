const test = require("node:test");
const assert = require("node:assert/strict");
const { summary, annotation } = require("../scripts/ci-failure");

test("a failed run shows its failed tests in one annotation", () => {
  const log =
    "ok\n".repeat(5000) + "✖ failing tests:\n\n\x1b[31m✖ one\x1b[0m\n";
  assert.equal(summary(log), "failing tests:\n\n✖ one");
  assert.ok(summary("x".repeat(9000)).length <= 3500);
  assert.equal(
    annotation("50%\r\ndone"),
    "::error title=Why it failed::50%25%0Adone",
  );
});
