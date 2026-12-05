import { h, svg } from "../dom.js";
import problems from "../../data/problems.js";
import { CASES, DEFAULT_CASE, caseById } from "../check-cases/index.js";
import { DEFAULT_STEPS, STEP_CAP, parseSteps, resultKey, runCountdown, runGoldbachSearch } from "../check-cases/halting.js";
import { chunkFor, factorial, newSearch, runSearch, stepSearch } from "../check-cases/util.js";
import { revealField } from "../reveal.js";
import { createStage } from "../stage.js";
import { formatNumber } from "../format.js";
import { createCites } from "../cite.js";
import { drawGraph } from "./check-graph.js";
import { pageReferences, plateFoot, plateHead } from "./plate.js";

// The chosen problem and each problem's certificate survive a language change; a running search does not.
const state = { caseId: DEFAULT_CASE, certs: {} };
let frame = 0;
let stage = null;

// Where a certificate sits among the case's candidates, or -1 when it names none (incomplete, or not a candidate).
const rankOf = (perm) => perm.reduce((r, v, i) => r + perm.slice(i + 1).filter((w) => w < v).length * factorial(perm.length - 1 - i), 0);
export const indexOfCertificate = (c, cert) => {
  const { mode } = c.input;
  if (mode === "set") return cert.reduce((m, i) => m | (1 << i), 0);
  if (mode === "colors") return cert.some((v) => v === null || v === undefined) ? -1 : cert.reduce((m, v, i) => m | (v << i), 0);
  if (mode === "order") {
    if (cert.length < c.input.items.length) return -1;
    const at = cert.indexOf(0);
    const turned = [...cert.slice(at), ...cert.slice(0, at)];
    return rankOf(turned.slice(1).map((v) => v - 1));
  }
  const [a, b] = cert.map(Number);
  const lo = Math.min(a, b);
  return a * b === c.facts.n && lo >= 2 && lo - 2 < c.search.total ? lo - 2 : -1;
};

const solutionCache = {};
export const solutionsOf = (c) => {
  if (solutionCache[c.id]) return solutionCache[c.id];
  let list = [];
  if (c.id === "tsp-optimal") list = [runSearch(c.search).bestIndex];
  else if (c.search) {
    for (let i = 0; i < c.search.total; i++) if (c.search.score(i) !== null) list.push(i);
  }
  if (c.solve) {
    const total = c.facts.colorings;
    for (let m = 0; m < total; m++) if (c.verify(c.input.items.map((_, i) => (m >> i) & 1)).ok) list.push(m);
  }
  solutionCache[c.id] = list.slice(0, 4096);
  return solutionCache[c.id];
};

const caseTotal = (c) => (c.solve ? c.facts.colorings : c.search.total);

const prefersReducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export const emptyCert = (c) => {
  const { mode, items, fields } = c.input;
  if (mode === "colors") return items.map(() => null);
  if (mode === "fields") return fields.map(() => "");
  return [];
};

const classKeyOf = (c) => {
  const problem = problems.find((p) => p.id === c.problemId);
  return problem.undecidable ? "undecidable" : problem.cls;
};

