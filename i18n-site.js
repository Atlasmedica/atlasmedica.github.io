/* ===== ATLASMEDICA - site trilingue (fr / en / ar) =====
   Traduit la page au chargement, sans dupliquer le HTML.
   Les textes traduits sont dans `i18n-site-data.js` (généré depuis i18n/*.tsv).
   La clé d'un texte est un hash stable de son contenu + de sa structure inline. */
(function () {
  "use strict";

  var STORAGE_KEY = "atlas_site_lang";
  var LANGS = ["fr", "en", "ar"];
  var INLINE = new Set([
    "a", "abbr", "b", "br", "cite", "code", "em", "i", "kbd", "mark",
    "q", "s", "small", "span", "strong", "sub", "sup", "time", "u", "wbr"
  ]);
  var SKIP_SUBTREE = new Set(["script", "style", "noscript", "svg", "canvas", "template"]);
  var TEXT_TAGS = new Set([
    "a", "abbr", "b", "button", "cite", "dd", "dt", "em", "figcaption", "h1", "h2", "h3",
    "h4", "h5", "h6", "i", "label", "legend", "li", "option", "p", "q", "small", "span",
    "strong", "summary", "td", "th", "time"
  ]);
  var ATTRS = ["alt", "aria-label", "title", "placeholder", "data-caption"];
  var DATA = (window.ATLAS_I18N && typeof window.ATLAS_I18N === "object") ? window.ATLAS_I18N : { en: {}, ar: {} };

  var STRINGS = {
    en: {
      "Ouvrir le menu": "Open menu",
      "Fermer le menu": "Close menu",
      "Langue du site": "Site language",
      "Bonjour ATLASMEDICA, je souhaite des informations sur vos offres.": "Hello ATLASMEDICA, I would like information about your offers.",
      "Envoi en cours…": "Sending…",
      "✓ Message envoyé !": "✓ Message sent!",
      "✗ Échec. Réessayez.": "✗ Failed. Please try again.",
      "Erreur serveur": "Server error"
    },
    ar: {
      "Ouvrir le menu": "فتح القائمة",
      "Fermer le menu": "إغلاق القائمة",
      "Langue du site": "لغة الموقع",
      "Bonjour ATLASMEDICA, je souhaite des informations sur vos offres.": "مرحبًا ATLASMEDICA، أريد معلومات عن عروضكم.",
      "Envoi en cours…": "جارٍ الإرسال…",
      "✓ Message envoyé !": "✓ تم إرسال الرسالة!",
      "✗ Échec. Réessayez.": "✗ فشل الإرسال. حاول مرة أخرى.",
      "Erreur serveur": "خطأ في الخادم"
    }
  };

  var current = "fr";
  var textOriginals = new WeakMap();
  var attrOriginals = new Map();
  var metaOriginals = new Map();
  var titleOriginal = null;

  function normalize(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }
  function hasLetter(text) {
    return /\p{L}/u.test(text);
  }
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }
  function unitHash(kind, text, skel) {
    return fnv1a(kind + "\u0000" + text + "\u0000" + skel);
  }
  function skeleton(el) {
    var parts = [];
    el.querySelectorAll("*").forEach(function (child) {
      if (SKIP_SUBTREE.has(child.tagName.toLowerCase())) return;
      if (child.closest("svg")) return;
      var cls = (child.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).join(".");
      parts.push(cls ? child.tagName.toLowerCase() + "." + cls : child.tagName.toLowerCase());
    });
    return parts.join(",");
  }
  function isExcluded(el) {
    return !!(el.closest(".no-i18n") || el.closest(".logo") || el.closest("svg"));
  }

  function collectTextUnits() {
    var units = [];
    var walk = function (el) {
      if (el.nodeType !== 1) return;
      var tag = el.tagName.toLowerCase();
      if (SKIP_SUBTREE.has(tag)) return;
      if (isExcluded(el)) return;
      if (tag !== "html" && tag !== "body" && !el.classList.contains("window-bar")) {
        var text = normalize(el.textContent);
        if (text && hasLetter(text)) {
          var directText = normalize(Array.prototype.filter.call(el.childNodes, function (n) {
            return n.nodeType === 3;
          }).map(function (n) { return n.textContent; }).join(" "));
          var inlineOnly = Array.prototype.every.call(el.children, function (c) {
            return INLINE.has(c.tagName.toLowerCase());
          });
          var hasMedia = !!el.querySelector("img, picture, video, iframe, canvas, svg, input, select, textarea");
          var eligible = inlineOnly && !hasMedia && (TEXT_TAGS.has(tag) || hasLetter(directText));
          if (eligible) {
            units.push({ el: el, hash: unitHash("text", text, skeleton(el)) });
            return;
          }
        }
      }
      Array.prototype.forEach.call(el.children, walk);
    };
    walk(document.body);
    return units;
  }

  function collectAttrUnits() {
    var units = [];
    document.body.querySelectorAll("[alt], [aria-label], [title], [placeholder], [data-caption]").forEach(function (el) {
      if (isExcluded(el)) return;
      ATTRS.forEach(function (attr) {
        var value = normalize(el.getAttribute(attr));
        if (!value || !hasLetter(value)) return;
        units.push({ el: el, attr: attr, hash: unitHash("attr:" + attr, value, ""), value: value });
      });
    });
    return units;
  }

  function collectMetaUnits() {
    var units = [];
    var title = normalize(document.title);
    if (title && hasLetter(title)) units.push({ kind: "title", hash: unitHash("title", title, ""), value: title });
    document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach(function (meta) {
      var content = normalize(meta.getAttribute("content"));
      if (!content || !hasLetter(content)) return;
      var key = meta.getAttribute("name") || meta.getAttribute("property");
      units.push({ el: meta, kind: "meta:" + key, hash: unitHash("meta:" + key, content, ""), value: content });
    });
    return units;
  }

  function restore() {
    // Restore text units from the originals captured on the first translation.
    document.querySelectorAll("*").forEach(function (el) {
      if (textOriginals.has(el)) el.innerHTML = textOriginals.get(el);
    });
    // Restore attributes captured on persistent elements.
    attrOriginals.forEach(function (map, el) {
      map.forEach(function (value, attr) { el.setAttribute(attr, value); });
    });
    metaOriginals.forEach(function (value, el) {
      if (el.tagName.toLowerCase() === "title") el.textContent = value;
      else el.setAttribute("content", value);
    });
    if (titleOriginal !== null) document.title = titleOriginal;
  }

  function translate(lang) {
    var dict = DATA[lang];
    if (!dict) return;
    var units = collectTextUnits();
    units.forEach(function (unit) {
      var value = dict[unit.hash];
      if (value === undefined) return;
      if (!textOriginals.has(unit.el)) textOriginals.set(unit.el, unit.el.innerHTML);
      unit.el.innerHTML = value;
    });
    // Attributes are collected after the innerHTML replacements so links and
    // images recreated by the translation keep their translated labels.
    collectAttrUnits().forEach(function (unit) {
      var value = dict[unit.hash];
      if (value === undefined) return;
      var map = attrOriginals.get(unit.el);
      if (!map) { map = new Map(); attrOriginals.set(unit.el, map); }
      if (!map.has(unit.attr)) map.set(unit.attr, unit.value);
      unit.el.setAttribute(unit.attr, value);
    });
    collectMetaUnits().forEach(function (unit) {
      var value = dict[unit.hash];
      if (value === undefined) return;
      if (unit.kind === "title") {
        if (titleOriginal === null) titleOriginal = document.title;
        document.title = value;
      } else {
        if (!metaOriginals.has(unit.el)) metaOriginals.set(unit.el, unit.el.getAttribute("content"));
        unit.el.setAttribute("content", value);
      }
    });
  }

  function stringsFor(lang) {
    return STRINGS[lang] || {};
  }

  window.siteT = function (fr) {
    var table = stringsFor(current);
    return table[fr] || fr;
  };
  window.atlasSiteLang = function () { return current; };

  function syncSwitcher(lang) {
    document.querySelectorAll("[data-lang]").forEach(function (button) {
      var active = button.getAttribute("data-lang") === lang;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    var group = document.querySelector(".lang-switch");
    if (group) group.setAttribute("aria-label", (STRINGS[lang] || {})["Langue du site"] || "Langue du site");
  }

  function apply(lang, persist) {
    var value = LANGS.indexOf(lang) === -1 ? "fr" : lang;
    if (value === current && !persist) return;
    if (document.body) restore();
    current = value;
    document.documentElement.lang = value;
    document.documentElement.dir = value === "ar" ? "rtl" : "ltr";
    if (value !== "fr" && document.body) translate(value);
    syncSwitcher(value);
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, value); } catch (e) { /* stockage indisponible */ }
      try {
        var url = new URL(window.location.href);
        if (value === "fr") url.searchParams.delete("lang");
        else url.searchParams.set("lang", value);
        window.history.replaceState(null, "", url.toString());
      } catch (e) { /* URL non modifiable */ }
    }
    window.dispatchEvent(new CustomEvent("atlas:lang", { detail: { lang: value } }));
  }

  function initialLang() {
    var param = null;
    try { param = new URL(window.location.href).searchParams.get("lang"); } catch (e) { /* ignore */ }
    if (param && LANGS.indexOf(param) !== -1) return param;
    var stored = null;
    try { stored = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    if (stored && LANGS.indexOf(stored) !== -1) return stored;
    return "fr";
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-lang]");
    if (!button) return;
    event.preventDefault();
    apply(button.getAttribute("data-lang"), true);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { apply(initialLang(), false); });
  } else {
    apply(initialLang(), false);
  }
})();
