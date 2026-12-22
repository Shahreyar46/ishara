const test = require("node:test");
const assert = require("node:assert/strict");
const { link, openLinkCommand } = require("../app/open-links");
const { local, validate, LocalCommands } = require("../app/commands");
const { clickTarget } = require("../app/controls/map");
const { Speech } = require("../app/speech");

test("websites open without an AI, and file names don't", () => {
  assert.equal(link("bdnews24.com"), "https://bdnews24.com/");
  assert.equal(link("report.pdf"), null);
  assert.equal(link("file:///C:/x"), null);
  assert.equal(link("https://me:pw@a.example"), null);
  assert.deepEqual(local("Open github.com/trending.", "en"), {
    action: "open",
    text: "https://github.com/trending",
  });
  assert.equal(
    openLinkCommand("bdnews24.com খোলো").text,
    "https://bdnews24.com/",
  );
  assert.equal(local("open calculator", "en").text, "calculator");
  assert.equal(openLinkCommand("open a.com and read it"), undefined);
  assert.equal(
    validate([{ action: "open", text: "a.com" }], true)[0].text,
    "https://a.com/",
  );
});
test("a mail draft carries only a subject and a text", () => {
  assert.equal(
    link("mailto:a@b.example?subject=Hi%20there&body=x"),
    "mailto:a@b.example?subject=Hi%20there&body=x",
  );
  assert.equal(link("mailto:a@b.example?bcc=c@d.example"), null);
  assert.equal(link("mailto:a@b.example?attach=C:/x"), null);
  assert.equal(link("mailto:a@b.example,c@d.example"), null);
});
test("“again” repeats a scroll, also sideways commands work", () => {
  const commands = new LocalCommands(() => 0);
  commands.completed({ action: "scroll", dy: -400 });
  assert.deepEqual(commands.match("again"), { action: "scroll", dy: -400 });
  assert.equal(commands.match("again"), undefined);
  assert.deepEqual(local("scroll right", "en"), {
    action: "scroll",
    dy: 0,
    dx: 600,
  });
  assert.deepEqual(local("middle click", "en"), { action: "middle_click" });
  assert.equal(validate([{ action: "scroll", dx: 200 }])[0].dy, 0);
  assert.throws(() => validate([{ action: "scroll", dx: 1.5, dy: 0 }]));
});
test("“Click Save” names one control; longer requests are for an AI", () => {
  assert.deepEqual(clickTarget("Click the Save button"), { label: "Save" });
  assert.deepEqual(clickTarget("click on Sign in"), { label: "Sign in" });
  for (const text of [
    "click 6",
    "click here",
    "click Save and close",
    "click the first result",
    "press enter",
    "click the big red thing below the picture",
  ])
    assert.equal(clickTarget(text), undefined, text);
});
test("letting go of the talk key ends the sentence at once", () => {
  const sent = [];
  const speech = new Speech(
    () => {},
    (audio) => sent.push(audio),
    () => {},
    16000,
  );
  assert.equal(speech.finish(), false);
  const loud = Buffer.alloc(640);
  for (let i = 0; i < 640; i += 2) loud.writeInt16LE(i % 4 ? 3000 : -3000, i);
  for (let i = 0; i < 10; i++) speech.push(loud);
  assert.equal(speech.finish(), true);
  assert.equal(sent.length, 1);
  assert.equal(speech.finish(), false);
});
test("every instant command has a short spoken result", () => {
  const { said } = require("../app/commands");
  const tr = (text, values = {}) =>
    text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const says = (input) => said(local(input, "en", "win32"), tr);
  assert.equal(says("open calculator"), "Opened Calculator");
  assert.equal(says("open my downloads folder"), "Opened Downloads");
  assert.equal(says("Open github.com/trending."), "Opened github.com/trending");
  assert.equal(says("close calculator"), "Closed Calculator");
  assert.equal(
    said({ action: "close", text: "current" }, tr),
    "Closed the window",
  );
  assert.equal(says("scroll down"), "Scrolled down");
  assert.equal(says("scroll up"), "Scrolled up");
  assert.equal(says("scroll right"), "Scrolled right");
  assert.equal(says("press ctrl+s"), "Pressed Ctrl+S");
  assert.equal(says("type hello"), "Typed it");
  assert.equal(said({ action: "label", text: "x" }, tr), "Done");
  assert.equal(said({ action: "numbers", command: {} }, tr), "Done");
  assert.equal(said(undefined, tr), "Done");
});

