// major: highlighted entries. Names and descriptions live in locales (timeline.<id>).
const timeline = [
  { id: 'konigsberg-1735', year: 1735, sources: ['euler1741'] },
  { id: 'halting-1936', year: 1936, sources: ['turing1936'] },
  { id: 'spanning-tree-flow-1956', year: 1956, sources: ['kruskal1956', 'ford1956', 'edmonds1972'] },
  { id: 'dijkstra-1959', year: 1959, sources: ['dijkstra1959'] },
  { id: 'held-karp-1962', year: 1962, sources: ['held1962', 'bellman1962', 'stoian2024'] },
  { id: 'cobham-edmonds-1965', year: 1965, major: true, sources: ['cobham1965', 'edmonds1965'] },
  { id: 'cook-1971', year: 1971, major: true, sources: ['cook1971'] },
  { id: 'karp-1972', year: 1972, major: true, sources: ['karp1972'] },
  { id: 'levin-1973', year: 1973, sources: ['levin1973'] },
  { id: 'ladner-1975', year: 1975, sources: ['ladner1975'] },
  { id: 'khachiyan-1979', year: 1979, sources: ['khachiyan1979'] },
  { id: 'shor-1994', year: 1994, sources: ['shor1994'] },
  { id: 'clay-2000', year: 2000, major: true, sources: ['clay2000'] },
  { id: 'aks-2002', year: 2002, sources: ['agrawal2002', 'agrawal2004'] },
  { id: 'concorde-2006', year: 2006, sources: ['applegate2006'] },
  { id: 'babai-2015', year: 2015, sources: ['babai2015', 'babai2016'] },
];

// The open end of the thread: a question, not an event. Sources for its text.
export const TIMELINE_END_SOURCES = ['conover2026', 'leanfro2026', 'alpoge2026', 'openai2026', 'claymath2026'];

export default timeline;
