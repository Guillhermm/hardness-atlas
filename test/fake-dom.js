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
    this.style = { setProperty() {} };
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
  globalThis.document = {
    activeElement: null,
    createElement: (tag) => new El(tag),
    createElementNS: (ns, tag) => new El(tag),
  };
  globalThis.cancelAnimationFrame = () => {};
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
};

export const byText = (root, text, tag = "button") => root.find((el) => el.tag === tag && el.textContent === text)[0];
export const byClass = (root, cls) => root.find((el) => (el.attrs.class ?? "").split(" ").includes(cls));
