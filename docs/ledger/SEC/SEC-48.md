---
id: SEC-48
title: "Un appel facturé à un fournisseur n'avait pas de quota par compte"
status: done
e2e: none
recette: none
done: 2026-12-07
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-48` | — | Nov. V5 | À valider | Un appel facturé à un fournisseur n'avait pas de quota par compte. Calculs d'itinéraire : 300 par compte et par jour depuis `BILL-10` (`pedalons.limits.router-daily-per-user`). Météo des aperçus GPX datés : 20 à venir par compte depuis `API-153`, et depuis `API-154` (7 décembre 2026, contrat `18.2.0`) 50 enregistrements par compte et par jour qui demandent de nouvelles cellules, les sorties étant servies avant les aperçus. Pas de plafond de points de prévision par aperçu : choix du propriétaire (`API-153`) |