test("a request in Bangla gets its spoken result in Bangla", () => {
  const { said, answersIn } = require("../app/commands");
  const { translate } = require("../app/i18n");
  const tr = (text, values) => translate("en", text, values);
  const bangla = "ক্যালকুলেটর খোলো";
  assert.equal(
    said(local(bangla, "en", "win32"), answersIn(bangla, tr)),
    "Calculator খুলেছি",
  );
  assert.equal(
    said(
      local("open calculator", "en", "win32"),
      answersIn("open calculator", tr),
    ),
    "Opened Calculator",
  );
  // The windows may be in Korean; the answer follows the request.
  const ko = (text, values) => translate("ko", text, values);
  assert.equal(answersIn(bangla, ko)("Done"), translate("bn", "Done"));
  assert.equal(answersIn("scroll down", ko)("Done"), translate("ko", "Done"));
});

test("built-in commands joined by “and” run at once, with no AI", () => {
  const { LocalCommands, said } = require("../app/commands");
  const shortcuts = new LocalCommands();
  assert.deepEqual(shortcuts.match("Open facebook.com in Chrome", "en"), {
    action: "open",
    text: "https://facebook.com/",
  });
  const chain = shortcuts.match(
    "Open facebook.com in Chrome and scroll down",
    "en",
  );
  assert.deepEqual(chain, {
    action: "chain",
    steps: [
      { action: "open", text: "https://facebook.com/" },
      { action: "scroll", dy: 600 },
    ],
  });
  assert.equal(
    said(chain, (text, values) =>
      text.replace(/\{(\w+)\}/g, (_, k) => values[k]),
    ),
    "Opened Facebook · Scrolled down",
  );
  assert.equal(
    shortcuts.match("open calculator then scroll down", "en").steps.length,
    2,
  );
  // Anything the instant lane doesn't know goes to the AI, whole.
  for (const request of [
    "Open github.com and click Sign in",
    "open settings in chrome",
    "type milk and eggs",
    "open a and b and c and d",
  ])
    assert.notEqual(shortcuts.match(request, "en")?.action, "chain", request);
  assert.equal(
    shortcuts.match("type milk and eggs", "en").text,
    "milk and eggs",
  );
});

test("a built-in scroll goes to the middle of the window in front", () => {
  const { aimScroll } = require("../app/commands");
  const list = [
    { id: 1, rect: { x: 0, y: 0, w: 1, h: 0.96 } },
    { id: 2, rect: { x: 0.5, y: 0.2, w: 0.4, h: 0.5 } },
  ];
  // The person's mouse may rest on a column that doesn't scroll the page.
  assert.deepEqual(aimScroll({ action: "scroll", dy: 600 }, list, 1), {
    action: "scroll",
    dy: 600,
    x: 500,
    y: 480,
  });
  assert.deepEqual(aimScroll({ action: "scroll", dy: 600 }, list, 2), {
    action: "scroll",
    dy: 600,
    x: 700,
    y: 450,
  });
  // Unknown window, or a place already chosen: left as it is.
  assert.deepEqual(aimScroll({ action: "scroll", dy: 1 }, null, 1), {
    action: "scroll",
    dy: 1,
  });
  const placed = { action: "scroll", dy: 1, x: 10, y: 10 };
  assert.equal(aimScroll(placed, list, 1), placed);
  const open = { action: "open", text: "notepad" };
  assert.equal(aimScroll(open, list, 1), open);
});

test("a web search goes straight to the results page, with no AI", () => {
  const { said } = require("../app/commands");
  const tr = (text, values = {}) =>
    text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const found = (input) => local(input, "en", "win32")?.text;
  for (const input of [
    "search logo design",
    "Open Chrome and search for logo design.",
    "can you google logo design",
    "search google for logo design",
  ])
    assert.equal(found(input), "https://www.google.com/search?q=logo+design");
  for (const input of [
    "Search YouTube for lofi music",
    "search lofi music on youtube",
    "open youtube and search lofi music",
    "ইউটিউবে lofi music সার্চ করো",
  ])
    assert.equal(
      found(input),
      "https://www.youtube.com/results?search_query=lofi+music",
      input,
    );
  assert.equal(
    found("search cats & dogs on youtube"),
    "https://www.youtube.com/results?search_query=cats+%26+dogs",
  );
  assert.equal(
    said(local("Search YouTube for lofi music", "en", "win32"), tr),
    "Searched YouTube for lofi music",
  );
  assert.equal(
    said(local("search logo design", "en", "win32"), tr),
    "Searched Google for logo design",
  );
  // About something on the screen, in an app, or in a box: for an AI.
  for (const input of [
    "search this page",
    "search my files",
    "search for layers in figma",
    "search for invoices in outlook",
    "search apples in the search box",
    "search",
  ])
    assert.notEqual(local(input, "en", "win32")?.action, "open", input);
});

