---
id: API-25
title: "`blurHash`"
status: out
group: "Cache, fraîcheur et images — quatre briques indépendantes"
---

## Écarté

| ID | Sujet | Décision | Ce que ça implique |
|---|---|---|---|
| `API-25` | **`blurHash`** : 30 octets par image, calculés à l'envoi, pour montrer un flou pendant le chargement (chantier C.4 du [document d'API archivé](../../plans/archive/2026-07-26-api-v2-livraison-et-suites.md)) | Écarté le 21 décembre 2026 avec le propriétaire | Un fond uni tient la place de l'image : squelette dans l'app, fond gris sur le site, ajouté le même jour aux photos des cartes (`CardImage`), qui n'en avaient pas |

Le gain ne vaut pas le coût. Mesuré en prod le 21 décembre 2026, en anonyme, sur une bonne connexion ;
un réseau mobile lent n'a pas été mesuré.

- **Cartes, l'essentiel des images** (`thumbnailUrl` d'une sortie, d'un voyage, d'un parcours) : aucun
  intérêt. Réduites à 4 × 3 pixels, huit vignettes de parcours ont un écart-type de 4 à 8 sur 255,
  contre 21 à 45 pour huit photos : le même aplat beige-vert pour toutes.
- **Photos** : un effet réel mais bref, 66 à 141 ms de chargement en 640 px (12 lues).
- **Site** : un `blurHash` se décode en JavaScript, donc n'est pas dans le HTML rendu par le serveur,
  là où l'attente se voit le plus.
- **Coût** : migration, calcul à l'envoi, rattrapage (celui d'`API-43` réencode les fichiers, il n'est
  pas réutilisable tel quel), contrat, décodage dans les deux clients. Plutôt M que S.

À rouvrir si les photos deviennent majoritaires dans les listes, ou si l'attente gêne sur réseau
mobile. Se limiter alors aux photos, et poser le champ aussi sur `AssetDto` : les photos des sorties
et des voyages viennent de `media.assets.images`, un simple `thumbnailBlurHash` les manquerait. Un
champ frère est mineur ; faire de `thumbnailUrl` un objet serait une rupture de contrat.
