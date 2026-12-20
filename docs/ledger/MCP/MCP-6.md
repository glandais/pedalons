---
id: MCP-6
title: "Outils MCP existants : lectures trop lourdes, modification qui efface, descriptions fausses, aucun lien"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: recette
recette: prod:todo
priority: P2
verified: 2026-12-20
---

## Livré

`MCP-6` Audit du 2026-12-20 (41 outils comparés au site et à l'app, dix lectures essayées en production), sept défauts corrigés le jour même dans `mcp/`, sans changement de contrat.

- **Modification qui n'efface plus** (`carry` de `tools.yaml`, `src/tools/carry.ts`). `update_ride`, `update_trip` et `update_post` relisent le contenu avant d'écrire et complètent ce que l'appel omet : lieux, capitaine, vitesse, pratique, places, parcours, heure d'un groupe, `publishAt` d'un brouillon (converti dans le fuseau du contenu), version, fichiers joints. Omis veut dire inchangé, `null` veut dire effacé. Une relecture qui échoue arrête l'écriture. Avant, la lecture rendait `startPlace.id`, l'écriture attendait `startPlaceId`, et un oubli vidait le lieu.
- **`media.assets` sort des schémas d'entrée et des lectures** : le serveur le reporte lui-même. Les schémas et descriptions passent de 159 844 à 61 647 caractères.
- **Lectures allégées** (`defaults.drop`, `pick`) : `get_trip` de 43 étapes passe de 215 938 à environ 40 000 caractères, sous la limite de 60 000. Listes de publications : 35 lignes au plus, une page tient toujours.
- **Lien `webUrl`** sur chaque sortie, voyage, publication, parcours et équipe (`links`, chemins français lus dans `contracts/routes.yaml`), toujours sur l'adresse publique, jamais sur `PEDALONS_API_URL`.
- **Descriptions** : `list_teams` dit qu'il rend aussi des équipes publiques non rejointes ; `list_my_participations` dit qu'il commence par les plus anciennes ; chaque étape d'un voyage a son propre fuseau ; `::asset{id="..."}` dans le texte est une photo, et la retirer la supprime. Les six skills suivent.
- **Réponse trop longue** : `size` n'est conseillé que si l'outil l'a ; une écriture réussie dont la réponse dépasse la limite le dit au lieu de passer pour un échec, qui ferait recommencer.

Tests : `carry.test.ts`, `links.test.ts`, `schema.test.ts`, `write.test.ts`, `invoke.test.ts`, `generateTools.test.ts`.

**À ne pas défaire** : `media.assets` ne s'élague des lectures que parce que `carry` le reporte (remplace la règle de `MCP-3`) ; une écriture réussie ne se rend jamais en erreur.

## Reste à faire

Rien n'est publié (paquet `0.1.1`) ni déployé. À constater sur staging puis en production, contre le vrai backend : `update_ride` sans `startPlaceId` garde le lieu, `null` le vide ; une sortie avec photo garde sa photo ; `update_trip` d'un voyage sur deux fuseaux ne déplace pas ses étapes ; les liens `webUrl` s'ouvrent.
