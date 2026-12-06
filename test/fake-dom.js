// Just enough of a DOM for js/dom.js and the views: elements, attributes, children, listeners, focus.
class Text {
  constructor(data) {
    this.data = String(data);
  }
  get textContent() {
    return this.data;
  }
}

export class El {
  constructor(tag) {
    this.tag = tag;
    this.attrs = {};
    this.children = [];
    this.listeners = {};
    this.hidden = false;
    this.isConnected = true;
    this.style = { setProperty(name, value) { this[name] = value; }, removeProperty() {} };
  }

  get childNodes() {
    return this.children;
  }

  get classList() {
    const el = this;
    const names = () => (el.attrs.class ?? "").split(" ").filter(Boolean);
    const write = (list) => { el.attrs.class = list.join(" "); };
    return {
      contains: (n) => names().includes(n),
      add: (...added) => write([...new Set([...names(), ...added])]),
      remove: (...removed) => write(names().filter((x) => !removed.includes(x))),
      toggle(n, force) {
        const on = force ?? !names().includes(n);
        if (on) this.add(n); else this.remove(n);
        return on;
      },
    };
  }

  getContext() {
    return null;
  }

  getBoundingClientRect() {
    return { width: 0, height: 0, top: 0, left: 0 };
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === "value") this.value = String(value);
  }

  getAttribute(name) {
    return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null;
  }

  removeAttribute(name) {
    delete this.attrs[name];
  }

  hasAttribute(name) {
    return Object.hasOwn(this.attrs, name);
  }

  toggleAttribute(name, force) {
    const on = force ?? !this.hasAttribute(name);
    if (on) this.attrs[name] = "";
    else delete this.attrs[name];
    return on;
  }

  get dataset() {
    return Object.fromEntries(Object.entries(this.attrs).filter(([k]) => k.startsWith("data-")).map(([k, v]) => [k.slice(5), v]));
  }

  contains(node) {
    return node === this || this.find((el) => el === node).length > 0;
  }

  set tabIndex(value) {
    this.attrs.tabindex = String(value);
  }

  set className(value) {
    this.attrs.class = value;
  }

  get className() {
    return this.attrs.class ?? "";
  }

  append(...nodes) {
    for (const node of nodes) this.children.push(typeof node === "string" || typeof node === "number" ? new Text(node) : node);
  }

  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }

  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }

  dispatch(type, event = {}) {
    const e = { type, target: this, preventDefault() { this.defaultPrevented = true; }, ...event };
    for (const fn of this.listeners[type] ?? []) fn(e);
    return e;
  }

  click() {
    return this.dispatch("click");
  }

  focus() {
    globalThis.document.activeElement = this;
  }

  get textContent() {
    return this.children.map((c) => c.textContent).join("");
  }

  set textContent(value) {
    this.children = [new Text(value)];
  }

  remove() {
    this.isConnected = false;
  }

  // Only what the modal asks for: ".class", and every button or link for the focus trap.
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector) {
    if (selector.startsWith(".")) return this.find((el) => (el.attrs.class ?? "").split(" ").includes(selector.slice(1)));
    const attr = selector.match(/^\[([\w-]+)="([^"]*)"\]$/);
    if (attr) return this.find((el) => el.attrs[attr[1]] === attr[2]);
    if (selector === "h3") return this.find((el) => el.tag === "h3");
    if (selector.startsWith("button")) return this.find((el) => el.tag === "button" || (el.tag === "a" && el.attrs.href));
    return [];
  }

  find(test, out = []) {
    for (const child of this.children) {
      if (child instanceof El) {
        if (test(child)) out.push(child);
        child.find(test, out);
      }
    }
    return out;
  }
}

export const installDom = () => {
  const noop = class { observe() {} disconnect() {} };
  globalThis.ResizeObserver = noop;
  globalThis.MutationObserver = noop;
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => "" });
  globalThis.document = {
    activeElement: null,
    documentElement: new El("html"),
    createElement: (tag) => new El(tag),
    createElementNS: (ns, tag) => new El(tag),
    body: new El("body"),
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); },
  };
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.innerHeight = 800;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };
};

export const byText = (root, text, tag = "button") => root.find((el) => el.tag === tag && el.textContent === text)[0];
export const byClass = (root, cls) => root.find((el) => (el.attrs.class ?? "").split(" ").includes(cls));

// A map icon's label is "caption: class" or "caption (name): class"; match it by the full problem name.
export const iconLabelOf = (name, label) => label.includes(`${name}:`) || label.includes(`(${name}):`);
