---
id: SEC-40
title: "La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…"
status: open
kind: code
priority: P2
e2e: web:todo
recette: browser:todo phone-web:todo prod:todo
verified: 2026-12-17
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-40` | — | Suite de `SEC-31` | Moyenne | La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les rapports `[csp-report]` de staging et de prod, puis passer `CSP_MODE=enforce` (procédure dans [`OPERATIONS.md`](../../OPERATIONS.md#content-security-policy)). Avant de basculer, vérifier dans un vrai navigateur sur staging, console ouverte et rapports lus : la carte (chaque fond, relief, mode sombre, tracé GPX), la visionneuse PDF d'une pièce jointe, un post markdown avec images externes, la PWA (installation, service worker, inscription au web push en prod), la connexion par passkey, la connexion et la synchronisation Strava, l'éditeur Tiptap. Restera ensuite : les réponses non HTML (scripts, worker de carte) ne portent que les quatre directives de `SEC-30`. Taille : S |

**Rapports lus le 29 novembre 2026** (Loki, `{stack, service="frontend"} |= "csp-report"`, sept jours) : staging
n'en a aucun ; la production en a douze, aucun d'une vraie page du site — six vers `http://127.0.0.1:8765/…`
(des réponses simulées d'un outil local, `test-meteo` et `parcours/generer`), quatre `script-src-elem` « inline »
dont la source est `sandbox eval code` (une extension) et deux `script-src` sans `blockedURL` sur la même page au
même instant (une injection, pas le site). Le même jour sur staging (`94cf9b9`, Chrome de bureau, console
ouverte), aucun rapport n'est parti en parcourant : les huit fonds de carte (Route, Gravel, IGN, Satellite IGN et
ESRI, OpenStreetMap, SCAN 25, Michelin) avec le terrain 3D, clair et sombre, une sortie à plusieurs groupes et son mode
Météo, un voyage, une étape, l'éditeur Tiptap d'une sortie, le planificateur et la retouche (moteur), une
publication avec images. Restent avant de basculer : la visionneuse PDF, un markdown à images externes, la PWA et
le web push, la passkey, Strava.

**Violation réelle trouvée le 7 décembre 2026** (production, `cc345f2`, Chrome de bureau) : `script-src` / `eval`
depuis `data-vendor`, sur toutes les pages vues (accueil, `/equipes`, une sortie). `src/lib/zodConfig.ts`
(`jitless`, `SEC-31`) était rangé dans le chunk d'entrée, exécuté après le chunk partagé qui construit déjà les
schémas de filtres. `vite.config.ts` le met désormais dans le chunk de Zod (`data-vendor`) : ne pas l'en sortir.
Vérifié sur un build de production local branché sur staging, en anonyme : plus aucune violation sur ces pages ;
aucun test automatique ne le couvre. Avant de basculer, relire les rapports une fois ce correctif déployé.

**Vu le 9 décembre 2026** (pile e2e `d7ad50f`, Chromium) : aucune violation en créant une publication avec un PDF ni en l'ouvrant (il
s'ouvre dans un nouvel onglet). Les images externes en `https:` sont permises par `img-src`. Restent la PWA et le web push, la
passkey, Strava.

**Solution de fond pour un changement de fournisseur de carte**, non commencée : versionner l'URL du style côté
backend (`osm.json?v=<empreinte>`). Le cache des navigateurs serait invalidé avec, et l'ancien hôte n'aurait plus à
rester permis un jour. Elle touche ce que reçoivent l'app et les compteurs GPS.

## Livré

**Le 17 décembre 2026**, les deux durcissements qui précèdent la bascule, sans changement de contrat ni de
`CSP_MODE` :

- **Route `/csp-report`** (`frontend/server/cspReport.js`, `clientAddress.js`) : 20 lignes par minute et par client,
  en plus du plafond global de 120. Les violations identiques, tous clients confondus, font une ligne à la première
  occurrence, puis une ligne de compteur en fin de minute (`repeated`, `clients`). Un minuteur ferme la fenêtre, et
  `server.js` la vide à l'arrêt du processus.
- **Hôtes raster** (`frontend/server/csp.js`) : styles relus toutes les dix secondes au lieu de dix minutes, échec
  compris. Changer de fournisseur ne demande plus de redémarrer le frontend.

Tests Vitest : `cspReport.test.js`, `clientAddress.test.js`, `csp.test.js`.

À ne pas défaire :

- le client est le **deuxième saut depuis la droite** de `X-Forwarded-For`, comme dans `ClientAddress.java` ; `req.ip`
  lit le côté que l'appelant écrit lui-même ;
- ni l'adresse ni la clé du client n'est journalisée : seul un nombre de clients l'est ;
- un client n'est retenu que s'il a coûté une ligne : la mémoire reste bornée par le plafond global, sans éviction à
  contourner ;
- la première répétition paie la ligne de compteur, sinon le plafond de 120 ne serait plus vrai ;
- un hôte sorti d'un style reste permis **24 heures**, durée égale au `max-age` de `MapStyleResource` : les navigateurs
  gardent l'ancien document, qui demande encore l'ancien hôte.
