---
id: NOTIF-21
title: "Le webhook d'équipe parle au canal avec les phrases de l'e-mail d'une personne inscrite"
status: done
size: "S"
e2e: none
done: 2026-12-22
recette: prod:done
---

## Livré

`NOTIF-21` (16 décembre 2026) : le canal d'équipe recevait les phrases de l'e-mail d'une personne inscrite (« à laquelle vous
participiez »), le nom de l'équipe comme auteur et la date de départ deux fois.

`NotificationTexts.renderForWebhook` lit `<TYPE>.webhook.*` avant les clés communes (ordre :
webhook + `.noEnd`, webhook + `.ABROAD`, webhook + variante `.DATE_TIME`, webhook, puis les clés
communes) ; l'e-mail, le push et la boîte ne changent pas. Textes fr/en sans « vous » ni auteur :
« Nouvelle sortie publiée. », « Nouveau voyage publié, jusqu'au {end}. », « « {subject} » vient
d'être publié. », « La sortie du {date} est annulée. », « Le voyage du {date} est annulé. »,
« Cette sortie a changé : {changes}. ». La date ne figure plus qu'au titre ; la zone, que le titre
ne nomme jamais, revient dans le texte (`.ABROAD`, « (heure de Tokyo) ») quand l'écart avec l'équipe
le demande. Décision : une publication reste annoncée sans auteur (`0ab444d60`). Tests verts le 16 décembre 2026 (les trois classes, 83 tests) :
  `NotificationPhase5UnitTest.webhook_*`, `NotificationPhase5Test.webhook_relaysAnnouncements_inTheFormatOfItsUrl`
et `webhook_writesTheRideInItsZone_namedWhenNotTheTeams` mis à jour, `NotificationTextsTest` (parité
des bundles).

**Vu en production le 2026-12-19**, canal Mattermost de recette : publication d'une sortie et d'un article, date changée,
annulation, chacune avec son texte propre, sans « vous » ni auteur. **À ne pas défaire** : les clés `<TYPE>.webhook.*` passent avant
les clés communes.
