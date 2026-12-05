export const LANGUAGES = Object.freeze(["en", "pt", "es"]);
export const FALLBACK_LANGUAGE = "en";

// code -> { meta, ui, classes, ...content }; filled by registerLocale().
const CATALOGS = {};

// ui.js and content.js of one language are registered separately and merged.
export const registerLocale = (code, part) => {
  CATALOGS[code] = { ...CATALOGS[code], ...part };
};

// Native names, so the language list can show every option before its catalog is loaded.
const NAMES = Object.freeze({ en: "English", pt: "Português", es: "Español" });

export const loadLocale = async (code) => {
  if (!LANGUAGES.includes(code)) throw new Error(`Unknown language: ${code}`);
  const [ui, content] = await Promise.all([
    import(`../locales/${code}/ui.js`),
    // A missing content file must not stop the page; those keys fall back to English.
    import(`../locales/${code}/content.js`).catch((error) => {
      console.warn(`No content for ${code}`, error);
      return null;
    }),
  ]);
  registerLocale(code, ui.default);
  if (content) registerLocale(code, content.default);
};

const LOADS = new Map();

// Loads a language once; a failed load is forgotten so a later switch can retry.
export const ensureLocale = (code) => {
  if (!LOADS.has(code)) {
    const load = loadLocale(code);
    LOADS.set(code, load);
    load.catch(() => LOADS.delete(code));
  }
  return LOADS.get(code);
};

// Loads can finish out of click order; only the latest request is applied.
export const createLanguageSwitch = ({ load, current, apply }) => {
  let wanted = null;
  return async (code) => {
    if (!LANGUAGES.includes(code)) return;
    wanted = code;
    if (code === current()) return;
    try {
      await load(code);
    } catch (error) {
      console.error(`Locale ${code} failed`, error);
      return;
    }
    if (code !== wanted || code === current()) return;
    apply(code);
  };
};

export const languageName = (code) => NAMES[code] ?? code;

const walk = (tree, key) => {
  let node = tree;
  for (const part of key.split(".")) {
    if (node === null || typeof node !== "object" || !Object.hasOwn(node, part)) return undefined;
    node = node[part];
  }
  return node;
};

const lookup = (language, key) => walk(CATALOGS[language], key) ?? walk(CATALOGS[FALLBACK_LANGUAGE], key);

const format = (value, params) => {
  if (typeof value !== "string") return value;
  return value.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
};

// Keys are dot paths ("ui.nav.map"). A key a language lacks falls back to English; a key English lacks is a bug.
export const translate = (language, key, params = {}) => {
  const value = lookup(language, key);
  if (value === undefined) throw new Error(`Missing translation key: ${key}`);
  return format(value, params);
};

// For the page: a stale cache can pair a new index.html with old locales, and a missing key must not blank the screen.
export const translateOr = (language, key, fallback, params = {}) => {
  const value = lookup(language, key);
  return value === undefined ? fallback : format(value, params);
};

const fromTag = (tag) => {
  const base = String(tag ?? "").toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.includes(base) ? base : null;
};

// Order: stored choice, first browser language we cover (by base subtag), then English.
export const pickLanguage = ({ stored, navigatorLanguages = [] } = {}) => {
  if (typeof stored === "string" && LANGUAGES.includes(stored)) return stored;
  for (const tag of navigatorLanguages) {
    const match = fromTag(tag);
    if (match) return match;
  }
  return FALLBACK_LANGUAGE;
};
