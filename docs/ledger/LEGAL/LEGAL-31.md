---
id: LEGAL-31
title: "Politique de confidentialité : applications déclarées, scopes, connexion par le domaine principal"
status: open
size: "S"
group: "Authentification : socle OIDC, clients déclarés, scopes, domaines d'équipe (plan du 2026-12-12)"
kind: code
priority: P3
e2e: none
verified: 2026-12-13
---

## Reste à faire

`LEGAL-31` **Politique de confidentialité : applications déclarées, scopes, connexion par le domaine principal** — la part du **lot 2** est écrite (13 décembre 2026, voir « Livré »). Reste, avec le [plan du 2026-12-12](../../plans/2026-12-12-authentification-oidc.md) : **lot 4**, une application ne reçoit que les scopes consentis et le consentement est mémorisé (§1 « Données de compte », §4 « Applications externes », §6 des deux langues) ; **lot 3**, sur un domaine d'équipe la connexion passe par le domaine principal (cookies, §6). Relire les deux textes du lot 2 avant la mise en production ; l'app embarque les textes légaux, un changement n'y apparaît qu'avec sa build suivante.

## Livré

`LEGAL-31` **Part du lot 2** (13 décembre 2026, texte seul) : `privacy/privacy-policy.fr.md` et `.en.md` (dernière mise à jour du 13 décembre 2026) : §1, « Applications que vous déclarez » (nom, identifiant, adresses de retour, dates ; nom et identifiant montrés aux personnes qui autorisent, jamais le nom du déclarant, que l'administration de la plateforme voit) ; §4, une application externe n'est autorisable que si une personne inscrite l'a déclarée, la page d'autorisation montre le nom et l'identifiant enregistrés et l'adresse de retour enregistrée ; §6, durée de conservation des applications déclarées (jusqu'à suppression par la personne, par l'administration ou du compte ; la suppression coupe aussitôt les accès) et « nom enregistré pour l'application » ; §7, les applications déclarées figurent dans l'export. **Conditions d'utilisation** (`privacy/terms-of-service.fr.md` et `.en.md`, même date) : deux phrases à la section 4, sans case à cocher : la personne qui déclare une application répond de ce qu'elle fait des données et respecte la politique ; l'administration peut la supprimer, ce qui coupe aussitôt ses accès.
