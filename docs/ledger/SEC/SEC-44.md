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

`quarkus.http.limits.max-body-size` et `max-form-attribute-size` valent 100 Mo, la taille qu'il faut
aux envois de fichiers des membres. Les endpoints publics (connexion, jeton OAuth, appairage…)
avaient la même borne, et `@Size` ne voit un champ qu'une fois le corps entier en mémoire : quelques
requêtes anonymes simultanées, chacune faite d'une seule longue chaîne, pouvaient remplir le tas que
partagent tous les domaines.

Correctif, sans changement de contrat : `AnonymousBodyLimitFilter` ramène à **128 Ko** le corps lu
pour un appelant sans jeton valide, JSON comme formulaire, avec ou sans `Content-Length`. Au-delà,
la lecture s'arrête et la réponse est un 413. Un membre connecté garde la borne de 100 Mo.

Tests dans `AnonymousBodyLimitFilterTest`.

À ne pas défaire :

- Le filtre passe **après** l'authentification de Quarkus : un en-tête `Authorization` inventé ne
  lève pas la borne. Il passe aussi après la borne générale de Quarkus, qui l'écraserait sinon pour un
  corps envoyé en `chunked`.
- Il abaisse la borne du lecteur et ne refuse rien lui-même. Un endpoint protégé répond donc toujours
  401 à un gros envoi sans jeton, et c'est sur ce 401 que les clients renouvellent leur jeton.
- Un futur endpoint public qui prendrait un gros corps se heurtera à cette borne : c'est voulu.
