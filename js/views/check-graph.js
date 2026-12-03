import { svg } from "../dom.js";

const R = 5.5;

// Draws nodes (and optional base edges) in a 0..100 box. `route` is the picked order, drawn as a path
// that closes once every node is in it. `colors[i]` is null or a color index. `legLabel(a, b)` labels route legs.
export const drawGraph = ({ nodes, edges = [], route = [], colors = null, legLabel = null, label }) => {
  const closed = route.length === nodes.length && route.length > 2;
  const legs = route.slice(1).map((v, i) => [route[i], v]);
  if (closed) legs.push([route.at(-1), route[0]]);

  const base = edges.map(([a, b]) => svg("line", { class: "g-edge", x1: nodes[a].x, y1: nodes[a].y, x2: nodes[b].x, y2: nodes[b].y }));
  const path = legs.map(([a, b]) => svg("line", { class: "g-leg", x1: nodes[a].x, y1: nodes[a].y, x2: nodes[b].x, y2: nodes[b].y }));
  // Labels sit beside the middle of the leg, drawn after the nodes so no node hides them.
  const labels = legLabel ? legs.map(([a, b]) => {
    const dx = nodes[b].x - nodes[a].x;
    const dy = nodes[b].y - nodes[a].y;
    const len = Math.hypot(dx, dy) || 1;
    return svg("text", { class: "g-leg-label", "font-size": 4.2, x: (nodes[a].x + nodes[b].x) / 2 - (dy / len) * 3.4, y: (nodes[a].y + nodes[b].y) / 2 + (dx / len) * 3.4, "text-anchor": "middle", "dominant-baseline": "central" }, String(legLabel(a, b)));
  }) : [];
  const dots = nodes.map((n, i) => {
    const color = colors?.[i];
    const cls = `g-node${color === 0 ? " c0" : ""}${color === 1 ? " c1" : ""}${route.includes(i) ? " on" : ""}`;
    return svg("g", { class: cls },
      svg("circle", { cx: n.x, cy: n.y, r: R }),
      svg("text", { "font-size": 4.6, x: n.x, y: n.y, "text-anchor": "middle", "dominant-baseline": "central" }, n.label),
      color === 0 || color === 1 ? svg("text", { class: "g-mark", "font-size": 3.6, x: n.x + R, y: n.y - R, "text-anchor": "middle", "dominant-baseline": "central" }, String(color + 1)) : null);
  });
  return svg("svg", { class: "g-svg", viewBox: "-6 -6 112 112", role: "img", "aria-label": label }, ...base, ...path, ...dots, ...labels);
};
