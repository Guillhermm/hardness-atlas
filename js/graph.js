import problems from '../data/problems.js';
import reductions from '../data/reductions.js';
import twins from '../data/twins.js';

const index = new Map(problems.map((p) => [p.id, p]));

export const byId = (id) => {
  const p = index.get(id);
  if (!p) throw new Error(`unknown problem id: ${id}`);
  return p;
};

// from: reductions into `id` (it inherits hardness from their source), to: reductions out of it.
export const related = (id) => {
  byId(id);
  const twin = twins.find((t) => t.a === id || t.b === id);
  return {
    from: reductions.filter((r) => r.to === id),
    to: reductions.filter((r) => r.from === id),
    twinOf: twin ? (twin.a === id ? twin.b : twin.a) : null,
  };
};

// Endpoints of an edge between two icon centers, trimmed so the line and its arrowhead
// stop outside the discs.
export const TAIL_GAP = 25;
export const HEAD_GAP = 27;

export const edgeEnds = (fromId, toId) => {
  const a = byId(fromId);
  const b = byId(toId);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1: a.x + ux * TAIL_GAP,
    y1: a.y + uy * TAIL_GAP,
    x2: b.x - ux * HEAD_GAP,
    y2: b.y - uy * HEAD_GAP,
  };
};
