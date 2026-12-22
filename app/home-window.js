const { app, BrowserWindow, ipcMain, Menu, screen } = require("electron");
const path = require("node:path");

const mac = process.platform === "darwin";
const win = process.platform === "win32";
const sourceId = "app.ishara.desktop.source";
const size = { width: 1040, height: 720 };
// The window's own edge and Windows' caption buttons, in each look.
const looks = {
  day: { color: "#f4f5fa", symbolColor: "#111633" },
  night: { color: "#0e1434", symbolColor: "#ffffff" },
};

// Ishara's own window. It opens from the taskbar, the Dock, the tray and the
// desktop icon, like any other app. The small bar stays for the shortcut and
// for showing what happens.
class Home {
  constructor({ state, action, closing, title }) {
    Object.assign(this, { state, action, closing, title });
    ipcMain.handle("home", (event, name, value) => {
      if (!this.owns(event)) throw Error("Unknown window.");
      if (typeof name !== "string") return;
      if (name === "look") return this.look(value);
      return name === "state" ? this.state() : this.action(name, value);
    });
  }
  owns(event) {
    return (
      this.exists &&
      event.sender === this.window.webContents &&
      event.senderFrame === this.window.webContents.mainFrame
    );
  }
  // Only the two known looks; anything else is night.
  look(value) {
    const { color, symbolColor } = looks[value === "day" ? "day" : "night"];
    this.window.setBackgroundColor(color);
    if (win) this.window.setTitleBarOverlay({ color, symbolColor, height: 40 });
  }
  get exists() {
    return !!this.window && !this.window.isDestroyed();
  }
  get visible() {
    return this.exists && this.window.isVisible() && !this.window.isMinimized();
  }
  create() {
    if (this.exists) return this.window;
    const { workArea } = screen.getPrimaryDisplay();
    const height = Math.min(size.height, workArea.height - 40);
    const width = Math.min(size.width, workArea.width - 40);
    const window = (this.window = new BrowserWindow({
      width,
      height,
      minWidth: 760,
      minHeight: 520,
      x: workArea.x + Math.max(20, Math.round((workArea.width - width) / 2)),
      y: workArea.y + Math.max(20, Math.round((workArea.height - height) / 2)),
      show: false,
      title: "Ishara",
      icon: path.join(__dirname, "../assets/icon.png"),
      backgroundColor: "#0e1434",
      autoHideMenuBar: true,
      fullscreenable: false,
      maximizable: false,
      titleBarStyle: mac ? "hiddenInset" : "hidden",
      ...(win
        ? {
            titleBarOverlay: {
              color: "#0e1434",
              symbolColor: "#ffffff",
              height: 40,
            },
          }
        : {}),
      webPreferences: {
        preload: path.join(__dirname, "home-preload.js"),
        sandbox: true,
        contextIsolation: true,
      },
    }));
    // Started from source, the program is Electron. Tell Windows whose window
    // this is, so the taskbar shows Ishara's icon and pinning opens Ishara.
    if (win && !app.isPackaged)
      window.setAppDetails({
        appId: sourceId,
        appIconPath: path.join(__dirname, "../assets/icon.ico"),
        appIconIndex: 0,
        relaunchCommand: `"${process.execPath}" "${app.getAppPath()}"`,
        relaunchDisplayName: "Ishara",
      });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    // Right-click in a text box: cut, copy, paste, like any other app.
    window.webContents.on("context-menu", (_, params) => {
      if (!params.isEditable && !params.selectionText) return;
      const items = params.isEditable
        ? [
            { role: "cut", enabled: params.editFlags.canCut },
            { role: "copy", enabled: params.editFlags.canCopy },
            { role: "paste", enabled: params.editFlags.canPaste },
            { type: "separator" },
            { role: "selectAll" },
          ]
        : [{ role: "copy" }];
      Menu.buildFromTemplate(items).popup({ window });
    });
    window.on("close", (event) => {
      if (this.quitting) return;
      event.preventDefault();
      this.closing();
    });
    window.loadFile(path.join(__dirname, "home.html"));
    return window;
  }
  // Keeps a button in the taskbar without opening anything.
  rest() {
    if (this.exists) return;
    this.create().minimize();
  }
  open() {
    const window = this.create();
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
    window.webContents.send("home", "focus");
  }
  // Opens on the Settings page at a section. A window still loading gets it
  // once its page is there.
  settings(page) {
    this.open();
    const { webContents } = this.window;
    const send = () => webContents.send("home", "settings", page);
    if (webContents.isLoading()) webContents.once("did-finish-load", send);
    else send();
  }
  // Out of the way while Ishara works in other apps.
  stepAside() {
    if (this.visible) this.window.minimize();
  }
  hide() {
    if (this.exists) this.window.hide();
  }
  update() {
    if (this.exists)
      this.window.webContents.send("home", "state", this.state());
  }
  quit() {
    this.quitting = true;
  }
  destroy() {
    this.quitting = true;
    if (this.exists) this.window.destroy();
  }
}
module.exports = { Home, sourceId };
