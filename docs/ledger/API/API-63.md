---
id: API-63
title: "Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)"
status: open
size: "M"
group: "Extension Karoo : ce que le découpage de novembre 2026 a figé sans le corriger"
kind: recette
priority: P2
e2e: web:green mobile:green
recette: karoo:done ios:done browser:done android:todo garmin:todo
verified: 2026-12-19
---

## Reste à faire

### `API-63` Onboarding d'un Karoo refait de bout en bout (M, backend + web + mobile + Karoo)

Associer un Karoo laisse l'utilisateur sans Hammerhead sans qu'il le sache : l'app mobile ne le
propose jamais, le web le propose trop tard (le Karoo a déjà affiché son second QR), et ce QR mène
au profil sans rien expliquer. Le plan [`2026-10-02-karoo-onboarding.md`](../../plans/archive/2026-10-02-karoo-onboarding.md)
refait le parcours : un seul QR, l'étape Hammerhead enchaînée sur le téléphone après l'autorisation,
un retour d'OAuth paramétré (`returnTo`, contrat `10.4.0`) et un Karoo qui suit `/api/device/me`
au lieu de redemander. Hammerhead y est **obligatoire** (décision du 2 octobre 2026).

**Code livré et en prod, tous les tests automatisés verts.** Backend (`GpsResourceTest`), e2e web
(`flow-device.e2e.ts`) et Patrol (`device_link_test`, `device_hammerhead_test`,
`device_link_signed_out_test`, `device_manual_code_test`) sont verts.

Reste la recette sur un téléphone **Android** : les scénarios 1, 4 et 6 du §4 du plan, depuis l'app.
Le scénario 5 (Garmin, sans étape Hammerhead) se fait avec un Edge, dans la séance d'`API-119`.

## Livré

Recette du 9 décembre 2026 : Karoo 3 (`karoo.1.0.16`) contre la prod (`18.6.2`), iPhone avec l'app
`1.3.4`, Karoo suivi par adb et logcat. Les scénarios du §4 du plan qui touchent au Karoo sont tous
passés :

- **3, compte déjà associé** : le Karoo passe de l'autorisation à l'écran principal. Il fait un seul
  `GET /api/device/me` et n'affiche jamais l'étape ④.
- **6 puis 1, refus puis acceptation chez Hammerhead depuis l'app** : sur un refus, l'app reste sur
  l'étape Hammerhead avec une erreur lisible et le bouton « Associer Hammerhead », et le Karoo reste
  sur ④. Sur une acceptation, iOS propose de rouvrir l'app, qui affiche « Votre Karoo est prêt ».
  Le Karoo passe seul à l'écran principal en moins de 5 s.
- **4, page fermée** : le Karoo reste sur ④ et y revient après une relance forcée. Son QR de secours
  ouvre l'app sur la seule étape Hammerhead, jamais sur le profil. L'association faite, le Karoo passe
  seul à l'écran principal. Une relance sans Hammerhead ramène bien à ④.
- **2, navigateur** : depuis un ordinateur, le retour se fait sur `/karoo?gps_connected=hammerhead`
  avec « Votre Karoo est prêt ». Depuis Safari sur l'iPhone où l'app est installée, ce retour est un
  lien universel : l'app s'ouvre et affiche « prêt ».
- **Hors plan** : un Karoo retiré depuis le profil reçoit un 401 au lancement et revient proprement à
  « Se connecter », sans tentative de rafraîchissement (`API-65`).

Défauts mineurs relevés, sans entrée pour l'instant :

- au lancement, `/me` est lu deux fois à 300 ms d'intervalle, une fois par `MainActivity` et une fois
  par `GpsConnectActivity` ;
- sur ④, l'indicateur de « En attente de Hammerhead… » est petit et décalé à gauche du texte ;
- « Se déconnecter » ne demande aucune confirmation.
