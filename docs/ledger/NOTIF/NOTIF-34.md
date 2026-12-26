---
id: NOTIF-34
title: "Dire à l'administration d'une équipe combien de membres reçoivent les notifications push"
size: "S"
group: "Évaluation du site par un regard d'administration d'équipe (23 décembre 2026)"
status: done
done: 2026-12-26
e2e: web:green
---

## Livré

`NOTIF-34` **Dire à l'administration d'une équipe combien de membres reçoivent les notifications push** — livré le 26 décembre 2026 sur le site et dans l'app, contrat `23.7.0`, sans migration. Décidé par l'utilisateur le même jour ; maquettes [la page](https://claude.ai/artifact/15625GdFCdmQi2VHmmZQjX#page-joignables).

La confirmation « Annuler la sortie » dit au moins combien de personnes inscrites recevront l'annulation en push, avec un message à copier (`GET …/rides/{rideSlug}/cancellation-reach`) ; la page Membres dit au moins combien de membres reçoivent les push, avec le lien d'aide à copier (`GET /api/teams/{teamSlug}/members/push-reach`). Aide, politique de confidentialité, `backend/SECURITY.md`, fiche produit, `data-safety.md`. Couvert par `RideCancellationReachResourceTest`, `MembersPushReachResourceTest`, `PushReachServiceTest`, `PushReachAgreementTest`, les tests Vitest et Flutter des deux blocs, et `frontend/e2e/push-reach.e2e.ts`.

Les captures d'aide de l'app et le constat en production et sur appareil sont suivis par `MOB-312`.

### Décisions à ne pas défaire

- **D1** Joignable : au moins un appareil enregistré et le push de `RIDE_CANCELLED` non coupé.
- **D2** La sourdine de l'équipe compte sur la page Membres seulement : une annulation arrive à qui a coupé l'équipe.
- **D3** À l'annulation, on compte qui sera prévenu : personnes inscrites, encore membres, groupe pas encore parti, sans la personne qui annule.
- **D4** Page Membres : tous les membres dont le compte existe, y compris soi.
- **D5** Un nombre seulement à partir de 10 personnes, dont au moins 3 joignables et 3 non, **arrondi à la dizaine inférieure** (« au moins ») : il faut donc au moins 13 personnes dont 10 joignables. À l'annulation, aucun nombre dès qu'un groupe avec des personnes inscrites est parti. Appliqué par le serveur ; ces règles sont écrites dans la politique de confidentialité.
- **D6** Jamais qui : ni identifiant, ni raison, ni détail ; rien dans les journaux, aucun historique.
- **D7** Deux appels à part, lus à l'ouverture ; rien dans les DTO existants.
- **D8** `@MemberSessionOnly` ; le premier pour qui peut annuler, le second pour le rôle Administrateur (pas Organisateur).
- **D9** Le nombre n'empêche ni ne retarde l'annulation.
- **D10** Sorties seulement, et seulement la confirmation « Annuler la sortie ».
- **D11** Push non configuré sur le serveur : aucun nombre ni bloc.
- **D12** Le message à copier porte le nom et l'heure de la sortie, sans nombre, nom de personne ni lien.

### Limites connues

- Le nombre rendu peut encore changer quand le compte exact franchit une dizaine : comparer deux lectures peut alors désigner une personne.
- C'est le nombre d'appareils enregistrés : un push coupé dans les réglages du téléphone, ou une app désinstallée depuis peu, compte jusqu'au refus de Firebase.
- Si l'e-mail est un jour activé (`NOTIF-2`), « ne le verront qu'en ouvrant le site ou l'app » devient faux.
- Pas de nombre pour les voyages, ni pour « annuler à la place » depuis Supprimer ou Dépublier, ni par le champ Statut de l'éditeur de l'app.
- Une opposition à ce comptage se traite à la main.
