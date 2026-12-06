import sources from "../data/sources.js";
import { byId, related } from "./graph.js";
import { plainMath } from "./math.js";

const NAME_NOISE = /^(jr\.?|sr\.?)$/i;

const surname = (name) => {
  const parts = name.split(/\s+/).filter((part) => !NAME_NOISE.test(part));
  return parts.at(-1) ?? name;
};

// "Michael R. Garey, David S. Johnson" -> "Garey & Johnson 1979"; three or more authors -> "Garey et al. 1979".
// A compound surname the last word would cut ("Oliveira e Silva") sets shortLabel instead.
export const sourceLabel = (source) => {
  if (source.shortLabel) return `${source.shortLabel} ${source.year}`;
  const names = source.authors.split(",").map((name) => name.trim()).filter(Boolean);
  const etAl = names.some((name) => /^et al\.?/i.test(name)) || names.length > 2;
  const people = names.filter((name) => !/^et al\.?/i.test(name)).map(surname);
  const who = etAl ? `${people[0]} et al.` : people.join(" & ");
  return `${who} ${source.year}`;
};

// A DOI becomes a doi.org link, an http(s) URL stays as is, anything else (an ISBN) has no link.
export const sourceHref = (doiOrUrl) => {
  if (/^https?:\/\//i.test(doiOrUrl)) return doiOrUrl;
  if (/^10\.\d{4,9}\/\S+$/.test(doiOrUrl)) return `https://doi.org/${doiOrUrl}`;
  return null;
};

export const resolveSources = (ids) => [...new Set(ids)].map((id) => {
  const source = sources[id];
  if (!source) throw new Error(`unknown source id: ${id}`);
  return { id, label: sourceLabel(source), title: plainMath(source.title), href: sourceHref(source.doi_or_url) };
});

const CLAIMS = ["cls", "bound", "fact"];

// Everything the panel shows that is not words: the view looks the words up with ctx.t.
export const panelModel = (id, { collapsed = false } = {}) => {
  const problem = byId(id);
  const { from, to, twinOf } = related(id);
  const inNP = problem.cls !== "nph" || Boolean(problem.collapsesIfPEqNP);
  const classKey = problem.undecidable ? "undecidable" : problem.cls;
  return {
    id,
    classKey,
    badgeClass: collapsed && inNP ? "p" : problem.cls,
    inPHere: collapsed && inNP && problem.cls !== "p",
    inPHereKey: problem.collapsesIfPEqNP ? "solvableHere" : "inPHere",
    boundText: problem.bound ?? null,
    boundKey: problem.boundKey ?? null,
    hasBoundNote: Boolean(problem.boundNote),
    boundStatus: problem.boundStatus === "best-known" || problem.boundStatus === "classical" ? problem.boundStatus : null,
    sources: CLAIMS.map((claim) => ({ claim, items: resolveSources(problem.sources[claim] ?? []) })).filter((group) => group.items.length),
    from: from.map((r) => r.from),
    to: to.map((r) => r.to),
    twinOf,
  };
};

// The info button always works: it toggles the docked panel, which shows the empty state until something is selected.
export const infoState = ({ selected, panelOpen }) => ({
  pressed: Boolean(panelOpen),
  dot: Boolean(selected),
});
