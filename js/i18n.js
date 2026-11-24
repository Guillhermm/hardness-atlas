export const LANGUAGES = Object.freeze(["en", "pt", "es"]);
export const FALLBACK_LANGUAGE = "en";

// code -> { meta, ui, classes, ...content }; filled by registerLocale().
const CATALOGS = {};

// ui.js and content.js of one language are registered separately and merged.
export const registerLocale = (code, part) => {
  CATALOGS[code] = { ...CATALOGS[code], ...part };
};

export const loadLocale = async (code) => {
  if (!LANGUAGES.includes(code)) throw new Error(`Unknown language: ${code}`);
  const ui = await import(`../locales/${code}/ui.js`);
  registerLocale(code, ui.default);
  try {
    const content = await import(`../locales/${code}/content.js`);
    registerLocale(code, content.default);
  } catch (error) {
    // A missing content file must not stop the page; those keys fall back to English.
    console.warn(`No content for ${code}`, error);
  }
};

export const languageName = (code) => CATALOGS[code]?.meta?.name ?? code;
export const isReviewed = (code) => CATALOGS[code]?.meta?.reviewed === true;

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
