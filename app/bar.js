const $ = (id) => document.getElementById(id);
const input = $("prompt");
const panel = $("bar");
const wave = new Wave($("wave"));
$("gear").append(draw("gear"));
$("go").append(draw("mic"));
$("stop").append(draw("stop"));
$("shut").append(draw("close"));

let prefs,
  // What the bar is doing. Only the main process changes it, except for a
  // voice session that is starting here.
  mode = "idle",
  said = "",
  hint = "",
  over = false,
  voice = false,
  audioReady = false,
  busy = false,
  stream,
  context,
  audioTimer,
  doneTimer,
  recordTimer,
  recorder,
  display,
  opening,
  displayVersion = 0,
  version = 0;
const video = document.createElement("video");
video.muted = true;

// The window is transparent, so it must never be larger than what is drawn.
// Grow it before the bar grows and shrink it after, or the edges are cut off.
let size = { width: 240, height: 42 },
  shrink;
const measure = document.createElement("canvas").getContext("2d");
function wantedWidth() {
  if (!$("sheet").hidden || !$("settings").hidden) return 352;
  if (mode === "idle" && (!hint || input.value))
    return over || input.value ? 352 : 240;
  if (mode === "listening" && !said) return 190;
  const style = getComputedStyle(input);
  measure.font = style.font || style.fontSize + " sans-serif";
  const extra = { listening: 180, paused: 88 + $("carry").offsetWidth };
  return Math.min(
    400,
    Math.max(
      220,
      Math.ceil(measure.measureText(said || hint).width) + (extra[mode] || 118),
    ),
  );
}
function resize(width, height) {
  if (width === size.width && height === size.height) return;
  size = { width, height };
  sky.send("resize", width, height);
}
function fit() {
  const width = wantedWidth();
  panel.style.width = width + "px";
  const height = panel.offsetHeight;
  if (!height) return;
  resize(Math.max(width, size.width), Math.max(height, size.height));
  clearTimeout(shrink);
  shrink = setTimeout(() => resize(width, panel.offsetHeight || height), 430);
}
new ResizeObserver(fit).observe(panel);
// Long pages scroll inside the sheet, so the bar stays in reach.
function setRoom() {
  const room = Math.max(160, (screen.availHeight || 800) - 24);
  $("settings").style.maxHeight = room + "px";
  $("sheet").style.maxHeight = room - 42 + "px";
}
setRoom();

function announce(text) {
  if ($("live").textContent !== text) $("live").textContent = text;
}
function refresh() {
  const typed = !!input.value.trim();
  const idle = mode === "idle";
  const running = voice || busy || ["listening", "working"].includes(mode);
  const recording = mode === "recording";
  panel.classList.toggle("wide", idle && (over || typed));
  panel.classList.toggle("listening", mode === "listening");
  panel.classList.toggle("heard", mode === "listening" && !!said);
  input.hidden = !idle;
  input.placeholder =
    !$("sheet").hidden && $("sheet").dataset.kind === "reply"
      ? tr("Ask a follow-up…")
      : hint ||
        tr(
          { preview: "Preview: ask Ishara…", guide: "Guide: ask Ishara…" }[
            prefs?.mode
          ] || "Ask Ishara…",
        );
  $("words").hidden = idle || (mode === "listening" && !said);
  $("words").textContent = said;
  $("rec").hidden = !recording;
  $("wave").hidden = mode !== "listening";
  $("gear").hidden = !idle || !!prefs?.wayland;
  // While it works there is Stop. An answer can always be closed.
  const answered = !$("sheet").hidden;
  panel.classList.toggle("answered", answered);
  $("shut").hidden = !answered && (running || recording || mode === "done");
  $("carry").hidden = mode !== "paused";
  $("mark").hidden = !["working", "done"].includes(mode);
  $("mark").className = "st " + (mode === "done" ? "ok" : "go");
  $("stop").hidden = !(running || recording);
  // Typing works without a microphone. The button then sends what's written.
  const voiceOff = prefs?.wayland || prefs?.voice === false;
  $("go").hidden =
    running || recording || ["paused", "done"].includes(mode)
      ? true
      : voiceOff && !typed;
  $("go").classList.toggle("mic", !typed);
  $("go").classList.toggle("stop", typed);
  $("go").replaceChildren(draw(typed ? "send" : "mic"));
  $("go").title = tr(typed ? "Send" : "Start listening");
  $("go").setAttribute("aria-label", $("go").title);
  if (mode === "listening") wave.start();
  else wave.stop();
  fit();
}
function show(next, text = "") {
  clearTimeout(doneTimer);
  clearInterval(recordTimer);
  mode = next;
  said = text;
  hint = "";
  if (!["idle", "listening"].includes(next)) closeSheet();
  announce(next === "listening" ? tr("Listening") : text);
  refresh();
}
function closeSheet() {
  $("sheet").hidden = true;
  $("sheet").dataset.kind = "";
  $("sheet").replaceChildren();
}
function openSheet(kind, ...nodes) {
  if (!$("settings").hidden) closeSettings();
  $("sheet").replaceChildren(...nodes.filter(Boolean));
  $("sheet").dataset.kind = kind;
  $("sheet").hidden = false;
  $("sheet").scrollTop = 0;
  refresh();
}

