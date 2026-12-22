// What to call each open program when listing them aloud. A title ends with
// the program (“Inbox - Slack”), and one app can have many windows.
const known = {
  explorer: "File Explorer",
  msedge: "Edge",
  code: "VS Code",
  applicationframehost: "",
};
const titled = (name) =>
  String(name)
    .replace(/\.exe$/i, "")
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
function openNames(windows, most = 12) {
  const names = [];
  for (const { title, program } of windows) {
    const key = String(program || "").toLowerCase();
    // Store apps share one program, so only their title tells them apart.
    let name = Object.hasOwn(known, key) ? known[key] : titled(program || "");
    if (!name) {
      const last = String(title).split(/\s[-–—|]\s/);
      name = last.length > 1 ? last.at(-1) : title;
    }
    name = name
      .replace(/\u200b/g, "")
      .trim()
      .slice(0, 40);
    if (name && !names.includes(name)) names.push(name);
  }
  return names.slice(0, most);
}
module.exports = { openNames };
