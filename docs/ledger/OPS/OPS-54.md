---
id: OPS-54
title: "Images Docker publiées sur un registry public, construites par la CI (étude)"
status: open
group: "Hôte et chaîne de déploiement"
priority: P3
e2e: none
recette: none
kind: decision
verified: 2026-12-21
---

## Reste à faire

**Décidé le 2026-12-21** (propriétaire) : pas maintenant. L'entrée reste ouverte, à reposer plus tard.

`OPS-54` **Images Docker publiées sur un registry public, construites par la CI (étude)**
— chaque hôte construit aujourd'hui ses propres images (`./build.sh` dans `~/prod`,
`~/staging`), sous un tag par environnement : ce que staging a recetté n'est pas l'artefact
qui part en prod, la restauration doit recompiler, et l'hôte porte JDK, Maven, pnpm et leurs
caches. Proposition, rien de décidé : GHCR public, un workflow `images.yml` qui pousse
`<sha12>` en multi-arch avec attestation de provenance, `scripts/deploy.sh` qui tire et
déploie par digest (repli `--local` sur `build.sh`). Prérequis : une image unique pour tous
les environnements — acquis pour les sourcemaps, servies partout par décision du
16 novembre 2026 (`ISSUE-10`, écartée).
Relu le 19 décembre 2026 : rien de décidé ni d'entamé (pas de `images.yml`, `deploy.sh` exige
toujours l'image locale). Un précédent existe depuis `OPS-77` : `deploy.sh` tire déjà sans
identifiant l'image publique `ghcr.io/glandais/static-map` avant de déployer et attend sa
convergence. Laisse `AUD-1` dehors. Étude, découpage et décisions :
[`2026-10-25-public-registry.md`](../../plans/2026-10-25-public-registry.md). Taille : M (deux à
trois jours).

Relu le 2026-12-20 : toujours rien de décidé ni d'entamé. Aucun workflow `images.yml` dans `.github/workflows/`
(`ci.yml`, `codeql.yml`, `e2e.yml`, `karoo-release.yml`, `mcp-release.yml`, `mobile-release.yml`, `patrol.yml`), et en
production les images applicatives sont toujours locales à l'hôte, taguées `pedalons-backend:pedalons-prod-dbe55dcdf8ef`
(seules les images tierces, dont `ghcr.io/glandais/static-map:1.1.1`, viennent d'un registry). Le plan
`2026-10-25-public-registry.md` existe toujours.
