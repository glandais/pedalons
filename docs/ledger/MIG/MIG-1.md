---
id: MIG-1
title: "Passage réel"
status: done
done: 2026-12-08
group: "Mise en production"
e2e: none
recette: prod:done
---

## Livré

`MIG-1` **Passage réel : première bascule en production, l'équipe `gaby`** (8 décembre 2026, contrat
inchangé) — dernière migration `SUCCEEDED` le 8 décembre à 18 h 26 UTC (la cinquième, sans
avertissement, 216 lignes dans `biketeam_migration_map`), puis « Basculer vers Pédalons » sur
biketeam (`MIG-16`). Vérifié le même jour : `prendslaroue.fr/gaby`, `/rides` et `/trips` répondent
302 vers `pedalons.fr/equipes/gaby`, `/maps` vers ses parcours, `/api/teams/gaby` répond 410
`TEAM_MIGRATED` ; les 4 sorties, 8 voyages et 106 parcours redirigent chacun vers leur propre page
(404 en anonyme pour presque tous : l'équipe est privée, c'est attendu). Pas de test propre, c'est
une étape d'exploitation.

**Les autres équipes ne sont pas basculées**, et l'entrée est close sans les attendre (décision du
propriétaire, 8 décembre 2026) : la bascule est un bouton que l'admin de chaque équipe actionne sur
biketeam quand il le décide, après une dernière migration. Au 8 décembre, `n-peloton` (34
migrations, la dernière le jour même), `kergravoul`, `numa_benamer`, `hibroute` et `tomacla` (une
chacune) ont toutes migré sans échec et répondent encore 200 sur biketeam. À la bascule d'une équipe
qui a un domaine personnalisé chez biketeam, vérifier sa redirection : elle se règle au proxy, au cas
par cas (plan §13, décision 11) ; rien n'a été vérifié de ce côté à ce jour. Le passage des 302 en 301 est `MIG-2`.

`MIG-1` **Mise en production : secrets posés et essais faits** (11 au 15 octobre 2026, contrat inchangé) — Constaté à la relecture du 16 octobre 2026 (production sur `ac130fc5`). La migration en direct est
configurée des deux côtés en production : les variables `PEDALONS_BIKETEAM_*` (export depuis
`https://www.prendslaroue.fr`, secrets partagés) et `PEDALONS_MIGRATION_BIKETEAM_TEAM_ID` sont posées
sur `pedalons-prod_backend`, et le biketeam de production a déclenché ses jobs vers
`https://www.pedalons.fr`, ce qui suppose ses secrets posés aussi. Staging avait été exercé le
27 septembre 2026 (`ab`, `n-peloton`, `migration-test1`, dont une bascule réelle de
`migration-test1`). En production, six essais (`dryRun`) ont réussi (`SUCCEEDED` dans
`biketeam_migrations`) : `gaby` le 11 octobre, `n-peloton` les 11, 13, 14 et 15 octobre, dont un
`reset` le 15 ; `biketeam_migration_map` compte 216 lignes pour `gaby` et 7 195 pour `n-peloton`. Un
essai migre réellement dans Pédalons, sans bascule (plan §0) : les deux équipes existent donc en
production pendant que biketeam reste la source. Pas de test propre, c'est une étape
d'exploitation ; le code qu'elle exerce est couvert par `BiketeamLiveMigrationTest` et par la suite
e2e de la migration. La suite, le passage réel, est ci-dessus.
