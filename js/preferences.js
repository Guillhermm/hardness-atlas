import { CLASS_N_MAX, CLASS_N_MIN } from "./growth-math.js";
import { LANGUAGES } from "./i18n.js";

// Every app on this github.io origin shares localStorage: this app owns exactly one key, and never calls clear().
export const STORAGE_KEY = "hardness-atlas";

export const browserStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export const THEMES = Object.freeze(["system", "light", "dark"]);
export const GROWTH_TABS = Object.freeze(["raw", "cls"]);

// "system" is not stored: it is the absence of an override, so the page follows the OS.
export const setTheme = (prefs, theme) => {
  if (theme === "light" || theme === "dark") prefs.theme = theme;
  else delete prefs.theme;
};

export const setGrowthTab = (prefs, tab) => {
  if (!GROWTH_TABS.includes(tab)) throw new Error(`unknown growth tab: ${tab}`);
  prefs.growthTab = tab;
};

const validClassN = (n) => Number.isInteger(n) && n >= CLASS_N_MIN && n <= CLASS_N_MAX;

export const setClassN = (prefs, n) => {
  if (!validClassN(n)) throw new Error(`class chart n out of range: ${n}`);
  prefs.classN = n;
};

// Anything stored is untrusted: unknown fields and values are dropped rather than applied.
export const loadPreferences = (storage, languages = LANGUAGES) => {
  let raw = {};
  try {
    raw = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    raw = {};
  }
  const prefs = {};
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    if (typeof raw.language === "string" && languages.includes(raw.language)) prefs.language = raw.language;
    if (raw.introSeen === true) prefs.introSeen = true;
    if (raw.theme === "light" || raw.theme === "dark") prefs.theme = raw.theme;
    if (GROWTH_TABS.includes(raw.growthTab)) prefs.growthTab = raw.growthTab;
    if (validClassN(raw.classN)) prefs.classN = raw.classN;
  }
  return prefs;
};

export const savePreferences = (storage, prefs) => {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private windows and full storage both throw here; the app works without saving.
  }
};
