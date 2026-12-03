// The haystack: 2^bits candidates laid out by their bits, one dot each. Index j sits at the cell whose
// x is the even bits of j and whose y is the odd bits (Z-order), so every aligned block of 2^m
// candidates is a compact square (or a 2:1 box) and the binary tree is readable in the gaps.
// Extra gap is added at block sizes 4, 16, 64 and 256 so the levels show without any drawing of them.

export const GL_MAX_BITS = 20;
const GAPS = [0.4, 0.6, 0.9, 1.3];
const SP_GLSL = `uniform vec4 uGap;
float sp(float c) {
  return c + uGap.x * floor(c / 4.0) + uGap.y * floor(c / 16.0) + uGap.z * floor(c / 64.0) + uGap.w * floor(c / 256.0);
}`;

// Grid unit to spread unit: gaps open up between blocks of 4, 16, 64 and 256 cells.
export const spread = (c, g = GAPS) => c + g[0] * Math.floor(c / 4) + g[1] * Math.floor(c / 16) + g[2] * Math.floor(c / 64) + g[3] * Math.floor(c / 256);

const compact = (value) => {
  let v = value & 0x55555555;
  v = (v | (v >> 1)) & 0x33333333;
  v = (v | (v >> 2)) & 0x0f0f0f0f;
  v = (v | (v >> 4)) & 0x00ff00ff;
  return (v | (v >> 8)) & 0x0000ffff;
};

export const cellOf = (j) => [compact(j), compact(j >> 1)];

export const extent = (bits, g = GAPS) => {
  const xBits = Math.ceil(bits / 2);
  const yBits = Math.floor(bits / 2);
  return { w: spread((1 << xBits) - 1, g) + 1, h: spread((1 << yBits) - 1, g) + 1, xBits, yBits };
};

// A level's gap only helps when it is at least a device pixel wide; below that it aliases into stripes.
const gapsFor = (pitchDev) => GAPS.map((g) => (g * pitchDev >= 1 ? g : 0));

// The most dots worth drawing: no more than one per device pixel, and what the backend can carry in a frame.
export const capBits = ({ cssW, cssH, dpr, backend, weak }) => {
  const pixels = Math.max(1, cssW * cssH * dpr * dpr);
  const byPixels = Math.floor(Math.log2(pixels / 7));
  const byBackend = backend === "gl" ? GL_MAX_BITS : weak ? 14 : 16;
  return Math.max(1, Math.min(byPixels, byBackend));
};

export const isWeakDevice = () => (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 2;

const VERT = `#version 300 es
precision highp float;
precision highp int;
in uvec2 aCell;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uK;
uniform float uSize;
uniform float uAlpha;
uniform float uSweep;
uniform float uReveal;
uniform vec4 uDust;
uniform vec4 uInk;
out vec4 vColor;
out float vSize;
${SP_GLSL}
void main() {
  float id = float(gl_VertexID);
  vec2 cell = vec2(aCell);
  vec2 p = floor(uOrigin + vec2(sp(cell.x), sp(cell.y)) * uK + 0.5 * uK) + 0.5;
  vec2 clip = vec2(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0);
  bool hidden = id >= uReveal;
  gl_Position = hidden ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(clip, 0.0, 1.0);
  bool tested = id < uSweep;
  vec4 c = tested ? uInk : uDust;
  vColor = vec4(c.rgb * c.a * uAlpha, c.a * uAlpha);
  vSize = uSize;
  gl_PointSize = uSize;
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec4 vColor;
in float vSize;
out vec4 outColor;
void main() {
  if (vSize > 2.0) {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float edge = clamp((1.0 - d) * vSize * 0.5, 0.0, 1.0);
    outColor = vColor * edge;
  } else {
    outColor = vColor;
  }
}`;

const WIT_VERT = `#version 300 es
precision highp float;
precision highp int;
in uvec2 aCell;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uK;
uniform float uSize;
${SP_GLSL}
void main() {
  vec2 cell = vec2(aCell);
  vec2 p = floor(uOrigin + vec2(sp(cell.x), sp(cell.y)) * uK + 0.5 * uK) + 0.5;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  gl_PointSize = uSize;
}`;

const WIT_FRAG = `#version 300 es
precision mediump float;
uniform vec4 uWit;
uniform vec4 uPaper;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float disc = 1.0 - smoothstep(0.30, 0.36, d);
  float ring = smoothstep(0.62, 0.68, d) * (1.0 - smoothstep(0.86, 0.92, d));
  float gap = smoothstep(0.34, 0.40, d) * (1.0 - smoothstep(0.58, 0.64, d));
  vec4 w = vec4(uWit.rgb * uWit.a, uWit.a);
  vec4 p = vec4(uPaper.rgb * uPaper.a, uPaper.a);
  outColor = w * max(disc, ring) + p * gap;
}`;

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
};

