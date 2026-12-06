import { test } from "node:test";
import assert from "node:assert/strict";

import { APP_BASE, START_VIEW, VIEWS, currentView, hrefFor, parseLocation, pathFor } from "../js/router.js";

const BASE = "/hardness-atlas/";
const at = (pathname, hash = "") => parseLocation({ pathname, hash }, BASE);

test("the map is the app root and every other view is a path of its own name", () => {
  assert.equal(START_VIEW, "map");
  assert.deepEqual(at(BASE), { view: "map", known: true, path: BASE });
  for (const name of VIEWS.filter((v) => v !== START_VIEW)) {
    assert.deepEqual(at(`${BASE}${name}`), { view: name, known: true, path: `${BASE}${name}` }, name);
  }
});

test("index, .html and /map addresses open their view and ask for the clean path", () => {
  assert.deepEqual(at(`${BASE}index.html`), { view: "map", known: true, path: BASE });
  assert.deepEqual(at(`${BASE}map`), { view: "map", known: true, path: BASE });
  assert.deepEqual(at(`${BASE}growth.html`), { view: "growth", known: true, path: `${BASE}growth` });
});

test("hash addresses from before path routing still open their view", () => {
  for (const name of VIEWS) assert.deepEqual(at(BASE, `#${name}`), { view: name, known: true, path: pathFor(name, BASE) }, name);
});

test("twins is not a view; its old address opens the map with the twin pairs", () => {
  assert.ok(!VIEWS.includes("twins"));
  assert.deepEqual(at(BASE, "#twins"), { view: "map", known: true, path: BASE, twins: true });
  assert.equal(at(BASE).twins, undefined);
  assert.equal(at(`${BASE}twins`).known, false);
});

test("unknown, malformed or foreign addresses land on the map at the root", () => {
  const unknown = { view: START_VIEW, known: false, path: BASE };
  for (const path of [`${BASE}nope`, `${BASE}MAP`, `${BASE}growth/extra`, `${BASE}growth/`, `${BASE}%E0%A4%A`, `${BASE}__proto__`, "/elsewhere/growth", ""]) {
    assert.deepEqual(at(path), unknown, path);
  }
  for (const hash of ["#nope", "#/map", "#MAP", "#%E0%A4%A", "#__proto__"]) assert.deepEqual(at(BASE, hash), unknown, hash);
  assert.deepEqual(parseLocation(undefined, BASE), unknown);
});

test("links are relative to the app root, so they work on Pages and on the dev server alike", () => {
  assert.equal(hrefFor("map"), "./");
  assert.equal(hrefFor("growth"), "growth");
  assert.equal(new URL(hrefFor("map"), `https://x.test${BASE}growth`).pathname, BASE);
  assert.equal(new URL(hrefFor("check"), `https://x.test${BASE}growth`).pathname, `${BASE}check`);
});

test("the app base is the folder above js/, and currentView reads the live location", () => {
  assert.equal(APP_BASE, new URL("../", import.meta.url).pathname);
  assert.equal(currentView({ pathname: `${APP_BASE}history`, hash: "" }), "history");
  assert.equal(currentView({ pathname: APP_BASE, hash: "" }), "map");
});
