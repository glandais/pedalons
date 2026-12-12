---
id: MOB-62
title: "Profil refondu (`MOB-48`, `WEB-57`) : finitions"
status: done
size: "S"
group: "Couverture e2e Patrol — ce que les tests ne couvrent pas encore"
e2e: mobile:green
recette: none
done: 2026-12-12
---

## Livré

Le 12 décembre 2026 : la bascule d'une puce de canal est exercée par `notification_settings_test.dart` — la pile e2e
déclare `EMAIL` (`PEDALONS_NOTIFICATIONS_EMAIL_ENABLED=true` dans `.env.e2e`) ; le test touche la puce E-mail d'un type
et vérifie l'écriture, vert sur le Pixel 6a. `Moderation.goBack()`, sans appelant, est retiré, et les clés de traduction
sans appel (`profile.security`, `profile.community`, `profile.passkeys.enabled` / `notConfigured` / `replace`,
`notifications.preferences.inAppAlwaysOn`) sont retirées de `fr.json` et `en.json` ; suite mobile verte.

La répétition tranchée le même jour : la ligne « Mon compte » des réglages est retirée (avec sa clé `accountRow` et sa
ligne d'état `profile.status.account`) ; la carte d'identité, en tête du profil, est la seule entrée vers « Mon compte »,
comme la carte de l'identifiant Apple dans les Réglages d'iOS. Test : `profile_overview_test.dart` ; la page d'aide
« Données et compte » dit comment y entrer dans l'app. La recette sur appareil du profil refondu reste portée par `MOB-15`.
