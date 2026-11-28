---
id: OPS-71
title: "Vignettes dessinées sur le fond « Route » (cycling-style)"
status: done
size: "S"
done: 2026-11-28
---

## Livré

Dans le dépôt, le 27 novembre 2026 : les vignettes étaient dessinées sur VersaTiles `colorful` v7.0.1
(copie du 20 octobre, `OPS-50`), alors que depuis `WEB-177` le fond par défaut des cartes est « Route »
(`@glandais/cycling-style`) et que « Plan » n'est plus proposé — les vignettes ne ressemblaient plus aux
cartes. `data/tileserver/styles/cycling-road.json` et `cycling-road-dark.json` sont les `dist/style-road*.json`
de cycling-style 1.0.1, servis sous les ids `cycling-road-v1` et `cycling-road-dark-v1`
(`MapThumbnailRenderer`, `VERSION` 2) ; les anciens `colorful-v7` sont restés servis, sur leurs anciens
fichiers, pour le backend précédent pendant le déploiement. Rendu vérifié sur un tileserver-gl v5.7.0
jetable (Paris, z8, z11 et z14, clair et sombre, sprite double `base` + `cyclo`, aucun avertissement). Le
parc existant a été redessiné par le rattrapage de `API-223`. Procédure : « Thumbnail basemaps (shared
tileserver) » dans [`OPERATIONS.md`](../../OPERATIONS.md#thumbnail-basemaps-shared-tileserver).

En exploitation, du 27 au 28 novembre 2026 : la pile partagée déployée d'abord (tileserver redémarré de
force), puis staging et prod (V94 passée le 27 vers 22 h 10 et 22 h 25 UTC). Le rattrapage a fini le
28 vers 12 h 30 UTC : 593 entités redessinées en staging, 4 427 en prod, aucune abandonnée ni en
attente. Restent sur l'ancien dessin (version nulle) celles des équipes supprimées (223 et 3 862),
que le rattrapage écarte exprès : personne ne les voit. Ensuite `colorful-v7`, `colorful-dark-v7` et
leurs fichiers ont quitté `data/tileserver`, la pile partagée a été redéployée, et
`data/cache/tileserver_8080/styles/colorful*-v7` a été supprimé dans chaque environnement (étape 5
de la procédure). À ne pas défaire : un changement de style prend toujours de nouveaux ids, et
`MapThumbnailRenderer.VERSION` monte avec lui (cache du backend indexé par l'URL, rattrapage).
