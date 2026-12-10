# AtlasMedica — site public 2.0

Site statique de présentation d'ATLASMEDICA 2.0 (GitHub Pages) :
<https://atlasmedica.github.io/>

## Contenu

| Fichier | Rôle |
| --- | --- |
| `index.html` | Accueil : les trois volets, le socle commun, le contact |
| `atlasmedica.html` | Volet AtlasMedica 2.0 : parcours, modules, éditions, **documentation Secrétaire**, consoles, tarifs, FAQ |
| `atlasclinic.html` | Volet AtlasClinic (clinique multidisciplinaire) |
| `dialysmed.html` | Volet Dialysemed (suivi de dialyse) |
| `style.css` | Thème sombre bleu/cyan aligné sur l'application (tokens, composants, responsive, sélecteur de langue, RTL) |
| `script.js` | Navigation, apparitions au défilement, compteurs, visionneuse d'images, WhatsApp, formulaire FormSubmit ; libellés dynamiques via `siteT()` |
| `i18n-site.js` | Runtime de traduction côté client (hash des textes, restauration du français, `dir="rtl"`, mémorisation de la langue) |
| `i18n-site-data.js` | Dictionnaires EN et AR générés depuis `i18n/` — ne pas modifier à la main |
| `i18n/` | `units.json` (textes français extraits) et traductions `en/*.tsv`, `ar/*.tsv` |
| `tools/` | `extract-i18n.mjs` (extraction jsdom) et `build-i18n.mjs` (assemblage + contrôle) |
| `tests/` | Tests du site (`node --test tests/*.test.mjs`) |
| `promo.html` | Présentation animée (capture OBS), en français |
| `poster.html` | Affiche verticale, en français |
| `assets/screenshots/` | Captures réelles de l'application 2.0, de `splash.jpg` à `ordonnance.jpg` |

Le site ne décrit que des fonctions réellement présentes dans l'application.
Il n'annonce **ni rendez-vous en ligne ni prise de rendez-vous sur le web** :
le contact se fait par formulaire, e-mail ou WhatsApp.

## Captures d'écran

Les dix images de `assets/screenshots/` proviennent de l'application réelle
(rendu 1600×1000, splash 1280×800). La galerie de la page d'accueil en affiche
huit (grille de 2 colonnes) ; `consultations.jpg` reste disponible dans le
dossier et `mode-clair.jpg` illustre la section « Mode clair ». Elles suivent
le parcours d'une consultation :

1. `splash.jpg` — démarrage
2. `connexion.jpg` — connexion
3. `tableau-de-bord.jpg` — tableau de bord
4. `patients.jpg` — liste des patients et QR
5. `dossier-patient.jpg` — fiche synthétique
6. `rendez-vous.jpg` — planning du jour
7. `consultations.jpg` — historique
8. `consultation.jpg` — dossier clinique
9. `ordonnance.jpg` — prescriptions
10. `mode-clair.jpg` — tableau de bord en thème clair (section « Mode clair »)

Pour les remplacer : capturer la fenêtre de l'application, redimensionner en
1600×1000 (JPEG qualité ~92) et conserver les mêmes noms de fichiers.

## Documentation Secrétaire

La page `atlasmedica.html` documente le poste Secrétaire, installé sur
l'ordinateur de l'accueil :

- **`#secretaire`** — l'appairage : le médecin démarre l'écoute
  (Paramètres → Connexion), un code à 6 chiffres valable 5 minutes s'affiche,
  la secrétaire rejoint le cabinet par le réseau local (détection automatique
  ou adresse IP), le code crée un compte API `assistant`. Aucun identifiant
  MySQL n'est partagé et le poste ne stocke aucune donnée locale.
- **`#secretaire-capabilities`** — le quotidien et les droits : accueil,
  rendez-vous, patients, paiements, messagerie ; consultations, ordonnances,
  certificats, statistiques financières et paramètres sensibles restent
  réservés au médecin. Révocation immédiate depuis le poste médecin.

La source technique de référence est
`atlasmedica-rs/docs/PLAN_SECRETAIRE.md` (dépôt de l'application).

## Site trilingue (français, anglais, arabe)

Les quatre pages principales proposent un sélecteur **FR / EN / ع** dans
l'en-tête. Le choix est mémorisé (`localStorage`, clé `atlas_site_lang`) et
peut être forcé par l'URL (`?lang=en`, `?lang=ar`). L'arabe bascule la page en
`dir="rtl"` ; les noms propres (AtlasMedica, AtlasClinic, Dialysemed, BASE,
EXTRA, FULL OPTION…) restent inchangés.

Fonctionnement :

1. `tools/extract-i18n.mjs` lit les pages avec jsdom et produit
   `i18n/units.json` : chaque texte reçoit un hash FNV-1a stable calculé sur
   le type, le texte normalisé et sa structure inline (balises/classes).
2. Les traductions vivent dans `i18n/en/*.tsv` et `i18n/ar/*.tsv`
   (`hash<TAB>texte`). Une traduction identique au français est autorisée.
3. `tools/build-i18n.mjs` vérifie que chaque texte est traduit, que la
   structure HTML (liens, `span.grad-text`, flèches…) est préservée, puis
   génère `i18n-site-data.js`.
4. Au chargement, `i18n-site.js` recalcule les mêmes hash et remplace le
   contenu. Si une clé manque, le texte français reste affiché : aucune page
   cassée.

Maintenance :

```powershell
npm install                 # jsdom, pour l'extraction uniquement
npm run i18n:extract        # après une modification du contenu français
npm run build:i18n          # régénère i18n-site-data.js
npm test                    # 45 tests, dont la couverture i18n
```

Après `i18n:extract`, `build:i18n` liste les nouveaux hash à traduire dans
`i18n/en/` et `i18n/ar/`. `promo.html` et `poster.html` restent en français :
ce sont des supports visuels, pas des pages de navigation.

## Formulaire de contact

Le formulaire `#contactForm` envoie ses données à **FormSubmit**
(`https://formsubmit.co/ajax/atlasmedica.group@gmail.com`), un relais de
formulaire statique qui accepte les requêtes cross-origin (CORS) : il
fonctionne donc sur GitHub Pages comme sur n'importe quel hébergeur `.dz` ou
`.com`, sans backend.

- Formulaire **activé** (email « Activate Form » validé le 14/11/2026) ; test
  réel depuis la page en ligne : message de succès affiché, aucune erreur console.
- L'adresse et l'endpoint sont définis par la constante `FORM_ENDPOINT` en
  haut de `script.js`.
- Un champ piège `_honey` et `_captcha: false` limitent le spam.
- Sans JavaScript, le formulaire retombe sur un POST classique vers
  `https://formsubmit.co/atlasmedica.group@gmail.com` (attribut `action`).

Pour repasser plus tard sur un script maison (PHP sur un hébergement `.dz`/`.com`,
API), remplacer `FORM_ENDPOINT` par son URL et supprimer l'attribut `action` :
le reste du code ne change pas.

Le lien WhatsApp est construit dans `script.js` (`initWhatsapp`, numéro
`213770871850`) et sert aussi de secours si l'envoi échoue.

## Déploiement

Le dépôt est publié par GitHub Pages depuis la branche `main`, à la racine.

```powershell
git add -A
git commit -m "Site : mise à jour"
git push origin main
```

Le site est actualisé une à une deux minutes après le push.
