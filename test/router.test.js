import { test } from "node:test";
import assert from "node:assert/strict";

import { START_VIEW, VIEWS, parseHash } from "../js/router.js";

test("each view name parses to itself", () => {
  for (const name of VIEWS) assert.deepEqual(parseHash(`#${name}`), { view: name, known: true });
});

test("empty and unknown hashes land on the map", () => {
  for (const hash of ["", "#", undefined, null, "#nope", "#/map", "#MAP", "#map/extra", "#%E0%A4%A", "#__proto__"]) {
    assert.deepEqual(parseHash(hash), { view: START_VIEW, known: false }, String(hash));
  }
  assert.equal(START_VIEW, "map");
});

test("twins is no longer a view; its old address opens the map with the twin pairs", () => {
  assert.ok(!VIEWS.includes("twins"));
  assert.deepEqual(parseHash("#twins"), { view: "map", known: true, twins: true });
  assert.equal(parseHash("#map").twins, undefined);
});
