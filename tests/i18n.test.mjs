import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const pages = ["index.html", "atlasmedica.html", "atlasclinic.html", "dialysmed.html"];
const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("les quatre pages proposent FR / EN / العربية", () => {
  for (const page of pages) {
    const source = read(page);
    const switcher = source.match(/<div class="lang-switch[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(switcher, `${page} : sélecteur de langue absent`);
    for (const lang of ["fr", "en", "ar"]) {
      assert.match(switcher[1], new RegExp(`data-lang="${lang}"`), `${page} : langue ${lang} absente`);
    }
    assert.match(source, /<button[^>]*data-lang="fr"[^>]*aria-pressed="true"/);
  }
});

test("le runtime i18n est chargé avant script.js sur chaque page", () => {
  for (const page of pages) {
    const source = read(page);
    const data = source.indexOf('<script src="i18n-site-data.js"></script>');
    const runtime = source.indexOf('<script src="i18n-site.js"></script>');
    const main = source.indexOf('<script src="script.js"></script>');
    assert.ok(data !== -1 && runtime !== -1 && main !== -1, `${page} : scripts i18n absents`);
    assert.ok(data < runtime && runtime < main, `${page} : ordre des scripts incorrect`);
  }
});

test("les dictionnaires couvrent tous les textes extraits", () => {
  const units = JSON.parse(read("i18n/units.json"));
  const sandbox = {};
  new Function("window", read("i18n-site-data.js"))(sandbox);
  const data = sandbox.ATLAS_I18N;
  assert.ok(data, "ATLAS_I18N absent");
  for (const lang of ["en", "ar"]) {
    assert.ok(data[lang], `dictionnaire ${lang} absent`);
    for (const unit of units) {
      assert.equal(typeof data[lang][unit.h], "string", `${lang} : ${unit.h} (${unit.text.slice(0, 50)}) manquant`);
      assert.ok(data[lang][unit.h].trim(), `${lang} : traduction vide pour ${unit.h}`);
    }
  }
});

test("i18n-site-data.js est à jour vis-à-vis des fichiers de traduction", () => {
  execFileSync(process.execPath, ["tools/build-i18n.mjs", "--check"], {
    cwd: new URL("..", import.meta.url),
    stdio: "pipe",
  });
});

test("le style couvre le sens de lecture arabe", () => {
  const css = read("style.css");
  assert.match(css, /\.lang-switch\s*\{/);
  assert.match(css, /html\[dir="rtl"\]/);
  assert.match(css, /padding-right:\s*1\.65rem/);
});

test("le rendu dynamique suit la langue du site", () => {
  const js = read("script.js");
  assert.match(js, /siteT\('Bonjour ATLASMEDICA/);
  assert.match(js, /label\('Ouvrir le menu'\)/);
  assert.match(js, /addEventListener\('atlas:lang'/);
});

test("aucune promesse de rendez-vous en ligne", () => {
  for (const page of pages.concat(["promo.html"])) {
    const source = read(page).toLowerCase();
    assert.ok(!source.includes("rendez-vous en ligne"), `${page} : rendez-vous en ligne annoncé`);
    assert.ok(!source.includes("rdv en ligne"), `${page} : RDV en ligne annoncé`);
    assert.ok(!source.includes("online appointment"), `${page} : online appointment annoncé`);
  }
});
