import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const pages = ["index.html", "atlasmedica.html", "atlasclinic.html", "dialysmed.html"];
const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const html = Object.fromEntries(pages.map((page) => [page, read(page)]));
const css = read("style.css");
const js = read("script.js");

function contactBlock(source) {
  const start = source.indexOf("<!-- ===== CONTACT ===== -->");
  assert.notEqual(start, -1, "bloc contact absent");
  const end = source.indexOf("</section>", start);
  assert.notEqual(end, -1, "fin du bloc contact absente");
  return source.slice(start, end + "</section>".length).replace(/\s+/g, " ").trim();
}

for (const page of pages) {
  const source = html[page];

  test(`${page} : lien d’évitement et cible principale`, () => {
    assert.match(source, /<a class="skip-link" href="#main">Aller au contenu principal<\/a>\s*<header/);
    assert.match(source, /<main id="main">/);
  });

  test(`${page} : logo ATLAS SUITE accessible`, () => {
    const header = source.slice(source.indexOf("<header"), source.indexOf("</header>"));
    assert.match(header, /<a href="index\.html" class="logo" aria-label="ATLAS SUITE — retour à l’accueil">/);
  });

  test(`${page} : navigation et burger accessibles`, () => {
    const header = source.slice(source.indexOf("<header"), source.indexOf("</header>"));
    assert.match(header, /<a href="#contact" class="btn btn-primary">Demander une démo<\/a>/);
    assert.match(header, /<button class="nav-burger"[^>]*aria-controls="navLinks"/);
  });

  test(`${page} : pied de page sans saut de titre`, () => {
    const footer = source.slice(source.indexOf("<footer"));
    assert.doesNotMatch(footer, /<h4\b/);
    assert.match(footer, /<h3\b/);
  });

  test(`${page} : contact complet et identical`, () => {
    const block = contactBlock(source);
    for (const needle of [
      'id="contact"',
      'id="waInline"',
      'id="contactForm"',
      'id="cname"',
      'id="cemail"',
      'id="cphone"',
      'id="coffer"',
      'id="cmsg"',
      'id="formOk" aria-live="polite"',
      'id="formErr" aria-live="polite"',
      "atlasmedica.group@gmail.com",
      "wa.me/213770871850",
    ]) {
      assert.ok(block.includes(needle), `${page} : ${needle} absent du contact`);
    }
    assert.equal(block, contactBlock(html["atlasmedica.html"]));
  });

  test(`${page} : bouton WhatsApp flottant`, () => {
    assert.match(source, /<a href="#" class="wa-float" id="waBtn" aria-label="Discuter sur WhatsApp">/);
  });
}

test("chaque page a son canonical", () => {
  const expected = {
    "index.html": "https://atlasmedica.github.io/",
    "atlasmedica.html": "https://atlasmedica.github.io/atlasmedica.html",
    "atlasclinic.html": "https://atlasmedica.github.io/atlasclinic.html",
    "dialysmed.html": "https://atlasmedica.github.io/dialysmed.html",
  };
  for (const [page, url] of Object.entries(expected)) {
    assert.ok(html[page].includes(`rel="canonical" href="${url}"`), `${page} : canonical incorrect`);
  }
});

test("le contraste du bouton WhatsApp est suffisant", () => {
  assert.match(css, /\.btn-whatsapp\s*\{[^}]*background:\s*#15803d/);
  assert.match(css, /\.btn-whatsapp:hover\s*\{[^}]*background:\s*#137333/);
});

test("le style d’accessibilité est présent", () => {
  assert.match(css, /\.skip-link\s*\{/);
  assert.match(css, /:focus-visible\s*\{/);
  assert.match(css, /\.footer-col h3\s*\{/);
  assert.doesNotMatch(css, /\.footer-col h4\s*\{/);
});

test("le burger annonce son état au clavier", () => {
  assert.match(js, /setAttribute\('aria-label', open \? label\('Fermer le menu'\) : label\('Ouvrir le menu'\)\)/);
});
