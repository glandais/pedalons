---
id: OPS-35
title: "Publier l'app Garmin sur le Connect IQ Store"
status: done
group: "Catalogues des compteurs : Garmin et Karoo"
e2e: none
done: 2026-12-18
---

## Livré

`OPS-35` **Publier l'app Garmin sur le Connect IQ Store** — l'app est disponible sur le Connect IQ
Store, constaté le 18 décembre 2026 ; page du store :
`https://apps.garmin.com/fr-FR/apps/262ea335-a5b7-4a6a-bb30-fc6f5db9b115`. La 1.0.0 (13 Edge) a été
soumise à la revue le 15 octobre 2026, remplacée en revue par la 1.0.1 (« Prochaines sorties », tag
`garmin.1.0.1`) le 16 octobre, approuvée (constaté le 23 octobre) ; la 1.0.2 (Edge 1060, « Prochaines
sorties » ouvre le détail du parcours, cinq captures 480×800, tag `garmin.1.0.2`) a été soumise et
approuvée le 23 octobre, avec l'image du héros FR/EN ; la 1.0.3 (menus dessinés par l'app, mode
jour/nuit, `API-159`, captures et descriptions refaites, icônes de la boutique embarquée, tag
`garmin.1.0.3`) a été soumise le 14 novembre après essai sur un Edge ; la 1.0.4 porte le tag
`garmin.1.0.4` du 1er décembre. La fiche FR/EN est tirée de `garmin-app/metadata/`. La carte Garmin
de `/applications` (site et app mobile) pointe sur la fiche du store depuis le 23 octobre.

L'entrée a été fermée sans que soient consignés ici l'essai sur un vrai Edge depuis le store ni le
mot aux personnes inscrites à la bêta, que le texte précédent donnait comme restants.

À ne pas défaire : une nouvelle version passe par le skill `garmin-release` et par le formulaire
décrit dans `garmin-app/PUBLISH.md`, avec ses pièges (signature « échouée » au premier dépôt,
migration désactivée, cinq captures au plus). `AUD-26` se voit sur l'appareil sans bloquer ;
`AUD-25` limite l'app à pedalons.fr.
