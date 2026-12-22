// The desktop mark hears Ishara's state and can ask for a few things only:
// open the bar or the menu, be dragged by a distance, or hide itself. Each
// direction has its own channel, and a drag sends nothing but two numbers.
const { contextBridge, ipcRenderer: ipc } = require("electron");
const number = (n) => typeof n === "number" && Number.isFinite(n);
contextBridge.exposeInMainWorld("markBridge", {
  state: (fn) => {
    ipc.on("mark:state", (_, message) => fn(message));
  },
  open: () => ipc.send("mark:open"),
  menu: () => ipc.send("mark:menu"),
  over: (over) => ipc.send("mark:over", over === true),
  grab: () => ipc.send("mark:grab"),
  move: (dx, dy) => {
    if (number(dx) && number(dy)) ipc.send("mark:move", dx, dy);
  },
  drop: () => ipc.send("mark:drop"),
  hide: () => ipc.send("mark:hide"),
});
