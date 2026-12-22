const { contextBridge, ipcRenderer: ipc } = require("electron");
const actions = [
  "state",
  "ask",
  "listen",
  "stop",
  "stopLane",
  "carry",
  "mode",
  "settings",
  "pref",
  "forget",
  "openLink",
  "browser",
  "team",
  "teamLanguage",
  "quit",
  "warm",
];
contextBridge.exposeInMainWorld("sky", {
  on: (fn) => {
    ipc.on("home", (_, name, data) => fn(name, data));
  },
  home: (name, value) => {
    if (actions.includes(name)) return ipc.invoke("home", name, value);
  },
});
