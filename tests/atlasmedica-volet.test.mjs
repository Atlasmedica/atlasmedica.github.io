import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const css = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");

test("aucun badge Version 2.0 distinct n'est ajouté au modèle commun", () => {
  assert.doesNotMatch(css, /\.badge-version\s*\{/);
});
