---
id: SEC-40
title: "La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les…"
status: open
kind: code
priority: P2
e2e: web:todo
recette: browser:todo phone-web:todo prod:todo
verified: 2026-12-09
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-40` | — | Suite de `SEC-31` | Moyenne | La CSP complète du site n'est encore que rapportée (`Content-Security-Policy-Report-Only`) : lire les rapports `[csp-report]` de staging et de prod, puis passer `CSP_MODE=enforce` (procédure dans [`OPERATIONS.md`](../../OPERATIONS.md#content-security-policy)). Avant de basculer, vérifier dans un vrai navigateur sur staging, console ouverte et rapports lus : la carte (chaque fond, relief, mode sombre, tracé GPX), la visionneuse PDF d'une pièce jointe, un post markdown avec images externes, la PWA (installation, service worker, inscription au web push en prod), la connexion par passkey, la connexion et la synchronisation Strava, l'éditeur Tiptap. Durcir aussi la route de rapports (budget par client et dédoublonnage, le budget global de 120 lignes/min peut être épuisé par des rapports forgés) et le cache de dix minutes des hôtes raster (un changement de fournisseur de carte sans redémarrage du frontend reste bloqué jusque-là). Restera ensuite : les réponses non HTML (scripts, worker de carte) ne portent que les quatre directives de `SEC-30`. Taille : S |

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
