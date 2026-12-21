---
id: ISSUE-1
title: "Piles web illisibles"
status: done
done: 2026-12-22
---

## Livré

`ISSUE-1` **Piles web illisibles** : l'issue GitHub d'un crash web montre des trames minifiées
(`at O9.updateData (…/map-vendor-gR1rw7Zf.js:890:35390)`), et les `.map` d'un build quittent la
production au déploiement suivant. `node scripts/symbolicate.mjs <n° d'issue>` rend chaque trame avec
son fichier, sa ligne et le code source ; `--commit <sha> < pile` fait de même pour une pile collée.

Le script reconstruit le bundle client au commit de la ligne « Version » (une vingtaine de secondes,
puis en cache dans le répertoire temporaire). Essayé le 22 décembre 2026 sur les issues 27 (tout dans
MapLibre) et 16 (notre code, `RoutesMapView.tsx`) de `pedalons-feedback` : la reconstruction redonne
les mêmes noms de chunks que la production. Tests : `frontend/scripts/symbolicate.test.mjs`.
Le skill `frontend-issues` s'en sert pour trier les issues du site.

À ne pas défaire :

- un chunk n'est utilisé que si son nom, hash de contenu compris, est celui de la pile ; sinon la
  trame reste telle quelle, jamais devinée ;
- la source map que livre une dépendance déjà minifiée est suivie après celle du chunk, sans quoi
  une trame MapLibre s'arrête à `maplibre-gl.mjs` ;
- la version vient d'un client : seul un commit de l'historique d'`origin/develop` est construit.

La symbolisation dans le backend, à la réception, n'est pas faite : une dizaine de crashs web en trois
mois ne la justifie pas. Si le volume augmentait, il faudrait archiver les `.map` à chaque
déploiement et garder l'empreinte calculée sur la pile brute, sinon les signatures déjà connues
rouvriraient des issues.
