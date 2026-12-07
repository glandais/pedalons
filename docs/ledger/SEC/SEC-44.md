---
id: SEC-44
title: "Une entrée pré-authentification n'est pas bornée en mémoire avant validation"
status: done
e2e: none
recette: none
done: 2026-12-07
---

## Livré

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-44` | 2 | Nov. V1 | À valider | Une entrée pré-authentification n'est pas bornée en mémoire avant validation |

`quarkus.http.limits.max-body-size` et `max-form-attribute-size` valaient 100 Mo, la taille qu'il faut
aux envois de fichiers des membres. Tout corps JSON avait la même borne, et `@Size` ne voit un champ
qu'une fois le corps entier en mémoire, où il pèse bien plus que ses octets (environ 17 fois pour le
corps non typé d'une passkey, d'après l'audit). Une requête pouvait donc remplir le tas que partagent
tous les domaines : sans compte sur les endpoints publics, ou avec un compte, gratuit à créer.

Correctif, sans changement de contrat. `RequestBodyLimitFilter` abaisse la borne de ce qui est lu en
mémoire, avec ou sans `Content-Length` ; au-delà, la lecture s'arrête et la réponse est un 413 :

- **128 Ko** pour un appelant sans jeton valide, JSON comme formulaire, et pour `/api/auth/` même avec
  un jeton ;
- **8 Mo** pour tout autre corps qui n'est pas multipart. `max-form-attribute-size` passe à la même
  valeur pour la partie JSON d'un envoi multipart (créer ou modifier un parcours).

Un fichier envoyé garde la borne de 100 Mo : il va sur le disque, pas en mémoire.

Tests dans `RequestBodyLimitFilterTest`.

À ne pas défaire :

- Le filtre passe **après** l'authentification de Quarkus : un en-tête `Authorization` inventé ne
  lève pas la borne. Il passe aussi après la borne générale de Quarkus, qui l'écraserait sinon pour un
  corps envoyé en `chunked`.
- Il abaisse la borne du lecteur et ne refuse rien lui-même. Un endpoint protégé répond donc toujours
  401 à un gros envoi sans jeton, et c'est sur ce 401 que les clients renouvellent leur jeton.
- Un futur endpoint public qui prendrait un gros corps se heurtera à cette borne : c'est voulu.
- Les 8 Mo suivent le plus gros JSON légitime, un parcours de `GpxLimits.MAX_PLANNER_POINTS` points
  (environ 5,5 Mo). `MAX_JSON_BODY_BYTES` et `max-form-attribute-size` changent ensemble.
- Pas de `maxTokenCount` dans `PedalonsJsonFactoryConfig` : la même fabrique lit les réponses des
  services tiers (altitudes, générateur, migration), bien plus longues que nos requêtes.
