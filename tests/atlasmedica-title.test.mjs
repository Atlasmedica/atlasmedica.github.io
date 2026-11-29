import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../atlasmedica.html", import.meta.url), "utf8");

test("AtlasMedica utilise la même section produit que les autres volets", () => {
  assert.match(html, /<section class="section product-hero">/);
  assert.match(html, /<link rel="stylesheet" href="products\.css">/);
});

test("le badge Volet 1 sur 3 précède le titre AtlasMedica", () => {
  assert.match(
    html,
    /<span class="badge"><span class="badge-dot"><\/span> Volet 1 sur 3<\/span>\s*<h1>AtlasMedica,/,
  );
});

test("l'ancien titre séparé a disparu", () => {
  assert.doesNotMatch(html, /hero-product/);
});

test("les actions reprennent celles des autres volets", () => {
  assert.match(html, /class="product-actions"[\s\S]*?Les trois volets/);
});

test("la mention Version 2.0 est conservée", () => {
  assert.match(html, /Version 2\.0/);
});
