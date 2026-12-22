// Ishara's hands in this browser. It opens tabs of its own, in a group called
// “Ishara”, and touches no other tab. It listens only to the Ishara on this
// computer that made this folder: both sides prove that they know the secret
// in link.json, and neither sends it.
const methods = new Set([
  "Emulation.setFocusEmulationEnabled",
  "Input.dispatchKeyEvent",
  "Input.dispatchMouseEvent",
  "Input.insertText",
  "Page.captureScreenshot",
  "Page.createIsolatedWorld",
  "Page.getFrameTree",
  "Runtime.evaluate",
]);
const web = (url) => /^https?:\/\//i.test(url || "");

let socket, link, keep;
// Our own tabs. “seen” ones were looked at by the person and stay as they are.
let tabs = {};
let stored;
const load = () =>
  (stored ??= chrome.storage.session.get("tabs").then((saved) => {
    tabs = saved.tabs || {};
  }));
const save = () => chrome.storage.session.set({ tabs });
const attached = new Set();
// The tab the person was looking at before our last click.
let looking;

const hex = (bytes) =>
  [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
async function proof(side, nonce) {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(link.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(
    await crypto.subtle.sign("HMAC", key, text.encode(side + ":" + nonce)),
  );
}
async function join() {
  await load();
  if (socket) return;
  try {
    link ??= await (await fetch(chrome.runtime.getURL("link.json"))).json();
  } catch {
    return;
  }
  if (socket) return;
  const ws = (socket = new WebSocket("ws://127.0.0.1:" + link.port));
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  let trusted = false;
  const send = (value) => ws.readyState === 1 && ws.send(JSON.stringify(value));
  ws.onopen = () => send({ nonce });
  ws.onmessage = async ({ data }) => {
    const message = JSON.parse(data);
    if (!trusted) {
      // Another program could sit on this port. Only Ishara knows the answer.
      if (message.proof !== (await proof("ishara", nonce))) return ws.close();
      trusted = true;
      send({
        proof: await proof("chrome", message.nonce),
        version: chrome.runtime.getManifest().version,
      });
      keep = setInterval(() => send({ event: "alive" }), 20000);
      return;
    }
    try {
      send({ id: message.id, value: (await run(message)) ?? null });
    } catch (error) {
      send({ id: message.id, error: String(error?.message || error) });
    }
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    clearInterval(keep);
    for (const tab of attached) rest(tab);
  };
}
const tell = (value) =>
  socket?.readyState === 1 && socket.send(JSON.stringify(value));

function ours(tab) {
  if (!Object.hasOwn(tabs, tab)) throw Error("That tab isn’t Ishara’s.");
  return Number(tab);
}
async function attach(tab) {
  if (attached.has(tab)) return;
  try {
    await chrome.debugger.attach({ tabId: tab }, "1.3");
  } catch (error) {
    if (!/already attached/i.test(error.message)) throw error;
  }
  attached.add(tab);
  const send = (method, params) =>
    chrome.debugger.sendCommand({ tabId: tab }, method, params);
  await send("Page.enable");
  // The page believes it has the focus. The person's tab really has it.
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
}
// Takes away Chrome's “started debugging” bar when the work is over.
async function rest(tab) {
  attached.delete(tab);
  await chrome.debugger.detach({ tabId: tab }).catch(() => {});
}
async function adopt(tab) {
  tabs[tab.id] = { seen: false };
  await save();
  const [group] = await chrome.tabGroups.query({
    title: "Ishara",
    windowId: tab.windowId,
  });
  const groupId = await chrome.tabs.group({
    tabIds: tab.id,
    ...(group
      ? { groupId: group.id }
      : { createProperties: { windowId: tab.windowId } }),
  });
  if (!group)
    await chrome.tabGroups.update(groupId, { title: "Ishara", color: "green" });
}
const info = async (tab) => {
  const { url, pendingUrl, title, status, active } = await chrome.tabs.get(tab);
  return { url: url || pendingUrl || "", title, status, active };
};

async function run({ do: what, tab, ...more }) {
  if (what === "open") return open(tab, more);
  if (what === "update") return chrome.runtime.reload();
  ours(tab);
  if (what === "info") return info(tab);
  if (what === "rest") return rest(tab);
  if (what === "close") return chrome.tabs.remove(tab);
  if (what === "show") {
    const { windowId } = await chrome.tabs.update(tab, { active: true });
    const { state } = await chrome.windows.get(windowId);
    return void (await chrome.windows.update(windowId, {
      focused: true,
      ...(state === "minimized" ? { state: "normal" } : {}),
    }));
  }
  if (what === "nav") {
    if (more.to === "reload") return chrome.tabs.reload(tab);
    const go = more.to === "back" ? "goBack" : "goForward";
    return chrome.tabs[go](tab).catch(() => {});
  }
  if (what !== "cdp" || !methods.has(more.method))
    throw Error("Unknown request.");
  await attach(tab);
  if (more.params?.type === "mousePressed") {
    const { windowId } = await chrome.tabs.get(tab);
    const [active] = await chrome.tabs.query({ windowId, active: true });
    looking = active?.id === tab ? null : active?.id;
  }
  return chrome.debugger.sendCommand(
    { tabId: tab },
    more.method,
    more.params || {},
  );
}
async function open(tab, { url, fresh }) {
  if (!web(url)) throw Error("Ishara only opens web pages.");
  let id = Object.hasOwn(tabs, tab ?? "") ? Number(tab) : null;
  // A new request never takes a page away that the person has looked at.
  if (id && fresh && (tabs[id].seen || (await info(id)).active)) {
    await rest(id);
    id = null;
  }
  if (!id) {
    const blank = { url: "about:blank" };
    const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
    let made;
    if (windows.some((window) => !window.incognito))
      made = await chrome.tabs.create({ ...blank, active: false });
    else
      [made] = (await chrome.windows.create({ ...blank, focused: false })).tabs;
    await adopt(made);
    id = made.id;
  }
  await attach(id);
  // Strict sign-in cookies only come along because the manifest names all
  // sites. Without that, people would look signed out on their first visit.
  const { errorText } = await chrome.debugger.sendCommand(
    { tabId: id },
    "Page.navigate",
    { url, transitionType: "typed" },
  );
  return { tab: id, error: errorText };
}

// A link of ours that opens a new tab. Follow it, and give the person back the
// tab they were looking at.
chrome.webNavigation.onCreatedNavigationTarget.addListener(
  async ({ sourceTabId: from, tabId: tab }) => {
    await load();
    if (!Object.hasOwn(tabs, from) || !attached.has(from)) return;
    if (looking) chrome.tabs.update(looking, { active: true }).catch(() => {});
    await adopt(await chrome.tabs.get(tab)).catch(() => {});
    await attach(tab).catch(() => {});
    tell({ event: "tab", from, tab });
  },
);
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await load();
  join();
  // Time for the tab that a click of ours opened to go back again.
  setTimeout(async () => {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab?.active || !Object.hasOwn(tabs, tabId)) return;
    tabs[tabId].seen = true;
    save();
  }, 1000);
});
chrome.tabs.onRemoved.addListener(async (tab) => {
  await load();
  attached.delete(tab);
  if (!Object.hasOwn(tabs, tab)) return;
  delete tabs[tab];
  save();
  tell({ event: "gone", tab });
});
chrome.debugger.onDetach.addListener(({ tabId }, reason) => {
  attached.delete(tabId);
  // The person pressed Cancel in Chrome's own bar. That means stop.
  if (reason === "canceled_by_user") tell({ event: "stopped", tab: tabId });
});
// A message from the page would hold everything up, and nobody sees it.
chrome.debugger.onEvent.addListener(({ tabId }, method, params) => {
  if (method !== "Page.javascriptDialogOpening") return;
  const accept = ["alert", "beforeunload"].includes(params.type);
  chrome.debugger
    .sendCommand({ tabId }, "Page.handleJavaScriptDialog", { accept })
    .catch(() => {});
  tell({
    event: "dialog",
    tab: tabId,
    text: String(params.message).slice(0, 300),
    accept,
  });
});
chrome.runtime.onStartup.addListener(join);
chrome.runtime.onInstalled.addListener(join);
chrome.alarms.create("join", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(join);
join();
