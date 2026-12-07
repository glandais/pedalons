---
id: SEC-49
title: "Un quota d'envoi suit le motif compter-puis-insérer (même famille que `SEC-35` et `SEC-39`)"
status: done
e2e: none
recette: none
done: 2026-12-07
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-49` | — | Nov. V6 | Faible | Un quota d'envoi suit le motif compter-puis-insérer (même famille que `SEC-35` et `SEC-39`) |

Le quota était celui des messages envoyés à l'auteur d'une annonce
(`POST /api/teams/{teamSlug}/classifieds/{slug}/contact`, 10 par heure et par membre).
`AdService.contactAuthor` comptait les messages récents puis insérait le nouveau, sans verrou, et
l'e-mail partait avant le commit. Des demandes simultanées d'un même compte ne voyaient pas les
lignes des autres et passaient toutes, aux dépens de la réputation d'envoi du domaine.

Correctif, sans changement de contrat ni migration :

- `AdService.recordContact` verrouille le compte de l'expéditeur
  (`UserRepository.findActiveByIdAndDomainForUpdate`) avant de compter, puis enregistre le message,
  dans une transaction courte.
- L'e-mail part après le commit, donc jamais sous le verrou : `contactAuthor` n'est plus
  `@Transactional`. Si l'envoi échoue, la ligne est supprimée et la réponse reste
  `AD_CONTACT_DELIVERY_FAILED` : l'essai ne compte pas dans le quota.

Tests : `AdContactRateLimitRaceTest` (limite tenue par deux messages simultanés, autre membre non
retenu, envoi en échec hors transaction et non compté) ; `AdContactResourceTest` pour le reste.

À ne pas défaire : le verrou avant le comptage, et l'envoi hors de la transaction. Remettre
`@Transactional` sur `contactAuthor` ferait attendre les demandes d'un même compte, chacune avec sa
connexion à la base, pendant tout l'échange avec le relais SMTP.

Les autres quotas de la même famille sont dans `SEC-55`.
