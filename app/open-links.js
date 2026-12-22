// “open bdnews24.com” and “open mailto:…”, without an AI. They go to the
// person's own browser or mail program. (The idea and rules: Freefall.)
const files =
  /\.(?:txt|pdf|docx?|xlsx?|pptx?|csv|png|jpe?g|gif|webp|svg|mp[34]|wav|zip|rar|7z|exe|msi|app|dmg|js|ts|py|php|html?|css|json|md|log|ini|bat|ps1|sh)$/i;
const domain =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?::\d{2,5})?(?:[/?#]\S*)?$/i;

// Returns a safe address, or null when this isn't one.
function link(text) {
  const value = String(text ?? "").trim();
  if (!value || value.length > 2000 || /\s/.test(value)) return null;
  if (/^mailto:/i.test(value)) return draft(value);
  const url = /^https?:\/\//i.test(value)
    ? URL.parse(value)
    : domain.test(value) && !files.test(value)
      ? URL.parse("https://" + value)
      : null;
  return url?.host && !url.username && !url.password ? url.href : null;
}
// Only a subject and a text. Never attachments or hidden recipients.
function draft(value) {
  const url = URL.parse(value);
  if (!url) return null;
  const to = decode(url.pathname);
  if (to === null || (to && !/^[^\s@,;<>"]+@[^\s@,;<>"]+$/.test(to)))
    return null;
  const out = new URLSearchParams();
  for (const [key, text] of url.searchParams) {
    if (!["subject", "body"].includes(key.toLowerCase())) return null;
    out.set(key.toLowerCase(), text);
  }
  const query = out.toString().replaceAll("+", "%20");
  return (
    "mailto:" +
    encodeURIComponent(to).replace("%40", "@") +
    (query && "?" + query)
  );
}
function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}
// What the bar says while it opens.
const linkName = (href) =>
  href.startsWith("mailto:") ? "Mail" : URL.parse(href)?.host || href;

const phrases = [
  /^(?:open(?: up)?|go to|visit)\s+(\S+)$/i,
  /^(\S+)\s+(?:খোলো|খুলো|খুলুন|খোল|ওপেন করো|ওপেন কর|e jao|এ যাও)$/iu,
];
function openLinkCommand(text) {
  const value = String(text)
    .trim()
    .replace(/[.!।]+$/u, "");
  for (const phrase of phrases) {
    const href = link(phrase.exec(value)?.[1]);
    if (href) return { action: "open", text: href };
  }
}
module.exports = { link, linkName, openLinkCommand };
