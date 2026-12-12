---
id: SEC-57
title: "Un jeton d'application peut poser le webhook d'équipe, changer un rôle, supprimer l'équipe"
status: done
done: 2026-12-12
size: "S"
group: "Authentification : défauts relevés par l'audit du 2026-12-12"
e2e: none
---

## Livré

`SEC-57` **Un jeton d'application peut poser le webhook d'équipe, changer un rôle, supprimer l'équipe** (12 décembre 2026) — contrat inchangé. `@MemberSessionOnly` posé sur douze opérations de plus, qu'un jeton d'application ou d'appareil (jeton qui porte `sid`) reçoit maintenant en 403 : le webhook d'équipe (lire, poser, retirer, tester — `TeamWebhookResource`), le changement de rôle et le retrait d'un membre (`TeamMemberResource`), l'envoi et l'annulation d'une invitation (`TeamInvitationResource` : une invitation accorde un rôle, `ADMIN` compris, et la relecture a montré qu'elle rouvrait ce que le changement de rôle fermait), la suppression et le changement de slug d'une équipe (`TeamResource`), l'enregistrement et le retrait d'un appareil de notification (`PushDeviceResource`). Le site et l'app, dont les sessions ne portent pas `sid`, ne voient rien ; ni le Karoo ni le Garmin n'appelaient ces opérations. Liste de `backend/SECURITY.md`, README (« API and OAuth ») et politique de confidentialité (§4, les deux langues) complétés. Test : `DelegatedTokenResourceTest`, douze lignes de plus. **À ne pas défaire** : `DELETE …/members/{memberId}` sert aussi à se retirer soi-même et reste refusé ; quitter une équipe par `POST …/members/leave` reste ouvert à une application. Les purges définitives, la lecture d'un export et la liste des passkeys et des appareils sont à trancher avec les scopes (`API-270`). Suite backend verte le 12 décembre 2026 (`./check.sh --backend-tests`).
