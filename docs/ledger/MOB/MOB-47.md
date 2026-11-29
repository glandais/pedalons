---
id: MOB-47
title: "Contact du vendeur : l'échec d'envoi (500) de bout en bout"
status: done
group: "Couverture e2e Patrol — ce que les tests ne couvrent pas encore"
e2e: mobile:green
recette: none
done: 2026-11-29
---

## Livré

`MOB-47` **Contact du vendeur : l'échec d'envoi (500) de bout en bout** — livré le 29 novembre 2026, contrat
inchangé, reste de `MOB-12`. Le test Patrol `mobile/patrol_test/ad_contact_delivery_failed_test.dart`, vert sur
iOS (simulateur) et Android (Pixel 6a) le 29 novembre 2026, fait refuser l'envoi par le relais SMTP de la pile e2e :
le mode chaos de mailpit est activé dans `docker-compose.e2e.yml` (`MP_ENABLE_CHAOS: "true"`) et le test le pilote
par `PUT /api/v1/chaos` (`MailpitClient.refuseAllMail` / `stopRefusingMail`, refus 550 au `MAIL FROM`). La fiche
dit « Le message n'est pas parti », garde le brouillon, propose « Réessayer », rien n'est relayé ; chaos coupé,
« Réessayer » envoie un seul mail, `Reply-To` la personne qui écrit. Côté serveur l'envoi est synchrone
(`AdService.contactAuthor` → `EmailService.send`, 15 s) et tout refus devient `AD_CONTACT_DELIVERY_FAILED`, la
ligne `AdContact` annulée avec la transaction. Remplace la recette manuelle. **À ne pas défaire** : le chaos se
coupe dans un `finally` ; il vaut pour toute la pile quelques secondes, ce test ne tourne donc jamais à côté
d'une autre suite. Le comportement de l'app reste aussi tenu par `ad_detail_page_test.dart`.
