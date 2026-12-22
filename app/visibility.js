// Only restore a window we parked ourselves. User-initiated hides take priority.
class Visibility {
  // Windows can leave a window out of screenshots, so the person keeps seeing
  // what Ishara is doing and its Stop button. Elsewhere the bar has to hide.
  constructor(win, platform = process.platform) {
    this.win = win;
    this.unseen = platform === "win32" && !!win.setContentProtection;
    this.covered = false;
  }
  cover(on) {
    if (this.covered === on) return;
    this.covered = on;
    if (!this.win.isDestroyed()) this.win.setContentProtection(on);
  }
  // Someone opened the bar themselves.
  release() {
    this.parked = false;
    this.cover(false);
  }
  // Automatic listening can hand focus back before the first paint on Windows.
  showOnReady(activate, listening, platform = process.platform) {
    if (platform !== "win32" || !listening) return activate();
    if (!this.parked && !this.win.isDestroyed() && !this.win.isVisible())
      this.win.showInactive();
  }
  park(point) {
    if (this.win.isDestroyed() || !this.win.isVisible() || this.win.isFocused())
      return false;
    if (point) {
      const b = this.win.getBounds();
      if (
        point.x < b.x ||
        point.y < b.y ||
        point.x >= b.x + b.width ||
        point.y >= b.y + b.height
      )
        return false;
    } else if (this.unseen) {
      if (this.covered) return false;
      this.cover(true);
      return true;
    }
    // It is in the way of a click, or can't be left out of a screenshot.
    this.parked = true;
    this.win.hide();
    return true;
  }
  // Temporarily reveal a bar we hid for capture. Hide it again before
  // rechecking the target, unless the user has taken focus.
  review(visible) {
    if (!this.parked || this.win.isDestroyed()) return;
    if (visible) this.win.showInactive();
    else if (!this.win.isFocused()) this.win.hide();
  }
  restore() {
    this.cover(false);
    if (!this.parked) return;
    this.parked = false;
    if (!this.win.isDestroyed() && !this.win.isVisible())
      this.win.showInactive();
  }
}

function watchActiveWindow(win, onActive, intervalMs = 200) {
  const timer = setInterval(() => {
    if (win.isDestroyed()) {
      clearInterval(timer);
      return;
    }
    if (!win.isFocused()) onActive();
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

module.exports = { Visibility, watchActiveWindow };
