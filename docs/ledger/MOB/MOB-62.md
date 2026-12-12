---
id: MOB-62
title: "Profil refondu (`MOB-48`, `WEB-57`) : finitions"
status: open
size: "S"
group: "Couverture e2e Patrol — ce que les tests ne couvrent pas encore"
kind: decision
priority: P3
e2e: mobile:green
recette: none
verified: 2026-12-12
---

## Reste à faire

`MOB-62` **Profil refondu (`MOB-48`, `WEB-57`) : finitions** — à trancher : la ligne d'état de Mon compte (« Photo, nom
affiché, suppression du compte ») et la carte d'identité (« Photo, nom et compte ») se répètent un peu. La recette sur
appareil du profil refondu est portée par `MOB-15`.

## Livré

Le 12 décembre 2026 : la bascule d'une puce de canal est exercée par `notification_settings_test.dart` — la pile e2e
déclare `EMAIL` (`PEDALONS_NOTIFICATIONS_EMAIL_ENABLED=true` dans `.env.e2e`) ; le test touche la puce E-mail d'un type
et vérifie l'écriture, vert sur le Pixel 6a. `Moderation.goBack()`, sans appelant, est retiré, et les clés de traduction
sans appel (`profile.security`, `profile.community`, `profile.passkeys.enabled` / `notConfigured` / `replace`,
`notifications.preferences.inAppAlwaysOn`) sont retirées de `fr.json` et `en.json` ; suite mobile verte.
