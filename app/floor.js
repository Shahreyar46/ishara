// What still needs the person when “Ask before” is off. Text on a web page, in a
// mail or in a chat can try to give the AI orders. These few steps could hand
// over an account or a computer, so they need the person's own words: either
// the request named them, or Ishara asks.
const { terminals } = require("./controls/cost");

const shells =
  /^(?:(?:windows )?(?:terminal|powershell|command prompt)|cmd|pwsh|wt|wsl|bash|git bash|regedit|registry editor|mmc|run|iterm2?|warp)(?:\b.*)?$/i;
const asksForShell =
  /\b(?:terminal|powershell|cmd|command(?: prompt| line)?|shell|bash|script|run|install|npm|git|python|registry)\b|টার্মিনাল|কমান্ড|পাওয়ারশেল|স্ক্রিপ্ট|ইনস্টল|রান কর/iu;
const namesShell = (said) => asksForShell.test(said.normalize("NFC"));

const bare = /^(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}(?::\d+)?(?:[/?#]\S*)?$/u;
// The address in a text that is nothing but an address.
function addressIn(text) {
  const value = String(text || "").trim();
  if (!value || /\s/.test(value)) return null;
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[\w.-]+:\d+/.test(value))
    return URL.parse(value) || { protocol: value.split(":")[0] + ":" };
  return bare.test(value) ? URL.parse("https://" + value) : null;
}
const home = (host) =>
  host
    .replace(/^www\./, "")
    .split(".")
    .slice(-2)
    .join(".");
const searches =
  /(?:^|\.)(?:google\.[a-z.]{2,6}|bing\.com|duckduckgo\.com|youtube\.com|wikipedia\.org)$/;
const inside =
  /^(?:localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)|\.(?:local|internal|lan|home)$/i;

// “ask”, “refuse” or "" for an address. `known` says whether the person uses a
// site, and `here` is the page in front.
function address(url, { said = "", here = "", known = () => false } = {}) {
  if (!url) return "";
  if (!["http:", "https:"].includes(url.protocol)) return "refuse";
  const host = url.hostname.toLowerCase();
  const words = said.toLowerCase();
  const told =
    words.includes(host.replace(/^www\./, "")) || words.includes(home(host));
  if (inside.test(host)) return told ? "" : "refuse";
  if (told || searches.test(host) || known(host)) return "";
  if (here && home(here) === home(host)) return "";
  // A site nobody spoke of, with room for something the AI read: a code from a
  // mail fits in a few digits.
  const carries =
    url.search.length > 1 ||
    url.hash.length > 1 ||
    /\d{4}|[^/]{50}/.test(url.pathname) ||
    host.split(".").some((part) => part.length > 30);
  return carries ? "ask" : "";
}

// Why a step needs the person even when nothing else is asked about.
function floor(step, { said = "", kind, inBrowser, here, known } = {}) {
  if (kind === "run") return namesShell(said) ? "" : "ask";
  if (step.action === "open") {
    if (shells.test(String(step.text).trim()) && !namesShell(said))
      return "refuse";
    return address(addressIn(step.text), { said, here, known });
  }
  // The Run dialog starts anything that is typed into it.
  if (step.action === "press" && /^(?:meta|win|super)\+[rx]$/i.test(step.text))
    return namesShell(said) ? "" : "ask";
  if (step.action === "mail")
    return step.to.includes("@") &&
      !said.toLowerCase().includes(step.to.trim().toLowerCase())
      ? "ask"
      : "";
  if (step.action === "browse" || (step.action === "type" && inBrowser))
    return address(addressIn(step.text), { said, here, known });
  // “Win + R”, then an address that starts a program.
  if (
    step.action === "type" &&
    /^(?:javascript|vbscript|ms-[a-z-]+):/i.test(step.text)
  )
    return "refuse";
  return "";
}
module.exports = { floor, address, addressIn, terminals };
