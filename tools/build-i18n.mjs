#!/usr/bin/env node
/* Assemble les traductions du site (i18n/<lang>/*.tsv) en un dictionnaire
   utilisable par `i18n-site.js`, et vérifie la couverture des textes.

   Usage :
     node tools/build-i18n.mjs           écrit i18n-site-data.js
     node tools/build-i18n.mjs --check   échoue si le fichier généré est périmé

   `i18n/units.json` est l'instantané des textes français extraits des pages
   (hash stable + texte + HTML). Le régénérer après toute modification du
   contenu français, avec l'extracteur jsdom (voir README). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = ["en", "ar"];
const SKIP_TAGS = new Set(["script", "style", "noscript", "svg", "canvas", "template"]);

const units = JSON.parse(fs.readFileSync(path.join(ROOT, "i18n", "units.json"), "utf8"));
const byHash = new Map(units.map((unit) => [unit.h, unit]));

function readLang(lang) {
  const dir = path.join(ROOT, "i18n", lang);
  const dict = new Map();
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".tsv")).sort()) {
    const lines = fs.readFileSync(path.join(dir, file), "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      const tab = line.indexOf("\t");
      if (tab !== 8) throw new Error(`${lang}/${file}: clé de hash invalide — ${line.slice(0, 60)}`);
      const hash = line.slice(0, tab);
      const value = line.slice(tab + 1);
      if (!byHash.has(hash)) throw new Error(`${lang}/${file}: hash inconnu ${hash}`);
      if (dict.has(hash)) throw new Error(`${lang}/${file}: hash en double ${hash}`);
      if (!value.trim()) throw new Error(`${lang}/${file}: traduction vide ${hash}`);
      dict.set(hash, value);
    }
  }
  return dict;
}

/* Structure inline attendue : suite des balises et classes, dans l'ordre.
   Elle doit être identique entre le français et la traduction, sinon la mise
   en page (dégradés, badges, flèches) casse silencieusement. */
function structure(html) {
  const parts = [];
  const re = /<([a-z][a-z0-9]*)([^>]*)>/gi;
  let match;
  while ((match = re.exec(html))) {
    const tag = match[1].toLowerCase();
    if (SKIP_TAGS.has(tag)) continue;
    const cls = /\bclass\s*=\s*"([^"]*)"/i.exec(match[2]);
    const classes = cls ? cls[1].trim().split(/\s+/).filter(Boolean).join(".") : "";
    parts.push(classes ? `${tag}.${classes}` : tag);
  }
  return parts.join(",");
}

const output = {};
for (const lang of LANGS) {
  const dict = readLang(lang);
  const missing = units.filter((unit) => !dict.has(unit.h));
  if (missing.length) {
    console.error(`\n${lang}: ${missing.length} texte(s) non traduit(s) :`);
    for (const unit of missing.slice(0, 20)) console.error(`  ${unit.h}\t${unit.text.slice(0, 90)}`);
    process.exit(1);
  }
  for (const unit of units) {
    const source = unit.kind === "text" ? unit.html : unit.text;
    const target = dict.get(unit.h);
    const expected = structure(source);
    const actual = structure(target);
    if (expected !== actual) {
      console.error(`\n${lang}/${unit.h}: structure HTML différente`);
      console.error(`  attendu : ${expected || "(texte brut)"}`);
      console.error(`  traduit : ${actual || "(texte brut)"}`);
      process.exit(1);
    }
  }
  output[lang] = Object.fromEntries([...dict.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
}

const lines = [
  "/* Fichier généré par tools/build-i18n.mjs — ne pas modifier à la main.",
  "   Source : i18n/en/*.tsv et i18n/ar/*.tsv, clés = hash des textes français. */",
  "window.ATLAS_I18N = {",
];
for (const lang of LANGS) {
  lines.push(`  ${lang}: {`);
  for (const [hash, value] of Object.entries(output[lang])) {
    lines.push(`    ${JSON.stringify(hash)}: ${JSON.stringify(value)},`);
  }
  lines.push(`  }${lang === LANGS[LANGS.length - 1] ? "" : ","}`);
}
lines.push("};", "");

const target = path.join(ROOT, "i18n-site-data.js");
const content = lines.join("\n");
const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;

if (process.argv.includes("--check")) {
  if (current !== content) {
    console.error("i18n-site-data.js est périmé : lancez `node tools/build-i18n.mjs`.");
    process.exit(1);
  }
  console.log(`i18n à jour : ${units.length} textes, ${LANGS.join(" + ")}.`);
} else {
  fs.writeFileSync(target, content, "utf8");
  console.log(`i18n-site-data.js écrit : ${units.length} textes, ${LANGS.join(" + ")}.`);
}
