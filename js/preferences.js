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