// Keep the scroll container and unchanged paragraphs while the answer grows.
// Replacing the sheet on each update drops keyboard focus and text selection.
function showReply(text) {
  const next = reply(
    text,
    (url) => sky.invoke("openLink", url).catch(fail),
    input.lang,
  );
  const current = document.querySelector("#sheet .reply");
  if (!current) return openSheet("reply", next);
  const top = current.scrollTop;
  const focused = current.contains(document.activeElement);
  current.lang = next.lang;
  let index = 0;
  for (const child of [...next.children]) {
    const old = current.children[index++];
    if (!old) current.append(child);
    else if (!old.isEqualNode(child)) old.replaceWith(child);
  }
  while (current.children.length > index) current.lastChild.remove();
  if (focused && !current.contains(document.activeElement))
    current.focus({ preventScroll: true });
  current.scrollTop = top;
  refresh();
}
// A problem or a decision. The main process sends the words and names the
// action behind each button. Nothing here can approve anything.
function notice({ title, text, left, right, progress }) {
  mode = "idle";
  said = "";
  const button = (kind, b) =>
    btn(kind, b.label, () => {
      closeSheet();
      refresh();
      if (b.act === "settings") askSettings(b.page);
      else if (b.act === "mic") sky.invoke("permissions", "mic").catch(fail);
      else sky.send("next", b.act);
    });
  const buttons = [left && button("sec", left), right && button("pri", right)];
  openSheet(
    "notice",
    h("b.sh", null, title),
    h("p.sp2", { dir: "auto" }, text),
    progress !== undefined &&
      h(".prog", null, h("i", { style: `width:${progress}%` })),
    (left || right) && two(...buttons.filter(Boolean)),
  );
  announce(title + ". " + text);
}
// Something to say when the bar has nothing else to show. It never covers a
// reply, a problem or Settings, and never interrupts listening.
let offered,
  settled = false;
function offer(data = offered) {
  offered = data;
  if (!data || !settled) return;
  if (voice || busy || starting !== undefined || mode !== "idle") return;
  if (!$("settings").hidden || !$("sheet").hidden || input.value.trim()) return;
  offered = undefined;
  notice(data);
  $("sheet").dataset.kind = "offer";
}
function fail(e) {
  notice({
    title: tr("That didn’t work"),
    text: tr(reason(e)),
    right: { label: tr("OK"), act: "dismiss" },
  });
}
// Only voices installed on this computer. On unless turned off, as the
// result of a spoken request should be heard. While it talks the microphone
// is told to stop listening, so Ishara never hears itself.
const speaking = () => prefs?.speak !== false;
// Ishara always speaks with a man's voice. A woman's voice is never used,
// even when it is the only one for the language: then Ishara stays quiet.
const womenVoices =
  /\b(?:zira|aria|jenny|michelle|ava|emma|sonia|libby|hazel|susan|catherine|natasha|clara|linda|heera|kalpana|tanishaa|nabanita|swara|neerja|heami|sunhi|huihui|yaoyao|xiaoxiao|hanhan|tracy|hiuchi|hiugaai|samantha|karen|moira|tessa|fiona|victoria|allison|kate|serena|veena|lekha|kyoko|yuna|zoe|nicky|female)\b/i;
const menVoices =
  /\b(?:david|mark|guy|andrew|christopher|eric|roger|ryan|george|james|richard|ravi|hemant|bashkar|pradeep|prabhat|kangkang|yunxi|yunyang|danny|injoon|daniel|alex|fred|tom|aaron|arthur|oliver|rishi|gordon|male)\b/i;