export const render = (root, ctx) => {
  const { t, lang } = ctx;
  const nf = (value) => formatNumber(lang, value, {});
  // Numbers go through the locale; strings (a clause, a list of distances) pass as they are.
  const fmt = (params) => Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === "number" ? nf(v) : v]));
  const copy = (c, key, params = {}) => t(`cases.${c.id}.${key}`, fmt({ ...c.facts, ...params }));

  cancelAnimationFrame(frame);

  const host = h("div", { class: "case" });
  const chips = CASES.map((c) => h("button", {
    type: "button",
    class: "case-chip",
    "aria-pressed": String(c.id === state.caseId),
    onclick: () => {
      state.caseId = c.id;
      chips.forEach((chip, i) => chip.setAttribute("aria-pressed", String(CASES[i].id === c.id)));
      show();
    },
  }, t(`cases.${c.id}.chip`)));

  const show = () => {
    cancelAnimationFrame(frame);
    stage?.destroy();
    stage = null;
    const c = caseById(state.caseId);
    host.replaceChildren(c.kind === "demo" ? haltingCard(c) : verifyCard(c));
  };

  // The chip already names the problem; its formal name only adds something when the chip says it differently.
  // A drawing goes in `side`, beside the text on wide screens, so the two halves stay near the top.
  const brief = (c, text = [], side = null) => {
    const name = t(`problems.${c.problemId}.name`);
    const chip = t(`cases.${c.id}.chip`);
    const cls = classKeyOf(c);
    return h("header", { class: side ? "brief has-side" : "brief" },
      h("div", { class: "brief-text" },
        h("p", { class: "brief-tags" },
          h("span", { class: `class-tag ${cls}` }, c.kind === "demo" ? `${t(`classes.${cls}`)} · ${t("ui.views.check.demoTag")}` : t(`classes.${cls}`)),
          name.toLowerCase().includes(chip.toLowerCase()) ? null : h("span", { class: "brief-name" }, name)),
        h("p", { class: "q-line" }, copy(c, "question")),
        ...text),
      side);
  };

  const stat = (label, value) => h("div", { class: "stat" }, h("span", {}, label), value);

  const instanceBlock = (c, certificate) => {
    const d = c.display;
    const label = copy(c, "instance");
    let visual = null;
    let side = null;
    if (d.type === "clauses") visual = h("ul", { class: "clauses mono" }, d.clauses.map((text) => h("li", {}, text)));
    if (d.type === "graph") {
      const edgeText = d.edges.map(([a, b]) => `${d.nodes[a].label}-${d.nodes[b].label}`).join(", ");
      const mode = c.input.mode;
      const svgHost = h("div", { class: "g-host" });
      const draw = () => svgHost.replaceChildren(drawGraph({
        nodes: d.nodes,
        edges: d.edges,
        route: mode === "order" ? certificate.get() : [],
        colors: mode === "colors" ? certificate.get() : null,
        label: `${label} ${t("ui.views.check.edges")}: ${edgeText}`,
      }));
      draw();
      certificate.watch(draw);
      side = h("div", { class: "g-wrap" }, svgHost);
    }
    if (d.type === "cities") {
      const svgHost = h("div", { class: "g-host" });
      const draw = () => svgHost.replaceChildren(drawGraph({ nodes: d.nodes, route: certificate.get(), legLabel: d.distance, label }));
      draw();
      certificate.watch(draw);
      const letters = d.nodes.map((n) => n.label);
      const table = h("table", { class: "dist-table" },
        h("thead", {}, h("tr", {}, h("td", {}), letters.map((l) => h("th", { scope: "col" }, l)))),
        h("tbody", {}, d.nodes.map((n, i) => h("tr", {}, h("th", { scope: "row" }, n.label), d.nodes.map((_, j) => h("td", {}, i === j ? "" : String(d.distance(i, j))))))));
      side = h("div", { class: "g-wrap" }, svgHost, h("details", { class: "dist" }, h("summary", {}, t("ui.views.check.distances")), table));
    }
    return [[h("p", { class: "brief-instance" }, label), visual], side];
  };

  const verifyCard = (c) => {
    const { mode, items, fields } = c.input;
    let cert = state.certs[c.id] ?? emptyCert(c);
    state.certs[c.id] = cert;
    const watchers = [];
    const certificate = { get: () => cert, watch: (fn) => watchers.push(fn) };
    const st = createStage({ t, lang });
    stage = st;
    const total = caseTotal(c);
    const bitsTotal = Math.max(1, Math.ceil(Math.log2(total)));
    const solutions = solutionsOf(c);
    const spec = {
      total,
      bitsTotal,
      exactCount: true,
      sentence: copy(c, "field"),
      solutionDots: (dotOf) => [...new Set(solutions.map(dotOf))].sort((a, b) => a - b),
    };
    const throwThread = (candidate, steps, ok, animate = true) => {
      if (candidate < 0 || candidate >= total || !steps) st.clearThread();
      else st.showThread({ candidate, steps, ok, animate });
    };
    const setCert = (next) => {
      cert = next;
      state.certs[c.id] = next;
      watchers.forEach((fn) => fn());
      sync();
      resetResult();
    };

    const statusEl = h("p", { class: "status", "aria-live": "polite" }, t("ui.views.check.unchecked"));
    const stepsEl = h("b", {}, "0");
    const resetResult = () => {
      statusEl.className = "status";
      statusEl.textContent = t("ui.views.check.unchecked");
      stepsEl.textContent = "0";
    };

    const buttons = [];
    let inputs = [];
    if (mode === "fields") {
      inputs = fields.map((f, i) => h("label", { class: "case-field" },
        h("span", {}, t("ui.views.check.numberField", { n: i + 1 })),
        h("input", {
          type: "number",
          inputmode: "numeric",
          name: `number-${i + 1}`,
          min: f.min,
          max: f.max,
          value: cert[i] ?? "",
          oninput: (event) => {
            const next = [...cert];
            next[i] = event.target.value;
            cert = next;
            state.certs[c.id] = next;
            resetResult();
          },
        })));
    } else {
      items.forEach((item, i) => buttons.push(h("button", {
        type: "button",
        class: mode === "set" && c.display.type === "numbers" ? "num" : "num node",
        "aria-pressed": "false",
        onclick: () => {
          if (mode === "set") setCert(cert.includes(i) ? cert.filter((x) => x !== i) : [...cert, i].sort((a, b) => a - b));
          if (mode === "order") setCert(cert.includes(i) ? cert.slice(0, cert.indexOf(i)) : [...cert, i]);
          if (mode === "colors") setCert(cert.map((v, k) => (k === i ? (v === null ? 0 : v === 0 ? 1 : null) : v)));
        },
      }, item.label)));
    }

    const sync = () => {
      buttons.forEach((b, i) => {
        const item = items[i];
        let pressed = false;
        let name = item.label;
        let shown = item.label;
        if (mode === "set") pressed = cert.includes(i);
        if (mode === "order") {
          const at = cert.indexOf(i);
          pressed = at >= 0;
          if (pressed) {
            name = t("ui.views.check.position", { label: item.label, n: nf(at + 1) });
            shown = `${item.label} ${at + 1}`;
          }
        }
        if (mode === "colors") {
          pressed = cert[i] !== null;
          name = pressed ? t("ui.views.check.colored", { label: item.label, n: nf(cert[i] + 1) }) : t("ui.views.check.uncolored", { label: item.label });
          if (pressed) shown = `${item.label} ${cert[i] + 1}`;
        }
        b.setAttribute("aria-pressed", String(pressed));
        b.setAttribute("aria-label", name);
        b.textContent = shown;
      });
    };

    const verifyBtn = h("button", {
      type: "button",
      class: "primary",
      onclick: () => {
        const input = mode === "fields" ? cert.map((v) => (v === "" ? NaN : Number(v))) : cert;
        const r = c.verify(input);
        statusEl.className = `status${r.ok && !r.partial ? " ok" : ""}`;
        statusEl.textContent = copy(c, `result.${r.key}`, r.params);
        stepsEl.textContent = nf(r.steps);
        throwThread(indexOfCertificate(c, input), r.steps, r.ok);
        revealField(st.box);
      },
    }, t("ui.views.check.verify"));
    const fillBtn = h("button", {
      type: "button",
      class: "ghost",
      onclick: () => {
        cancelAnimationFrame(frame);
        const next = c.example();
        if (mode === "fields") {
          cert = next.map(String);
          state.certs[c.id] = cert;
          inputs.forEach((label, i) => { label.querySelector("input").value = cert[i]; });
          resetResult();
        } else setCert(next);
        revealField(st.box);
      },
    }, t("ui.views.check.fill"));
    const clearBtn = h("button", {
      type: "button",
      class: "ghost",
      onclick: () => {
        if (mode === "fields") {
          cert = emptyCert(c);
          state.certs[c.id] = cert;
          inputs.forEach((label) => { label.querySelector("input").value = ""; });
          resetResult();
        } else setCert(emptyCert(c));
      },
    }, t("ui.views.check.clear"));

    // Find side.
    const testedEl = h("b", {}, "0");
    const findStatus = h("p", { class: "status", "aria-live": "polite" });
    const findBtn = h("button", { type: "button", class: "primary" }, c.solve ? t("ui.views.check.solve") : t("ui.views.check.bruteForce"));
    const setBusy = (busy) => findBtn.setAttribute("aria-disabled", String(busy));
    const finish = (found, params) => {
      findStatus.textContent = copy(c, "found", params);
      if (c.solve) {
        throwThread(indexOfCertificate(c, found), params.steps, true);
        st.setSolved(params.steps);
      }
      setBusy(false);
      resetResult();
      if (mode === "fields") {
        cert = found.map(String);
        state.certs[c.id] = cert;
        inputs.forEach((label, i) => { label.querySelector("input").value = cert[i]; });
      } else setCert(found);
    };
    findBtn.addEventListener("click", () => {
      if (findBtn.getAttribute("aria-disabled") === "true") return;
      findStatus.textContent = "";
      revealField(st.box);
      st.clearThread();
      st.setSweep(0, 0);
      if (c.solve) {
        const r = c.solve();
        testedEl.textContent = nf(r.params.steps);
        finish(r.cert, r.params);
        return;
      }
      setBusy(true);
      const chunk = prefersReducedMotion() ? c.search.total : chunkFor(c.search.total);
      let run = newSearch();
      const step = () => {
        if (!findBtn.isConnected) return;
        run = stepSearch(c.search, run, chunk);
        testedEl.textContent = nf(run.next);
        st.setSweep(run.next / c.search.total, run.next);
        if (!run.done) {
          frame = requestAnimationFrame(step);
          return;
        }
        finish(c.searchCert(run), c.searchParams(run));
      };
      frame = requestAnimationFrame(step);
    });

    const candidates = c.solve ? c.facts.colorings : c.search.total;
    const controls = mode === "fields"
      ? h("div", { class: "case-fields" }, inputs)
      : h("div", { class: mode === "set" && c.display.type === "numbers" ? "nums" : "nums nodes", role: "group", "aria-label": t("ui.views.check.certificate") }, buttons);
    sync();
    requestAnimationFrame(() => {
      if (stage === st) st.setSpec(spec, { animate: !prefersReducedMotion() });
    });

    // Both halves fill the same seven rows (title, hint, lead, work, buttons, status, counts) so they line up.
    const cites = createCites(ctx, c.sources);
    return h("section", { class: "case-card", "aria-label": t(`problems.${c.problemId}.name`) },
      brief(c, ...instanceBlock(c, certificate)),
      h("div", { class: "halves" },
        h("div", { class: "half" },
          h("h4", {}, t("ui.views.check.checkTitle")),
          h("p", { class: "case-hint" }, t("ui.views.check.checkHint")),
          h("p", {}, copy(c, "certificate")),
          controls,
          h("div", { class: "demo-row btn-row" }, verifyBtn, fillBtn, clearBtn),
          statusEl,
          h("div", { class: "demo-row half-stats" }, stat(t("ui.views.check.stepsLabel"), stepsEl))),
        h("div", { class: "half" },
          h("h4", {}, t("ui.views.check.findTitle")),
          h("p", { class: "case-hint" }, t("ui.views.check.findHint")),
          h("p", {}, cites.text(copy(c, "findIntro"))),
          h("div", { class: "half-gap" }),
          h("div", { class: "demo-row btn-row" }, findBtn),
          findStatus,
          h("div", { class: "demo-row half-stats" }, stat(t("ui.views.check.candidatesLabel"), h("b", {}, nf(candidates))), stat(t(c.solve ? "ui.views.check.solveStepsLabel" : "ui.views.check.testedLabel"), testedEl)))),
      st.el,
      h("p", { class: "scale-note" }, cites.text(copy(c, "note"))),
      pageReferences(ctx, cites));
  };

  const haltingCard = (c) => {
    const cites = createCites(ctx, c.sources);
    const program = ({ key, run, resultKey: resultKeyName }) => {
      const status = h("p", { class: "status", "aria-live": "polite" }, t("ui.views.check.unchecked"));
      const input = h("input", { type: "number", min: 1, max: STEP_CAP, value: DEFAULT_STEPS, id: `steps-${key}`, "aria-describedby": `steps-${key}-error` });
      const problem = h("p", { class: "field-error", id: `steps-${key}-error`, role: "alert" });
      problem.hidden = true;
      let last = DEFAULT_STEPS;
      const go = h("button", {
        type: "button",
        class: "primary",
        onclick: () => {
          const parsed = parseSteps(input.value);
          if (!parsed.ok) {
            input.value = last;
            input.setAttribute("aria-invalid", "true");
            problem.textContent = copy(c, "stepsInvalid", { value: last });
            problem.hidden = false;
            return;
          }
          last = parsed.steps;
          input.value = last;
          input.removeAttribute("aria-invalid");
          problem.hidden = true;
          const r = run(last);
          status.textContent = copy(c, resultKey(lang, resultKeyName, r), r.halted
            ? { steps: r.steps, k: r.counterexample ?? 0 }
            : { steps: r.steps, last: r.lastTested ?? 0, p: r.pair?.[0] ?? 0, q: r.pair?.[1] ?? 0 });
        },
      }, t("ui.views.check.run"));
      return h("div", { class: "half" },
        h("h4", {}, copy(c, `program${key}`)),
        h("code", { class: "case-code" }, copy(c, `code${key}`)),
        key === "B" ? h("p", { class: "case-hint" }, cites.text(copy(c, "aboutB"))) : h("div", { class: "half-gap" }),
        h("div", { class: "case-field-wrap" }, h("label", { class: "case-field", for: `steps-${key}` }, h("span", {}, t("ui.views.check.stepsField")), input), problem),
        h("div", { class: "demo-row btn-row" }, go),
        status);
    };
    const row = svg("svg", { class: "hay-row", viewBox: "0 0 600 24", "aria-hidden": "true" },
      Array.from({ length: 40 }, (_, i) => svg("circle", { cx: 8 + i * 15, cy: 12, r: 2.6, class: "hay-row-dot", opacity: i < 24 ? 1 : Math.max(0.08, 1 - (i - 23) * 0.06) })));
    return h("section", { class: "case-card", "aria-label": t(`problems.${c.problemId}.name`) },
      brief(c, [h("p", { class: "brief-instance" }, cites.text(copy(c, "intro")))]),
      h("div", { class: "halves programs" },
        program({ key: "A", run: runCountdown, resultKey: "resultA" }),
        program({ key: "B", run: runGoldbachSearch, resultKey: "resultB" })),
      h("section", { class: "hay hay-none", "aria-label": t("ui.hay.label") },
        h("p", { class: "eyebrow" }, t("ui.hay.eyebrow")), row, h("p", { class: "hay-status" }, t("ui.hay.noField"))),
      h("p", { class: "scale-note" }, cites.text(copy(c, "note"))),
      pageReferences(ctx, cites));
  };

  show();
  root.append(h("div", { class: "plate" },
    plateHead(ctx, "check"),
    h("div", { class: "case-chips", role: "group", "aria-label": t("ui.views.check.cases") }, chips),
    host,
    plateFoot(ctx)));
};
