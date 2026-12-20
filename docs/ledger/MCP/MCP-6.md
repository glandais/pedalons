---
id: MCP-6
title: "Outils MCP existants : lectures trop lourdes, modification qui efface, descriptions fausses, aucun lien"
status: open
size: "M"
group: "Serveur MCP (plan du 2026-12-20)"
kind: code
priority: P1
verified: 2026-12-20
---

## Reste à faire

`MCP-6` Audit du 2026-12-20 (41 outils comparés au site et à l'app, dix lectures essayées en production). Sept défauts :

1. `get_trip` refuse un long voyage : 215 938 caractères pour 43 étapes, la limite est de 60 000 (`MCP_MAX_RESULT_CHARS`) ; des voyages de 10 à 19 étapes dépassent aussi. Le message conseille `size`, que l'outil n'a pas.
2. `update_ride` et `update_trip` effacent ce que l'assistant omet : la lecture rend `startPlace.id`, l'écriture attend `startPlaceId`. Lieu vidé, inscrits prévenus. Même piège pour l'arrivée, `leaderId`, `publishAt`.
3. `list_teams` dit « les équipes de la personne » et rend aussi les équipes publiques.
4. `list_my_participations` commence par les plus anciennes ; la skill `ma-semaine` ne donne pas de `from`.
5. Les listes portent les vignettes, `crs`, logos et permissions inutiles ; `list_publications` accepte `size=50` et refuse sa réponse (121 624 caractères).
6. Les schémas d'entrée pèsent 160 000 caractères, dont 72 % pour les six outils `create_*` / `update_*` (détail de `media.assets`).
7. Aucune réponse ne porte l'adresse de la page sur le site.

**Conception.** Sur une modification, le serveur relit le contenu (`carry` dans `mcp/tools.yaml`) et complète ce que l'appel omet : les fichiers joints, les lieux, le capitaine, la vitesse, le parcours, l'heure d'un groupe, la publication programmée, la version. Omis veut dire inchangé, `null` veut dire effacé. `media.assets` sort alors des schémas d'entrée et des lectures.
