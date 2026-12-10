#!/usr/bin/env node
/* Extrait les textes français des pages et met à jour i18n/units.json.
   Dépendance de développement : jsdom (`npm install`).

   À lancer après toute modification du contenu français, puis compléter les
   traductions manquantes signalées par `npm run build:i18n`.

   La normalisation et le calcul de hash doivent rester identiques à
   `i18n-site.js` (même découpage inline, même squelette de balises/classes). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = ["index.html", "atlasmedica.html", "atlasclinic.html", "dialysmed.html"];

const INLINE = new Set([
  "a", "abbr", "b", "br", "cite", "code", "em", "i", "kbd", "mark",
  "q", "s", "small", "span", "strong", "sub", "sup", "time", "u", "wbr",
]);
const SKIP_SUBTREE = new Set(["script", "style", "noscript", "svg", "canvas", "template"]);
const SKIP_UNIT = new Set(["html", "body", "head"]);
const TEXT_TAGS = new Set([
  "a", "abbr", "b", "button", "cite", "dd", "dt", "em", "figcaption", "h1", "h2", "h3",
  "h4", "h5", "h6", "i", "label", "legend", "li", "option", "p", "q", "small", "span",
  "strong", "summary", "td", "th", "time",
]);
const ATTRS = ["alt", "aria-label", "title", "placeholder", "data-caption"];

const normalize = (value) => value.replace(/\s+/g, " ").trim();
const hasLetter = (value) => /\p{L}/u.test(value);

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function skeleton(el) {
  const parts = [];
  el.querySelectorAll("*").forEach((child) => {
    if (SKIP_SUBTREE.has(child.tagName.toLowerCase())) return;
    if (child.closest("svg")) return;
    const tag = child.tagName.toLowerCase();
    const cls = (child.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).join(".");
    parts.push(cls ? `${tag}.${cls}` : tag);
  });
  return parts.join(",");
}

const unitHash = (kind, text, skel) => fnv1a(`${kind}\u0000${text}\u0000${skel}`);

function collectPage(file) {
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, file), "utf8"));
  const doc = dom.window.document;
  const units = [];

  const walk = (el) => {
    if (el.nodeType !== 1) return;
    const tag = el.tagName.toLowerCase();
    if (SKIP_SUBTREE.has(tag)) return;
    if (el.closest("svg")) return;
    if (el.classList && (el.classList.contains("no-i18n") || el.closest(".no-i18n"))) return;
    if (el.classList && el.classList.contains("logo")) return;
    if (!SKIP_UNIT.has(tag) && !(el.classList && el.classList.contains("window-bar"))) {
      const text = normalize(el.textContent || "");
      const directText = normalize([...el.childNodes]
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent)
        .join(" "));
      const inlineOnly = [...el.children].every((child) => INLINE.has(child.tagName.toLowerCase()));
      const hasMedia = !!el.querySelector("img, picture, video, iframe, canvas, svg, input, select, textarea");
      if (text && hasLetter(text) && inlineOnly && !hasMedia && (TEXT_TAGS.has(tag) || hasLetter(directText))) {
        units.push({
          h: unitHash("text", text, skeleton(el)),
          kind: "text",
          tag,
          text,
          html: el.innerHTML.replace(/\s+/g, " ").trim(),
        });
        return; // les enfants inline sont couverts par le HTML de cette unité
      }
    }
    [...el.children].forEach(walk);
  };
  walk(doc.body);

  doc.body.querySelectorAll("*").forEach((el) => {
    if (el.closest("svg")) return;
    if (el.classList && (el.classList.contains("no-i18n") || el.closest(".no-i18n"))) return;
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr);
      if (!value) continue;
      const text = normalize(value);
      if (!text || !hasLetter(text)) continue;
      units.push({ h: unitHash("attr:" + attr, text, ""), kind: "attr:" + attr, tag: el.tagName.toLowerCase(), text, html: text });
    }
  });

  const title = normalize(doc.title || "");
  if (title && hasLetter(title)) {
    units.push({ h: unitHash("title", title, ""), kind: "title", tag: "title", text: title, html: title });
  }
  for (const meta of doc.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]')) {
    const content = normalize(meta.getAttribute("content") || "");
    if (!content || !hasLetter(content)) continue;
    const key = meta.getAttribute("name") || meta.getAttribute("property");
    const kind = "meta:" + key;
    units.push({ h: unitHash(kind, content, ""), kind, tag: "meta", text: content, html: content });
  }
  return units;
}

const seen = new Map();
for (const page of PAGES) {
  const units = collectPage(page);
  for (const unit of units) {
    const previous = seen.get(unit.h);
    if (previous && previous.html !== unit.html) {
      console.warn(`collision ${unit.h}: ${JSON.stringify(previous.html)} <> ${JSON.stringify(unit.html)}`);
    }
    seen.set(unit.h, unit);
  }
  console.log(`${page}: ${units.length} unités`);
}

fs.writeFileSync(path.join(ROOT, "i18n", "units.json"), JSON.stringify([...seen.values()], null, 1), "utf8");
console.log(`i18n/units.json : ${seen.size} textes uniques.`);