// A spoken "Search YouTube for lofi music" stopped at once: the voice path
// checked the results page as if it were an app's name. A built-in command
// matched from the person's own words may open a site, as a typed one does.
test("a built-in command heard by voice may open a site", () => {
  const { heardStep } = require("../app/commands");
  for (const said of [
    "Search YouTube for lofi music.",
    "open facebook.com",
    "YouTube এ লোফাই গান সার্চ করো।",
  ]) {
    const [step] = heardStep(local(said, "auto", "win32"));
    assert.match(step.text, /^https:\/\//, said);
  }
  assert.equal(
    heardStep(local("open calculator", "en", "win32"))[0].text,
    "calculator",
  );
  assert.throws(() => heardStep({ action: "open", text: "no such app here" }));
});

// Google wrote a spoken Hindi or Bangla request as "Calculator खोलो": an app
// name in English letters and the verb in Hindi.
test("an app name with a Hindi verb opens it at once", () => {
  for (const said of ["Calculator खोलो", "notepad खोलें", "Calculator खोल दो"])
    assert.deepEqual(local(said, "auto", "win32")?.action, "open", said);
});

test("open an app and type into it runs at once, typing only into that app", () => {
  const shortcuts = new LocalCommands();
  assert.deepEqual(
    shortcuts.match("open notepad and type good morning", "en"),
    {
      action: "chain",
      steps: [
        { action: "open", text: "notepad", fresh: true },
        { action: "type", text: "good morning", into: "notepad" },
      ],
    },
  );
  // The words to type stay whole, “and” included.
  assert.equal(
    shortcuts.match("Open Notepad, then type milk and eggs", "en").steps[1]
      .text,
    "milk and eggs",
  );
  // Bangla: “নোটপ্যাড খোলো এবং লেখো শুভ সকাল”.
  assert.deepEqual(
    shortcuts.match("নোটপ্যাড খোলো এবং লেখো শুভ সকাল", "bn")?.steps[1],
    { action: "type", text: "শুভ সকাল", into: "notepad" },
  );
  // A site, a folder or words that point elsewhere go to the AI.
  for (const request of [
    "open facebook.com and type hello",
    "open documents and type hello",
    "open notepad and type the text from this page",
    "open notepad and type",
  ])
    assert.notEqual(shortcuts.match(request, "en")?.action, "chain", request);
});

test("well-known sites open at once by name, in English and Bangla", () => {
  const shortcuts = new LocalCommands();
  const opens = (request) => shortcuts.match(request, "auto");
  assert.deepEqual(opens("open facebook"), {
    action: "open",
    text: "https://facebook.com/",
  });
  assert.deepEqual(opens("ফেসবুক খোলো"), {
    action: "open",
    text: "https://facebook.com/",
  });
  assert.equal(opens("ইউটিউব খোলো").text, "https://youtube.com/");
  assert.equal(opens("open gmail").text, "https://mail.google.com/");
  assert.equal(opens("উইকিপিডিয়া খোলো").text, "https://wikipedia.org/");
  // “Go to Facebook”, as people say it.
  for (const request of ["facebook-এ যাও।", "ফেসবুকে যাও", "go to facebook"])
    assert.equal(opens(request)?.text, "https://facebook.com/", request);
  // An unknown name still goes to the AI.
  assert.equal(opens("open frobnicator"), undefined);
  // Said like a name, as a person would: “Opened Facebook”.
  const { said } = require("../app/commands");
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  assert.equal(said(opens("open facebook"), fill), "Opened Facebook");
  assert.equal(said(opens("open gmail"), fill), "Opened Gmail");
});

test("closing a well-known site closes its tab at once, and says so", () => {
  const shortcuts = new LocalCommands();
  const fill = (text, values) =>
    text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const { said } = require("../app/commands");
  for (const request of ["close facebook", "ফেসবুক বন্ধ করো", "close Facebook"])
    assert.deepEqual(
      shortcuts.match(request, "auto", "win32"),
      { action: "close", text: "https://facebook.com/" },
      request,
    );
  assert.equal(
    said({ action: "close", text: "https://youtube.com/" }, fill),
    "Closed YouTube",
  );
});
