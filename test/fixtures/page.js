// Just enough of a page for Ishara's window: elements with classes,
// attributes, children and simple selectors.
function dom() {
  const roots = new Map();
  function element(tag) {
    let own = "";
    const node = {
      localName: tag,
      children: [],
      attributes: {},
      dataset: {},
      style: {},
      classes: new Set(),
      parent: null,
      hidden: false,
      disabled: false,
      value: "",
      placeholder: "",
      tabIndex: 0,
      get className() {
        return [...node.classes].join(" ");
      },
      set className(text) {
        node.classes = new Set(text.split(/\s+/).filter(Boolean));
      },
      get textContent() {
        return own + node.children.map((c) => c.textContent).join("");
      },
      set textContent(text) {
        own = String(text);
        node.children = [];
      },
      get firstChild() {
        return node.children[0] ?? null;
      },
      get lastChild() {
        return node.children.at(-1) ?? null;
      },
      set innerHTML(_) {},
      set ariaChecked(value) {
        node.attributes["aria-checked"] = value;
      },
      get ariaChecked() {
        return node.attributes["aria-checked"];
      },
      classList: {
        add: (...names) => names.forEach((n) => node.classes.add(n)),
        remove: (...names) => names.forEach((n) => node.classes.delete(n)),
        toggle: (name, on) =>
          node.classes[(on ?? !node.classes.has(name)) ? "add" : "delete"](
            name,
          ),
        contains: (name) => node.classes.has(name),
      },
      setAttribute(name, value) {
        node.attributes[name] = String(value);
        if (name === "disabled") node.disabled = true;
        if (name === "hidden") node.hidden = true;
        if (name.startsWith("data-")) node.dataset[name.slice(5)] = value;
      },
      getAttribute: (name) => node.attributes[name] ?? null,
      toggleAttribute(name, on) {
        if (on) node.setAttribute(name, "");
        else node.removeAttribute(name);
      },
      removeAttribute(name) {
        delete node.attributes[name];
        if (name === "disabled") node.disabled = false;
      },
      append(...nodes) {
        for (const child of nodes.flat()) {
          if (child == null || child === false) continue;
          const added =
            typeof child === "object" ? child : { textContent: String(child) };
          added.parent = node;
          node.children.push(added);
        }
      },
      prepend(...nodes) {
        const before = node.children;
        node.children = [];
        node.append(...nodes, ...before);
      },
      replaceChildren(...nodes) {
        node.children = [];
        node.append(...nodes);
      },
      querySelector: (selector) => node.querySelectorAll(selector)[0] || null,
      querySelectorAll: (selector) => query(descendants(node), selector),
      focus() {},
      remove() {
        if (node.parent)
          node.parent.children = node.parent.children.filter((c) => c !== node);
      },
      select() {},
      click() {
        node.onclick?.({ preventDefault() {} });
      },
    };
    return node;
  }
  const descendants = (node) =>
    node.children.flatMap((c) => (c.localName ? [c, ...descendants(c)] : []));
  const matches = (node, compound) => {
    const parts = compound.match(/[#.]?[\w-]+|\[[^\]]+\]/g) || [];
    return parts.every((part) => {
      if (part.startsWith(".")) return node.classes.has(part.slice(1));
      if (part.startsWith("#")) return node.attributes.id === part.slice(1);
      if (part.startsWith("[")) {
        const [, name, value] = part.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
        return value === undefined
          ? node.attributes[name] !== undefined
          : node.attributes[name] === value;
      }
      return node.localName === part;
    });
  };
  const query = (nodes, selector) => {
    const chain = selector.trim().split(/\s+/);
    return nodes.filter((node) => {
      if (!matches(node, chain.at(-1))) return false;
      let at = chain.length - 2;
      for (let up = node.parent; up && at >= 0; up = up.parent)
        if (matches(up, chain[at])) at--;
      return at < 0;
    });
  };
  // A page finds what it built by name, wherever it put it.
  const byId = (id) =>
    [...roots.values()]
      .flatMap(descendants)
      .find((node) => node.attributes.id === id);
  const get = (id) => {
    const built = byId(id);
    if (built) return built;
    if (!roots.has(id)) {
      const node = element("div");
      node.attributes.id = id;
      roots.set(id, node);
    }
    return roots.get(id);
  };
  const all = () => [...roots.values()].flatMap((r) => [r, ...descendants(r)]);
  const document = {
    documentElement: element("html"),
    activeElement: null,
    getElementById: get,
    createTreeWalker: () => ({ nextNode: () => null }),
    createElement: (tag) => element(tag),
    createElementNS: (_, tag) => element(tag),
    querySelector: (selector) => query(all(), selector)[0] || null,
    querySelectorAll: (selector) => query(all(), selector),
  };
  return { document, get, find: (selector) => query(all(), selector) };
}

module.exports = { dom };
