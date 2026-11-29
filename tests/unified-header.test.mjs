import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const pages = ["index.html", "atlasmedica.html", "atlasclinic.html", "dialysmed.html"];

for (const page of pages) {
  test(`${page} utilise un en-tête ATLAS SUITE unifié`, () => {
    const html = fs.readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));

    assert.match(header, /<a href="index\.html" class="logo"/);
    assert.match(header, /<span class="logo-text">ATLAS<span>SUITE<\/span><\/span>/);
    for (const target of ["index.html", "atlasmedica.html", "atlasclinic.html", "dialysmed.html"]) {
      assert.ok(header.includes(`href="${target}"`), `${page} : lien ${target} absent dans l'en-tête`);
    }

    const footer = html.slice(html.indexOf("<footer"));
    assert.match(footer, /<a href="index\.html" class="logo"/);
    assert.match(footer, /<span class="logo-text">ATLAS<span>SUITE<\/span><\/span>/);
  });
}
