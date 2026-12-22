const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ownNumber,
  forChat,
  pieces,
  sendToMe,
  sendToChat,
} = require("../app/to-me");

test("a number is only used when it is complete", () => {
  for (const said of [
    "+880 1700-000000",
    "00880 1700000000",
    "01700000000",
    "০১৭০০০০০০০০",
  ])
    assert.equal(ownNumber(said), "8801700000000");
  for (const said of ["", "12345", "hello", "+880 17x0000000", null])
    assert.equal(ownNumber(said), "");
});
test("a report reads well in a chat", () => {
  assert.equal(
    forChat("## AI\n- **New** [post](https://a.example/x)\n\n\n\nEnd"),
    "*AI*\n- *New* post: https://a.example/x\n\nEnd",
  );
});
// A WhatsApp that behaves as told: what its text box holds, what was pressed.
function whatsapp({ opens = true, loses = false } = {}) {
  const state = { box: "", keys: [], sent: 0 };
  return {
    state,
    deps: {
      open: async (url) => {
        state.url = url;
        if (opens) state.box = new URL(url).searchParams.get("text");
      },
      front: () => true,
      type: async (text) => void (state.box += loses ? "" : text),
      press: async (key) => {
        state.keys.push(key);
        if (key === "enter") state.sent++;
      },
      copied: async () => state.box.replace(/\n/g, "\r\n"),
      wait: async () => {},
      sending: () => (state.told = state.sent),
    },
  };
}
const report = {
  number: "8801700000000",
  title: "Ishara · 18/12/2026, 09:00",
  text: "- one\n- two",
};
test("a report is sent once, to the chat of that number", async () => {
  const { state, deps } = whatsapp();
  await sendToMe(report, deps);
  assert.match(state.url, /^whatsapp:\/\/send\?phone=8801700000000&/);
  assert.equal(state.sent, 1);
  assert.equal(state.told, 0, "it is taken out of the line before it is sent");
});
test("nothing is sent when the chat or the text isn't there", async () => {
  for (const trouble of [{ opens: false }, { loses: true }]) {
    const { state, deps } = whatsapp(trouble);
    await assert.rejects(sendToMe(report, deps));
    assert.equal(state.sent, 0);
    assert.equal(state.told, undefined);
  }
});
// A WhatsApp with chats by name. The message box names the open chat.
function chats({
  names = ["News", "Newsroom"],
  draft = "",
  loses = false,
} = {}) {
  const state = { open: "", value: "", keys: [], sent: 0 };
  const box = () => ({
    box: state.open && `Type a message to group ${state.open}`,
    value: state.value,
  });
  return {
    state,
    deps: {
      open: async (url) => void (state.url = url),
      front: () => true,
      find: async (name) => {
        if (names.includes(name)) {
          state.open = name;
          state.value = draft;
        }
        return box();
      },
      read: async () => box(),
      type: async (text) => void (state.value += loses ? "" : text),
      press: async (key) => {
        state.keys.push(key);
        if (key === "enter") state.sent++;
      },
      wait: async () => {},
      sending: () => (state.told = state.sent),
    },
  };
}
test("a report is posted once, in the group with exactly that name", async () => {
  const { state, deps } = chats();
  await sendToChat({ chat: "News", text: "- one\n- two" }, deps);
  assert.equal(state.open, "News");
  assert.equal(state.sent, 1);
  assert.equal(state.told, 0, "it is taken out of the line before it is sent");
});
test("nothing is posted in another chat, over a draft or when the text is lost", async () => {
  for (const [trouble, chat] of [
    [{ names: ["Newsroom"] }, "News"],
    [{ draft: "half a message" }, "News"],
    [{ loses: true }, "News"],
    [{}, ""],
  ]) {
    const { state, deps } = chats(trouble);
    await assert.rejects(sendToChat({ chat, text: "- one" }, deps));
    assert.equal(state.sent, 0);
  }
});
test("a long report is typed in parts that end at a line", async () => {
  const long = Array.from(
    { length: 300 },
    (_, i) => `- news ${i}: https://a.example/${i}`,
  ).join("\n");
  const parts = pieces(long);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((p) => p.length <= 4000 && p));
  assert.ok(parts.slice(0, -1).every((p) => p.endsWith("\n")));
  assert.equal(parts.join(""), long);
  assert.deepEqual(
    pieces("x".repeat(9000)).map((p) => p.length),
    [4000, 4000, 1000],
  );
  const { state, deps } = chats();
  await sendToChat({ chat: "News", text: long }, deps);
  assert.equal(state.sent, 1);
  assert.equal(state.value, long);
});
