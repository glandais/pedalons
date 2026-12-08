---
id: SEC-13
title: "Durcissement des workflows GitHub Actions — permissions minimales posées sur les quatre workflows d'alors…"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`SEC-13` **Les workflows GitHub Actions n'exécutent que des actions épinglées** (audit L11) — les permissions minimales
étaient posées sur tous les workflows ; le 8 décembre 2026, chaque `uses:` de `.github/workflows/` (treize actions,
les cinq workflows) est épinglé sur le SHA complet de son commit, la version en commentaire (`@<sha> # v7.0.1`). Une
étiquette déplacée chez un tiers ne change donc plus ce qui tourne à côté du keystore (`karoo-release.yml`,
`mobile-release.yml`). Les versions sont celles que les étiquettes désignaient ce jour-là : aucun changement de
comportement.

À ne pas défaire : une action ajoutée s'épingle de même, sur un SHA et jamais sur une étiquette. Le suivi
`github-actions` de Dependabot relève le SHA et le commentaire ensemble.
