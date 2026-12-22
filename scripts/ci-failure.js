// Puts the end of a failed step on the run's summary page, where people can
// read it without signing in to GitHub.
const fs = require("node:fs");

function summary(log) {
  const text = log.replace(/\x1b\[[0-9;]*m/g, "");
  // Node lists every failed test again after this line.
  const at = text.lastIndexOf("failing tests:");
  const part = at < 0 ? text.slice(-3500) : text.slice(at, at + 3500);
  return part.trim();
}
const annotation = (text) =>
  "::error title=Why it failed::" +
  text.replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A");

if (require.main === module) {
  const file = process.argv[2];
  if (file && fs.existsSync(file))
    console.log(annotation(summary(fs.readFileSync(file, "utf8"))));
}
module.exports = { summary, annotation };