const link = (gl, vert, frag) => {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vert));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
  return program;
};

// "rgba(26, 26, 26, 0.14)" or "rgb(1, 2, 3)" to [r, g, b, a] in 0..1.
export const parseColor = (text) => {
  const hex = /^\s*#([0-9a-f]{6})\s*$/i.exec(text ?? "");
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
  }
  const m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?/.exec(text ?? "");
  if (!m) return [0, 0, 0, 1];
  const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? Number.parseFloat(m[4]) / 100 : Number(m[4]);
  return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255, a];
};

const css = ([r, g, b, a]) => `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;

export const readPalette = (root = document.documentElement) => {
  const cs = getComputedStyle(root);
  return {
    dust: parseColor(cs.getPropertyValue("--dust-dot")),
    ink: parseColor(cs.getPropertyValue("--tested")),
    wit: parseColor(cs.getPropertyValue("--witness")),
    paper: parseColor(cs.getPropertyValue("--paper")),
  };
};

export class Field {
  constructor(canvas, { backend = "auto" } = {}) {
    this.canvas = canvas;
    this.backend = "none";
    this.gl = null;
    this.ctx = null;
    this.bits = 1;
    this.count = 2;
    this.sweep = 0;
    this.reveal = 1;
    this.solutions = [];
    this.palette = readPalette();
    this.box = { w: 0, h: 0, dpr: 1 };
    this.cells = new Uint16Array(4);
    this.pad = 12;
    const wantGl = backend === "auto" || backend === "gl";
    if (wantGl) this.initGl();
    if (this.backend === "none" && (backend === "auto" || backend === "2d")) this.init2d();
  }

  initGl() {
    try {
      const gl = this.canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
      if (!gl) return;
      this.dustProgram = link(gl, VERT, FRAG);
      this.witProgram = link(gl, WIT_VERT, WIT_FRAG);
      this.dustBuffer = gl.createBuffer();
      this.witBuffer = gl.createBuffer();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.u = {};
      for (const name of ["uRes", "uOrigin", "uK", "uSize", "uAlpha", "uSweep", "uReveal", "uDust", "uInk", "uGap"]) this.u[name] = gl.getUniformLocation(this.dustProgram, name);
      this.w = {};
      for (const name of ["uRes", "uOrigin", "uK", "uSize", "uWit", "uPaper", "uGap"]) this.w[name] = gl.getUniformLocation(this.witProgram, name);
      this.gl = gl;
      this.backend = "gl";
      this.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
      this.canvas.addEventListener("webglcontextrestored", () => {
        this.uploaded = false;
        this.draw();
      });
    } catch (error) {
      console.warn("WebGL2 unavailable, using 2D canvas", error);
      this.gl = null;
    }
  }

  // A detached canvas keeps its WebGL context until the browser collects it, and Chrome loses the oldest
  // one past sixteen; each case switch builds a new field, so the context is released here.
  dispose() {
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.gl = null;
    this.backend = "none";
  }

  init2d() {
    this.ctx = this.canvas.getContext("2d");
    if (this.ctx) this.backend = "2d";
  }

  // Greatest bits this backend draws for the current box.
  maxBits() {
    return capBits({ cssW: this.box.w, cssH: this.box.h, dpr: this.box.dpr, backend: this.backend, weak: isWeakDevice() });
  }

  resize(cssW, cssH, dpr) {
    this.box = { w: cssW, h: cssH, dpr };
    this.canvas.width = Math.max(1, Math.round(cssW * dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * dpr));
    this.geometry = null;
  }

  // bits: drawn grid depth; count: dots actually drawn (the grid may be only partly filled).
  setLayout(bits, count) {
    this.bits = bits;
    this.count = Math.min(count, 2 ** bits);
    this.geometry = null;
    this.uploaded = false;
    this.cells = null;
  }

  setPalette(palette) {
    this.palette = palette;
  }

  setState({ sweep = this.sweep, reveal = this.reveal, solutions = this.solutions } = {}) {
    this.sweep = sweep;
    this.reveal = reveal;
    this.solutions = solutions;
  }

  // Where the grid sits in the box, in css px.
  geom() {
    if (this.geometry) return this.geometry;
    const { w, h, dpr } = this.box;
    const pad = this.pad;
    let gaps = GAPS;
    let e = extent(this.bits, gaps);
    let k = 0.05;
    for (let pass = 0; pass < 3; pass++) {
      k = Math.max(0.05, Math.min((w - 2 * pad) / e.w, (h - 2 * pad) / e.h));
      gaps = gapsFor(k * dpr);
      e = extent(this.bits, gaps);
    }
    k = Math.max(0.05, Math.min((w - 2 * pad) / e.w, (h - 2 * pad) / e.h));
    const ox = (w - e.w * k) / 2;
    const oy = (h - e.h * k) / 2;
    this.geometry = { k, ox, oy, e, gaps };
    return this.geometry;
  }

  // Css-px center of a cell, for the svg overlay.
  point(cx, cy) {
    const { k, ox, oy, gaps } = this.geom();
    return [ox + (spread(cx, gaps) + 0.5) * k, oy + (spread(cy, gaps) + 0.5) * k];
  }

  // Center of the aligned block of 2^m dots that holds index j (m = 0 is the dot itself).
  blockCenter(j, m) {
    const first = j - (j % 2 ** m);
    const [x0, y0] = cellOf(first);
    const xs = Math.ceil(m / 2);
    const ys = Math.floor(m / 2);
    const { k, ox, oy, gaps } = this.geom();
    const lo = (c) => spread(c, gaps);
    const x = ox + ((lo(x0) + lo(x0 + 2 ** xs - 1)) / 2 + 0.5) * k;
    const y = oy + ((lo(y0) + lo(y0 + 2 ** ys - 1)) / 2 + 0.5) * k;
    return [x, y];
  }

  buildCells() {
    if (this.cells) return;
    const cells = new Uint16Array(this.count * 2);
    for (let j = 0; j < this.count; j++) {
      cells[2 * j] = compact(j);
      cells[2 * j + 1] = compact(j >> 1);
    }
    this.cells = cells;
  }

  dotSize() {
    const { k } = this.geom();
    const pitch = k * this.box.dpr;
    const size = Math.max(1, Math.min(pitch * 0.72, 8 * this.box.dpr));
    const alpha = pitch >= 1.4 ? 1 : Math.min(1, pitch * pitch);
    return { size, alpha };
  }

  draw() {
    if (this.backend === "gl") this.drawGl();
    else if (this.backend === "2d") this.draw2d();
  }

  drawGl() {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    this.buildCells();
    const { k, ox, oy, gaps } = this.geom();
    const { dpr } = this.box;
    const { size, alpha } = this.dotSize();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.uploaded) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.cells, gl.STATIC_DRAW);
      this.uploaded = true;
    }
    gl.useProgram(this.dustProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuffer);
    const loc = gl.getAttribLocation(this.dustProgram, "aCell");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribIPointer(loc, 2, gl.UNSIGNED_SHORT, 0, 0);
    const u = this.u;
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uOrigin, ox * dpr, oy * dpr);
    gl.uniform1f(u.uK, k * dpr);
    gl.uniform4f(u.uGap, ...gaps);
    gl.uniform1f(u.uSize, size);
    gl.uniform1f(u.uAlpha, alpha);
    gl.uniform1f(u.uSweep, this.sweep);
    gl.uniform1f(u.uReveal, this.reveal);
    gl.uniform4fv(u.uDust, this.palette.dust);
    gl.uniform4fv(u.uInk, this.palette.ink);
    gl.drawArrays(gl.POINTS, 0, this.count);

    const shown = this.solutions.filter((j) => j < this.sweep && j < this.reveal);
    if (shown.length) {
      const sol = new Uint16Array(shown.length * 2);
      shown.forEach((j, i) => {
        sol[2 * i] = compact(j);
        sol[2 * i + 1] = compact(j >> 1);
      });
      gl.useProgram(this.witProgram);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.witBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, sol, gl.DYNAMIC_DRAW);
      const wl = gl.getAttribLocation(this.witProgram, "aCell");
      gl.enableVertexAttribArray(wl);
      gl.vertexAttribIPointer(wl, 2, gl.UNSIGNED_SHORT, 0, 0);
      const w = this.w;
      gl.uniform2f(w.uRes, this.canvas.width, this.canvas.height);
      gl.uniform2f(w.uOrigin, ox * dpr, oy * dpr);
      gl.uniform1f(w.uK, k * dpr);
      gl.uniform4f(w.uGap, ...gaps);
      gl.uniform1f(w.uSize, 16 * dpr);
      gl.uniform4fv(w.uWit, this.palette.wit);
      gl.uniform4fv(w.uPaper, this.palette.paper);
      gl.drawArrays(gl.POINTS, 0, shown.length);
    }
  }

  draw2d() {
    const ctx = this.ctx;
    const { dpr } = this.box;
    const { k, ox, oy, gaps } = this.geom();
    const { size, alpha } = this.dotSize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const n = Math.min(this.count, Math.floor(this.reveal));
    const sweep = Math.min(n, Math.max(0, Math.floor(this.sweep)));
    const { dust, ink, wit, paper } = this.palette;
    const pass = (from, to, color) => {
      ctx.fillStyle = css([color[0], color[1], color[2], color[3] * alpha]);
      for (let j = from; j < to; j++) {
        const x = (ox + (spread(compact(j), gaps) + 0.5) * k) * dpr - size / 2;
        const y = (oy + (spread(compact(j >> 1), gaps) + 0.5) * k) * dpr - size / 2;
        ctx.fillRect(x, y, size, size);
      }
    };
    pass(0, sweep, ink);
    pass(sweep, n, dust);
    for (const j of this.solutions) {
      if (j >= sweep || j >= n) continue;
      const x = (ox + (spread(compact(j), gaps) + 0.5) * k) * dpr;
      const y = (oy + (spread(compact(j >> 1), gaps) + 0.5) * k) * dpr;
      ctx.fillStyle = css(paper);
      ctx.beginPath();
      ctx.arc(x, y, 6.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = css(wit);
      ctx.beginPath();
      ctx.arc(x, y, 2.6 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css(wit);
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(x, y, 6.5 * dpr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// The end state as plain svg, for a browser where neither WebGL2 nor a 2D canvas context is available.
export const staticFieldPath = (bits, w, h) => {
  const b = Math.min(bits, 10);
  const e = extent(b);
  const k = Math.min(w / e.w, h / e.h);
  const ox = (w - e.w * k) / 2;
  const oy = (h - e.h * k) / 2;
  let d = "";
  for (let j = 0; j < 2 ** b; j++) {
    const [cx, cy] = cellOf(j);
    d += `M${(ox + (spread(cx) + 0.5) * k).toFixed(1)} ${(oy + (spread(cy) + 0.5) * k).toFixed(1)}h0.01`;
  }
  return { d, drawn: 2 ** b };
};
