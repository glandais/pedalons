---
id: LEGAL-31
title: "Politique de confidentialité : applications déclarées, scopes, connexion par le domaine principal"
status: done
done: 2026-12-14
---

## Livré

`LEGAL-31` **Politique de confidentialité : applications déclarées, scopes, connexion par le domaine principal** — trois parts, texte seul.

**Part du lot 2** (13 décembre 2026) : `privacy/privacy-policy.fr.md` et `.en.md` : §1, « Applications que vous déclarez » (nom, identifiant, adresses de retour, dates ; nom et identifiant montrés aux personnes qui autorisent, jamais le nom du déclarant, que l'administration de la plateforme voit) ; §4, une application externe n'est autorisable que si une personne inscrite l'a déclarée, la page d'autorisation montre le nom et l'identifiant enregistrés et l'adresse de retour enregistrée ; §6, durée de conservation des applications déclarées ; §7, les applications déclarées figurent dans l'export. **Conditions d'utilisation** (`privacy/terms-of-service.fr.md` et `.en.md`) : deux phrases à la section 4.

**Part du lot 3** (`API-269`, écrite par le commit du lot 3 sans que l'entrée le dise) : la connexion d'un domaine d'équipe passe par le domaine principal.

**Part du lot 4** (14 décembre 2026, dernière mise à jour du 14 décembre 2026 dans les quatre textes ; la copie `frontend/src/assets/legal/` se refait par `pnpm copy-legal` et l'app embarque les textes à sa build suivante) : §1 « Données d'authentification », nouvel alinéa « Applications que vous autorisez » (l'application, les autorisations données, les dates d'accord et de dernier usage, pour ne pas redemander tant qu'elle ne demande rien de plus) ; §4 « Applications externes que vous autorisez » : la page liste ce que l'application demande, elle ne reçoit que ce qui est accepté et jamais plus que le rôle dans chaque équipe, l'accord est retenu et redemandé seulement pour plus ou toujours pour une application installée sur l'appareil, la liste de ce qu'elle ne peut jamais faire est complétée (clés d'accès et appareils, synchronisation des services GPS, suppression définitive, invitations d'une équipe), le retrait se fait dans « Appareils et services », « Applications autorisées » ; §6 « Accord donné à une application » (jusqu'au retrait, à la déconnexion de tous les appareils ou à la réinitialisation du mot de passe, à un renommage ou à un changement d'adresse de retour, à la suppression de l'application, ou après 12 mois sans usage, `pedalons.oauth.consent-retention-days`) ; §7 l'export comprend les applications autorisées et les accords ; conditions d'utilisation, section 4 : la personne qui déclare une application n'y demande que les autorisations dont elle a besoin. **À ne pas défaire** : les 12 mois du texte et le réglage `365` vont ensemble. La relecture des textes avant la mise en production fait partie de la recette `prod` d'`API-270`.
