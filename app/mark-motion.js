// Pure state and motion for the desktop mark. The mark window and the tests
// both load this file, so it touches no DOM and no Electron.
(function (root) {
  const words = {
    idle: "Ready",
    listening: "Listening",
    working: "Working",
    asking: "Waiting for you",
    done: "Done",
    stopped: "Stopped",
  };

  // Turns the bar's own ui events into one of six moods.
  function moodFor(name, data, mood) {
    if (name === "listening" || name === "listen") return "listening";
    if (name === "status" || name === "answering")
      return mood === "asking" ? mood : "working";
    if (name === "busy") {
      if (data) return mood === "asking" ? mood : "working";
      return mood === "working" || mood === "asking" ? "idle" : mood;
    }
    if (name === "review")
      return data ? "asking" : mood === "asking" ? "working" : mood;
    if (name === "reset") {
      if (mood === "working" || mood === "asking") return "stopped";
      return mood === "listening" ? "idle" : mood;
    }
    if (name === "end") {
      const kind = data && data.kind;
      if (kind === "done" || kind === "reply") return "done";
      if (kind === "paused" || kind === "notice") return "stopped";
      return "idle";
    }
    return mood;
  }

  // How long a passing mood stays before the mark goes back to ready.
  function settlesIn(mood) {
    if (mood === "done") return 1600;
    if (mood === "stopped") return 2400;
    return null;
  }

  // A slow coin turn while working; otherwise it eases back the short way.
  function turned(angle, mood, elapsed, reduced) {
    if (reduced) return 0;
    if (mood === "working") return (angle + 90 * elapsed) % 360;
    let left = angle > 180 ? angle - 360 : angle;
    left *= Math.exp(-5 * elapsed);
    if (Math.abs(left) < 0.3) return 0;
    return ((left % 360) + 360) % 360;
  }

  // Grows in over 450 ms with ease-out and no overshoot.
  function appear(ms, reduced) {
    if (reduced) return 1;
    const t = Math.min(Math.max(ms / 450, 0), 1);
    return 1 - Math.pow(1 - t, 3);
  }

  // A short swell when the mood changes.
  function pulse(since, reduced) {
    if (reduced || since <= 0 || since >= 320) return 1;
    return 1 + 0.15 * Math.sin((Math.PI * since) / 320);
  }

  // Bottom right corner of the work area.
  function place(area, size) {
    const x = area.x + area.width - size - 8;
    // The bottom corner, clear of the Home window and the bar above it.
    const y = area.y + area.height - size - 8;
    return { x, y };
  }

  // A press that moves this far is a drag; less is a click.
  const dragFrom = 5;
  const number = (n) => typeof n === "number" && Number.isFinite(n);
  function dragged(dx, dy) {
    return number(dx) && number(dy) && Math.hypot(dx, dy) >= dragFrom;
  }

  const holds = (area, at, size) =>
    at.x >= area.x &&
    at.y >= area.y &&
    at.x + size <= area.x + area.width &&
    at.y + size <= area.y + area.height;

  // A saved place counts only while the whole mark lies on one screen.
  function fits(at, size, areas) {
    if (!at || !number(at.x) || !number(at.y)) return false;
    return areas.some((area) => holds(area, at, size));
  }

  // The screen under the mark's middle, or the nearest one, holds it whole.
  function keepInside(at, size, areas) {
    const cx = at.x + size / 2;
    const cy = at.y + size / 2;
    const away = (a) =>
      Math.hypot(
        Math.max(a.x - cx, 0, cx - (a.x + a.width)),
        Math.max(a.y - cy, 0, cy - (a.y + a.height)),
      );
    const area = areas.reduce((best, a) => (away(a) < away(best) ? a : best));
    const clamp = (v, low, high) =>
      Math.round(Math.min(Math.max(v, low), high));
    return {
      x: clamp(at.x, area.x, area.x + area.width - size),
      y: clamp(at.y, area.y, area.y + area.height - size),
    };
  }

  function said(mood, tr) {
    return tr("Ishara · {state}", { state: tr(words[mood] || words.idle) });
  }

  const api = {
    moodFor,
    settlesIn,
    turned,
    appear,
    pulse,
    place,
    said,
    dragged,
    fits,
    keepInside,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.markMotion = api;
})(this);