function maleVoice(voices, lang) {
  const fit = voices.filter(
    (v) =>
      v.localService &&
      v.lang.startsWith(lang) &&
      !womenVoices.test(v.name || ""),
  );
  return fit.find((v) => menVoices.test(v.name || "")) || fit[0];
}
// Chromium lists its voices a moment after the window opens. An answer that
// comes before that waits for them, so the first result is still heard.
let waitingWords = null;
speechSynthesis.addEventListener?.("voiceschanged", () => {
  const words = waitingWords;
  waitingWords = null;
  if (words) speak(...words);
});
// `spoken` is the same words in English, for a built-in step: said when
// there is no voice for the language shown, so a done step is still heard.
function speak(text, spoken) {
  if (!speaking() || !text) return;
  if (!speechSynthesis.getVoices().length) {
    waitingWords = [text, spoken];
    return;
  }
  const wanted =
    prefs?.language && prefs.language !== "auto"
      ? prefs.language.split("-")[0]
      : /[\u0980-\u09FF]/.test(text)
        ? "bn"
        : "en";
  const found = maleVoice(speechSynthesis.getVoices(), wanted);
  // No Bangla voice here: with the person's choice, Google says it. Main
  // decides, and sends only this answer.
  if (!found && wanted === "bn" && prefs?.googleVoice === true)
    return speakBangla(text);
  if (found) return say(text, found);
  const english = spoken && maleVoice(speechSynthesis.getVoices(), "en");
  if (english) say(spoken, english);
}
function say(text, voice) {
  const speech = new SpeechSynthesisUtterance(text.slice(0, 600));
  speech.voice = voice;
  speech.onstart = () => sky.send("speaking", true, text.slice(0, 600));
  speech.onend = speech.onerror = () => sky.send("speaking", false);
  speechSynthesis.speak(speech);
}
let googleSound = null,
  googleTurn = 0;
async function speakBangla(text) {
  if (prefs?.googleVoice !== true) return;
  const turn = ++googleTurn;
  const wav = await sky
    .invoke("bengaliVoice", text.slice(0, 600))
    .catch(() => "");
  if (turn !== googleTurn || !wav || typeof wav !== "string" || !speaking())
    return;
  const bytes = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  const sound = new Audio(url);
  googleSound = sound;
  const over = () => {
    URL.revokeObjectURL(url);
    if (googleSound === sound) googleSound = null;
    sky.send("speaking", false);
  };
  sound.onended = sound.onerror = over;
  sky.send("speaking", true, text.slice(0, 600));
  sound.play().catch(over);
}
function hushGoogle() {
  googleTurn++;
  if (!googleSound) return;
  const sound = googleSound;
  sound.pause();
  sound.onended();
}
function finish({ kind, text, spoken, notice: problem }) {
  clearTimeout(startErrorTimer);
  if (kind === "notice") return notice(problem);
  if (kind === "paused") return show("paused", text);
  if (kind === "missed" || kind === "note") {
    show("idle");
    hint = text;
    announce(text);
    doneTimer = setTimeout(() => {
      show(voice ? "listening" : "idle");
    }, 5000);
    return refresh();
  }
  if (kind === "reply") {
    show(voice ? "listening" : "idle");
    showReply(text);
    speak(text, spoken);
    return announce(text);
  }
  show("done", text);
  speak(text, spoken);
  doneTimer = setTimeout(() => {
    if (mode === "done") show(voice ? "listening" : "idle");
  }, 2000);
}

panel.onmouseenter = () => {
  over = true;
  refresh();
};
panel.onmouseleave = () => {
  over = false;
  refresh();
};
input.oninput = () => {
  refresh();
  if (!prefs?.wayland && input.value.length === 1) sky.send("warm");
};
// Settings are in Ishara's window. Main opens the bar's own page only on a
// desktop that has no such window.
const askSettings = (at = "main") => sky.send("openSettings", at);
$("gear").onclick = () =>
  $("settings").hidden ? askSettings() : closeSettings();
