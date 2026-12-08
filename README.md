# AXENDIA IA START — déploiement v1

Projet **distinct** de VAINQUEUR IA (aucun fichier de VAINQUEUR IA n'est utilisé ni modifié).

## État au 7 décembre 2026

| Élément | État |
|---|---|
| `manifest.json` (nom, `#0B3A26`, icônes 192/512 any + maskable) | Fait, vérifié : Chrome ne signale **aucune** erreur d'installabilité |
| `sw.js` (hors ligne, réseau d'abord pour la page, cache pour le reste) | Fait, vérifié : actif, mise en cache, ouverture **hors ligne** de `#/accueil` et `#shop=…` |
| Icônes PNG (« AX » or sur vert) | Faites |
| Injection dans le HTML v1 | Faite (seules des balises ajoutées, logique inchangée) |
| Lien (GitHub Pages, organisation `axendia`, dépôt `axendia.github.io`) | **En ligne** : https://axendia.github.io/ — 6/6 vérifications réussies sur ce lien (Chrome sans écran, PC) |
| QR code d'accès | `livrables/qr-acces.png` et `livrables/affiche-acces.png` — **scan sur téléphone à faire** |
| Lien définitif | Lien retenu : https://axendia.github.io/ — ne plus le changer après la formation |
| Tests sur vrais téléphones Android | À faire (voir `RAPPORT_TESTS_TELEPHONES.md`) |

## Hébergement retenu : GitHub Pages

GitHub Pages publie **uniquement le dossier `docs/`** (Settings → Pages → Branch `main`, dossier `/docs`) :

```
docs/index.html      ← produit par tools/inject-pwa.mjs à partir du fichier v1
docs/manifest.json
docs/sw.js
docs/icons/
docs/.nojekyll
```
`tools/`, `README.md` et le rapport restent dans le dépôt (code source) mais ne font pas partie du site.

Attention : toutes les pages GitHub d'un même compte partagent la même origine (`https://<compte>.github.io`), donc le même localStorage. Si VAINQUEUR IA est aussi publiée sur Pages avec ce compte, vérifier que les clés localStorage des deux applications ne se chevauchent pas.

## Versions

| Version | Date | Contenu | Source |
|---|---|---|---|
| 1.0 | 7/12/2026 | Application de départ + installation et hors ligne | `src/AXENDIA_IA_START_v1.html` |
| 1.1 | 7/12/2026 | Invitation à installer + bouton permanent en bas de page (dans `tools/inject-pwa.mjs`) | — |
| 1.2 | 8/12/2026 | Module « Mes 4 essentiels » (prix grille du 17/11/2026, accroches, statuts, messages, vidéo 15 s + prompteur), vérificateur d'allégations interdites, rappel de rachat à 30 jours | `src/AXENDIA_IA_START_v1.2.html` |

Tests : `node tools/test-pwa.mjs <url>` (installation, hors ligne) et `node tools/test-v12.mjs <url>` (fonctions v1.2).

## Étapes

1. `node tools/inject-pwa.mjs src/AXENDIA_IA_START_v1.2.html` → crée `index.html` (ajoute seulement des balises dans `<head>` et l'enregistrement du service worker avant `</body>` ; la logique de l'app n'est pas touchée).
2. Test local : `node tools/serve.mjs 8765` puis, dans un autre terminal, `node tools/test-pwa.mjs`.
3. Préproduction (gratuit, après accord) — au choix :
   - **Netlify** : glisser le dossier sur app.netlify.com/drop → lien `https://<nom>.netlify.app`.
   - **Cloudflare Pages** : « Upload assets » → `https://<nom>.pages.dev`.
   - **GitHub Pages** : dépôt public, Settings → Pages → `https://<compte>.github.io/<dépôt>/`.
4. Tests sur téléphones Android avec le lien de préproduction.
5. Après validation : lien définitif + QR code.

## Points d'attention

- **Le lien définitif doit être choisi avant samedi et ne plus changer.** Les données (localStorage) et les liens de boutique `#shop=…` sont liés à l'adresse exacte du site : changer d'adresse après la formation ferait « disparaître » les données des participants et casserait leurs liens de boutique.
- À chaque nouvelle mise en ligne, changer `VERSION` dans `sw.js` pour que les téléphones reçoivent la mise à jour.
- La page est servie « réseau d'abord » (attente max. 4 s) : un correctif publié arrive dès que le téléphone a du réseau.
- Le service worker n'intercepte jamais les liens externes (`wa.me`) : l'ouverture de WhatsApp n'est pas affectée.
