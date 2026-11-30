---
id: API-21
title: "Pagination par curseur"
status: out
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-21` | **Pagination par curseur** (`cursor` à côté de `page`, `nextCursor` toujours renvoyé, `total` conservé, clé de tri terminée par `id`) dans `BaseRepository.getPage`, `PedalonsQuery` et tous les `…ListResponse` | Non (décidé le 30 novembre 2026) : le coût d'un chantier L pour un défaut que les clients rendent déjà presque invisible | Le défaut d'ordre non total qu'elle visait aussi est corrigé par `API-184` (l'id termine chaque clé, `OffsetPageTotalOrderTest`). Il ne reste que le décalage de l'offset quand la liste change pendant qu'on la lit. L'app dédoublonne chaque liste par `itemKey` (`PagedListNotifier`) : une insertion en tête ne répète rien, seule une suppression au-dessus de la position de lecture fait sauter un élément, et le tirer-pour-rafraîchir le rend. Le site pagine par numéros de page, qu'un curseur ne sait pas atteindre ; son seul défilement infini, les commentaires, est trié du plus ancien au plus récent, donc un ajout ne décale rien. En production le 30 novembre 2026 : 20 équipes, 3 339 entités au plus pour une équipe, environ 132 créées en 30 jours sur toute la plateforme. Garder `total` garde la requête `count`, donc aucun gain de performance. Le tri variable des parcours (`sortBy` × `sortDir` × un `price` nullable) demanderait une requête par clé par critère. À rouvrir si une liste à fort débit d'écriture (fil d'activité en direct), une équipe à plusieurs dizaines de milliers d'éléments ou un défilement infini du plus récent au plus ancien sur le site apparaissent ; les règles retenues alors restent celles ci-dessus : `cursor` et `page` exclusifs (les deux ⇒ 400), `nextCursor` aussi en mode offset pour migrer les clients, `total` toujours calculé pour le pied de liste mobile |