for (const id of ["gear", "shut"]) {
  $(id).onfocus = () => {
    over = true;
    refresh();
  };
  $(id).onblur = () => {
    over = panel.matches(":hover");
    refresh();
  };
}
// Closes the answer and puts the bar away. While the microphone is on or a
// request runs, only the answer goes.
$("shut").onclick = () => {
  if (!$("sheet").hidden) leaveSheet();
  if (speaking()) speechSynthesis.cancel();
  hushGoogle();
  if (!voice && !busy) sky.send("hide");
};
function release() {
  version++;
  releaseDisplay();
}
function releaseDisplay() {
  displayVersion++;
  if (recorder?.state === "recording") recorder.stop();
  display?.getTracks().forEach((t) => t.stop());
  display = null;
  video.srcObject = null;
  frameCanvas.width = 0;
  opening = null;
}
function reset() {
  if (speaking()) speechSynthesis.cancel();
  hushGoogle();
  release();
  clearTimeout(audioTimer);
  context?.close();
  context = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  voice = audioReady = busy = false;
  if (!["idle", "done", "paused"].includes(mode)) show("idle");
  refresh();
}
// A working microphone always hears a little noise. Perfect silence means it
// is muted, blocked by the system or the wrong one is chosen.
let silence = 0;
function noticeSilence(bytes) {
  if (silence < 0) return;
  if (new Int16Array(bytes).some((sample) => Math.abs(sample) > 2)) {
    if (silence > 250) sky.send("silent", false);
    silence = -1;
  } else if (++silence === 250) sky.send("silent", true);
}
// The talk key was released. The request goes on without the microphone.
function mute() {
  clearTimeout(audioTimer);
  context?.close();
  context = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  voice = audioReady = false;
  refresh();
}
async function startVoice(automatic) {
  silence = 0;
  const v = version;
  const session = await sky.invoke("voice", automatic);
  if (v !== version || !session) return;
  voice = true;
  show("listening");
  const mic = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  if (v !== version) {
    mic.getTracks().forEach((t) => t.stop());
    return;
  }
  stream = mic;
  function audioFailed() {
    if (v !== version) return;
    sky.send("stop", "microphone");
    // Drop queued audio and release capture before the main process replies.
    reset();
  }
  const track = mic.getAudioTracks()[0];
  if (!track || track.readyState === "ended") return audioFailed();
  track.onended = audioFailed;
  // Even complete silence produces a block every 20 ms. Start the deadline
  // after permission is granted, and avoid scheduling a timer per block.
  let lastBlock = performance.now();
  function checkAudio() {
    if (v !== version) return;
    const remaining = 5000 - (performance.now() - lastBlock);
    if (remaining <= 0) return audioFailed();
    audioTimer = setTimeout(checkAudio, remaining);
  }
  checkAudio();
  const rate = session.rate || 24000;
  context = new AudioContext({ sampleRate: rate });
  await context.audioWorklet.addModule("audio.js");
  if (v !== version) return;
  const processor = new AudioWorkletNode(context, "pcm");
  processor.onprocessorerror = audioFailed;
  processor.port.onmessage = ({ data }) => {
    if (!voice || v !== version) return;
    if (data?.byteLength !== rate / 25) return audioFailed();
    lastBlock = performance.now();
    if (!audioReady) {
      audioReady = true;
      refresh();
    }
    wave.set(loudness(data));
    noticeSilence(data);
    sky.send("audio", data);
  };
  context
    .createMediaStreamSource(stream)
    .connect(processor)
    .connect(context.destination);
  await context.resume();
  // The screen is shared now so the first request is quick. If speech began
  // meanwhile, main says no; voice goes on and the request asks again.
  if (v === version && session.capture) await capture().catch(() => {});
}
$("command").onsubmit = async (e) => {
  e.preventDefault();
  if (input.value.trim()) {
    clearTimeout(startErrorTimer);
    closeSheet();
    sky.send("command", input.value);
    input.value = "";
    refresh();
  } else if (prefs?.wayland || prefs?.voice === false) return;
  else if (voice) sky.send("stop");
  else await beginVoice();
};
// A second press while voice is still connecting would open another
// microphone that Stop never releases.
let starting;
// Stop clears the bar before a startup error shows. Only a new message or
// request may replace that error.
let startErrorTimer;
async function beginVoice(automatic = false) {
  if (starting === version) return;
  clearTimeout(startErrorTimer);
  if ($("sheet").dataset.kind === "offer") closeSheet();
  const requested = (starting = version);
  try {
    await startVoice(automatic);
  } catch (e) {
    // Stop can close the AudioContext while addModule is still loading.
    // A cancelled start must never shut down the next recording.
    if (requested !== version) return;
    sky.send("stop");
    startErrorTimer = setTimeout(() => fail(e), 60);
  } finally {
    if (starting === requested) starting = undefined;
  }
}
$("stop").onclick = () => sky.send("stop");
$("carry").onclick = () => sky.send("next", "carry");
document.onkeydown = (e) => {
  // The same key turns the microphone on and off.
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    !e.shiftKey &&
    e.code === "KeyD" &&
    !e.repeat
  ) {
    e.preventDefault();
    if (prefs?.wayland || prefs?.voice === false) return;
    if (voice) sky.send("stop");
    else beginVoice();
    return;
  }
  if (e.isComposing || e.key !== "Escape") return;
  if (!$("settings").hidden) settingsBack();
  else if (!$("sheet").hidden) leaveSheet();
  else sky.send("hide");
};
function leaveSheet() {
  const { kind } = $("sheet").dataset;
  if (kind === "notice") sky.send("next", "dismiss");
  if (kind === "offer") sky.send("next", "daily:later");
  closeSheet();
  refresh();
}
function capture() {
  if (opening) return opening;
  const v = displayVersion;
  const started = (opening = (async () => {
    const s = await navigator.mediaDevices
      .getDisplayMedia({ video: { frameRate: 24 }, audio: false })
      .catch(() => {
        // Ask again next time instead of failing every request after this.
        if (opening === started) opening = null;
        throw Error("Ishara couldn’t see your screen. Try again.");
      });
    if (v !== displayVersion) {
      s.getTracks().forEach((t) => t.stop());
      throw Error("Cancelled");
    }
    display = s;
    s.getVideoTracks()[0].onended = () => {
      if (s === display) sky.send("stop");
    };
    video.srcObject = s;
    await video.play();
  })());
  return started;
}
const frameCanvas = document.createElement("canvas");
async function media(kind, arg, fresh = false, mask, longest = 1440) {
  if (fresh) {
    // Bind every GNOME recording to a new verified source. Leave the voice
    // session and any newer recording alone on failure or cancellation.
    releaseDisplay();
    const current = displayVersion;
    try {
      return await media(kind, arg, false, mask, longest);
    } finally {
      if (current === displayVersion) releaseDisplay();
    }
  }
  await capture();
  if (kind === "record") {
    const parts = [];
    const blob = await new Promise((resolve, reject) => {
      recorder = new MediaRecorder(display, { mimeType: "video/webm" });
      const current = recorder;
      current.ondataavailable = (e) => parts.push(e.data);
      current.onerror = () => reject(Error("Recording failed"));
      current.onstop = () => resolve(new Blob(parts));
      current.start();
      setTimeout(() => {
        if (current.state === "recording") current.stop();
      }, arg * 1000);
    });
    return blob.arrayBuffer();
  }
  const { videoWidth: w, videoHeight: h } = video;
  const c = kind === "frame" ? frameCanvas : document.createElement("canvas");
  const r = kind === "frame" ? { x: 0, y: 0, w: 1000, h: 1000 } : arg;
  const scale = {
    crop: 1,
    closer: Math.min(3, arg?.across / ((w * r.w) / 1000)),
    frame: Math.min(1, longest / Math.max(w, h)),
  }[kind];
  const width = Math.max(1, Math.round(((w * r.w) / 1000) * scale));
  const height = Math.max(1, Math.round(((h * r.h) / 1000) * scale));
  if (c.width !== width) c.width = width;
  if (c.height !== height) c.height = height;
  const g = c.getContext("2d");
  g.drawImage(
    video,
    (w * r.x) / 1000,
    (h * r.y) / 1000,
    (w * r.w) / 1000,
    (h * r.h) / 1000,
    0,
    0,
    c.width,
    c.height,
  );
  if (mask) cover(g, c, r, mask);
  if (kind === "closer" && r.mark) ring(g, c, r);
  return kind === "crop" ? c.toDataURL() : c.toDataURL("image/jpeg", 0.78);
}
// Where a click went. The middle stays empty, so it doesn't hide the target.
function ring(g, { width, height }, { x, y, w, h, mark }) {
  g.beginPath();
  g.arc(
    ((mark.x - x) / w) * width,
    ((mark.y - y) / h) * height,
    width / 40,
    0,
    Math.PI * 2,
  );
  g.strokeStyle = "#ff2bd6";
  g.lineWidth = Math.max(2, width / 300);
  g.stroke();
}
// Black out what privacy.js hides. Round outward, so no edge of it remains.
function cover(g, { width, height }, crop, { area, menus = [], hide }) {
  const box = ({ x, y, w, h }) => {
    const left = ((x * 1000 - crop.x) / crop.w) * width;
    const top = ((y * 1000 - crop.y) / crop.h) * height;
    const right = left + ((w * 1000) / crop.w) * width;
    const bottom = top + ((h * 1000) / crop.h) * height;
    return [left, top, right, bottom];
  };
  g.fillStyle = "#000";
  if (!area) return g.fillRect(0, 0, width, height);
  // Fill everything except the visible rectangles, even where they overlap.
  const open = [area, ...menus].map((rect) => {
    const [l, t, r, b] = box(rect);
    return [Math.ceil(l), Math.ceil(t), Math.floor(r), Math.floor(b)];
  });
  const xs = [...new Set([0, width, ...open.flatMap(([l, , r]) => [l, r])])]
    .filter((x) => x >= 0 && x <= width)
    .sort((a, b) => a - b);
  const ys = [...new Set([0, height, ...open.flatMap(([, t, , b]) => [t, b])])]
    .filter((y) => y >= 0 && y <= height)
    .sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++)
    for (let k = 1; k < ys.length; k++) {
      const x = (xs[i - 1] + xs[i]) / 2;
      const y = (ys[k - 1] + ys[k]) / 2;
      if (!open.some(([l, t, r, b]) => x > l && x < r && y > t && y < b))
        g.fillRect(xs[i - 1], ys[k - 1], xs[i] - xs[i - 1], ys[k] - ys[k - 1]);
    }
  for (const rect of hide) {
    const [l, t, r, b] = box(rect);
    g.fillRect(
      Math.floor(l),
      Math.floor(t),
      Math.ceil(r) - Math.floor(l),
      Math.ceil(b) - Math.floor(t),
    );
  }
}
function record(seconds) {
  const started = performance.now();
  const clock = (s) =>
    Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  const tick = () => {
    said = tr("Recording, {now} of {total}", {
      now: clock(
        Math.min(seconds, Math.floor((performance.now() - started) / 1000)),
      ),
      total: clock(seconds),
    });
    refresh();
  };
  show("recording");
  tick();
  announce(said);
  recordTimer = setInterval(tick, 500);
}
sky.on("ui", async (name, data) => {
  switch (name) {
    case "prefs":
      document.documentElement.dataset.theme = data.theme || "";
      applyPrefs(data);
      break;
    case "open":
      openSettings(data);
      break;
    case "focus":
      if ($("settings").hidden) input.focus();
      break;
    case "draft":
      input.value = data;
      refresh();
      break;
    case "listen":
      if (!voice) beginVoice();
      break;
    case "review":
      // The question has its own window, right on top of the bar.
      if (data) show("waiting", tr("Waiting for you"));
      else if (mode === "waiting") show(voice ? "listening" : "working");
      break;
    case "status":
      clearTimeout(startErrorTimer);
      if (mode === "waiting" || mode === "recording") break;
      show("working", data);
      break;
    case "say":
      // What the work starts on, said the moment it starts, or the hello
      // when Ishara opens, with its English twin.
      if (typeof data === "string") speak(data);
      else if (typeof data?.text === "string")
        speak(data.text, typeof data.spoken === "string" ? data.spoken : "");
      break;
    case "paused":
      if (mode === "paused") {
        said = data;
        refresh();
      }
      break;
    case "listening":
      if (voice) show("listening");
      break;
    case "answering": {
      clearTimeout(startErrorTimer);
      // A reply that is still being written.
      mode = "working";
      said = tr("Answering");
      showReply(data);
      break;
    }
    case "partial":
      if (mode === "listening") {
        said = data;
        refresh();
      }
      break;
    case "record":
      record(data);
      break;
    case "end":
      finish(data);
      break;
    case "busy":
      busy = data;
      if (!busy && ["working", "recording", "waiting"].includes(mode))
        show(voice ? "listening" : "idle");
      refresh();
      break;
    case "offer":
      offer(data);
      break;
    case "update":
      // Progress stays where it is. Closing it doesn't stop the download.
      if ($("sheet").dataset.kind === "update")
        $("sheet").querySelector(".prog i").style.width = data.percent + "%";
      else if (!data.percent) {
        notice({ ...data, progress: 0 });
        $("sheet").dataset.kind = "update";
      }
      break;
    case "reset":
      reset();
      break;
    case "mute":
      mute();
      break;
    case "hush":
      // Cut in by voice while Ishara talks: stop talking at once.
      if (speaking()) speechSynthesis.cancel();
      hushGoogle();
      break;
    case "release":
      release();
      break;
    case "cancel":
      if (recorder?.state === "recording") recorder.stop();
      break;
    case "media":
      try {
        sky.send(
          "result",
          data.id,
          await media(data.kind, data.arg, data.fresh, data.mask, data.longest),
        );
      } catch (e) {
        sky.send("result", data.id, null, e.message);
      }
  }
});
