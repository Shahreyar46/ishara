// What went wrong, in words that help, and the way back. The bar shows the
// result as a sheet with two buttons. “act” names what the main process does.
const { serviceName } = require("./ai");

const dismiss = (label) => ({ label, act: "dismiss" });
const retry = { label: "Try again", act: "retry" };
const another = { label: "Use another AI", act: "setup:ai" };

function kind(message, connection) {
  if (/microphone/i.test(message)) return "microphone";
  if (/Accessibility in Settings/.test(message)) return "access";
  if (/Windows blocked input/.test(message)) return "protected";
  if (connection === "chatgpt") {
    if (/Sign in with ChatGPT|Codex CLI|launch Codex/.test(message))
      return "signedOut";
    if (/usage limit|rate limit|quota|limit reached/i.test(message))
      return "limit";
  }
  if (connection === "claudecode") {
    if (/Install Claude Code/.test(message)) return "noClaude";
    if (/Sign in to Claude Code/.test(message)) return "claudeOut";
    if (/limit/i.test(message)) return "limit";
  }
  if (/API key|provider key|\bsk-/i.test(message)) {
    // Some services fold a lost connection into their advice about the key.
    if (!/network/i.test(message)) return "key";
  }
  if (/rate limit|quota|more credits|usage limit/i.test(message))
    return "limit";
  if (
    /network|DNS|could not (?:reach|resolve)|timed out|refused|disconnected|lost the connection|fetch failed|connection failed/i.test(
      message,
    )
  )
    return ["custom", "ollama", "studio", "minicpm"].includes(connection)
      ? "server"
      : "offline";
  if (connection === "here" && /download/i.test(message)) return "missing";
  if (connection === "here")
    return /couldn’t start|server/.test(message) ? "onDevice" : "other";
  if (/Start Ollama|local (?:API|server|model)|Ollama/i.test(message))
    return "server";
  return "other";
}

// `other` is an AI of another plan that this person also connected.
function trouble(
  message,
  { connection, platform, tr, original = message, other = "" },
) {
  const service = serviceName(connection);
  const computer = tr(
    platform === "darwin"
      ? "this Mac"
      : platform === "win32"
        ? "this PC"
        : "this computer",
  );
  const id = kind(original, connection);
  const pages = {
    microphone: {
      title: "Ishara can’t hear you",
      text: "Check that the microphone is on and that Ishara may use it. You can still type.",
      left: dismiss("Type instead"),
      right: { label: "Turn on", act: "mic" },
    },
    access: {
      title: "Ishara isn’t allowed to click",
      text: "Turn on “Click and type” and Ishara will finish this for you.",
      left: dismiss("Not now"),
      right: { label: "Turn on", act: "setup:access" },
    },
    protected: {
      title: "Windows protects this window",
      text: "It’s running as administrator, so Ishara can’t click here. You can do this step, then carry on.",
      left: dismiss("Stop"),
      right: { label: "Carry on", act: "carry" },
    },
    signedOut: {
      title: "ChatGPT needs you to sign in",
      text: "Sign in to carry on. Your settings are still here.",
      left: dismiss("Not now"),
      right: { label: "Sign in", act: "setup:chatgpt" },
    },
    noClaude: {
      title: "Claude Code isn’t on {computer} yet",
      text: "Ishara uses your Claude plan through it. Install it, sign in there, then come back.",
      left: dismiss("Not now"),
      right: { label: "Show me how", act: "setup:claude" },
    },
    claudeOut: {
      title: "Claude needs you to sign in",
      text: "Open Claude Code, sign in there, then try again.",
      left: another,
      right: retry,
    },
    limit: {
      title: "You’ve reached your {service} limit",
      text:
        connection === "chatgpt" || connection === "claudecode"
          ? "It comes back when your plan resets. Quick commands still work."
          : "Check your credit with {service}, or try again soon. Quick commands still work.",
      left: dismiss("OK"),
      right: other ? { label: "Carry on with {other}", act: "other" } : another,
    },
    key: {
      title: "{service} didn’t accept your key",
      text: "It may have been deleted or replaced. Paste a new one to carry on.",
      left: dismiss("Not now"),
      right: { label: "Paste a new key", act: "setup:key" },
    },
    offline: {
      title: "Can’t reach {service}",
      text: "Check your internet connection. Quick commands like “Scroll down” still work.",
      left: dismiss("OK"),
      right: retry,
    },
    server: {
      title: "Your server isn’t answering",
      text: ["ollama", "studio", "minicpm"].includes(connection)
        ? "Check that {service} is open on {computer}."
        : "Check that it’s on and on the same network as {computer}.",
      left: another,
      right: retry,
    },
    missing: {
      title: "The model isn’t here yet",
      text: "The download needs to finish first. Quick commands already work.",
      left: another,
      right: { label: "Open the download", act: "setup:local" },
    },
    onDevice: {
      title: "The model on {computer} stopped",
      text: "Closing other large apps can help. Quick commands still work.",
      left: another,
      right: retry,
    },
    other: {
      title: "That didn’t work",
      text: message,
      left: dismiss("OK"),
      right: retry,
    },
  };
  const page = pages[id];
  const values = { service, computer, other: other && serviceName(other) };
  const button = (b) => b && { ...b, label: tr(b.label, values) };
  return {
    id,
    title: tr(page.title, values),
    text: id === "other" ? tr(message) : tr(page.text, values),
    left: button(page.left),
    right: button(page.right),
  };
}

// What was not done, and the offer to ask once more.
const stopped = {
  send: "Not sent",
  pay: "Not paid",
  delete: "Nothing deleted",
  move: "Nothing moved",
  record: "Not recorded",
  run: "Not run",
};
function unanswered(why, effect, tr) {
  const timeout = why === "timeout";
  return {
    id: timeout ? "timeout" : "cancelled",
    title: tr(
      timeout ? "No answer, so Ishara stopped" : stopped[effect] || "Stopped",
    ),
    text: tr(
      timeout
        ? "Ishara waits 24 seconds, then cancels to be safe."
        : "Everything is still as it was, in case you cancelled by accident.",
    ),
    left: dismiss(tr("Discard")),
    right: { label: tr(timeout ? "Ask me again" : "Try again"), act: "carry" },
  };
}
function unsure(tr) {
  return {
    id: "unsure",
    title: tr("Did that work?"),
    text: tr(
      "Ishara clicked, but nothing on screen changed. It stopped so it doesn’t click twice.",
    ),
    left: dismiss(tr("Stop")),
    right: { label: tr("Look again"), act: "carry" },
  };
}
module.exports = {
  kind,
  trouble,
  unanswered,
  unsure,
  kind,
};
