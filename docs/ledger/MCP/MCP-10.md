---
id: MCP-10
title: "Inscrire le serveur MCP à l'annuaire de connecteurs de Claude (Connectors Directory)"
status: open
size: "S"
group: "Serveur MCP (plan du 2026-12-20)"
priority: P3
kind: decision
verified: 2026-12-21
---

## Reste à faire

**Décidé le 2026-12-21** (propriétaire) : pas maintenant. L'entrée reste ouverte, à reposer plus tard.

`MCP-10` Le serveur MCP de production ne s'ajoute à Claude qu'en collant son adresse : personne ne le trouve dans l'annuaire, et Claude ne lui enverra aucun fichier (`MCP-9`), ce qu'il réserve aux connecteurs de l'annuaire.

**À décider** : inscrire `https://mcp.pedalons.fr/mcp`, ou non. L'inscription rend le connecteur public, sous les [conditions de l'annuaire](https://support.claude.com/en/articles/13145338-anthropic-software-directory-terms) et sa [politique](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy), à lire avant. Une fiche porte une adresse unique ou une liste fixe : les autres instances n'en profitent pas. Le segment d'URL de la fiche est définitif une fois publié.

**Si oui**, depuis le [portail](https://claude.ai/directory/manage) avec un compte Claude payant ([procédure](https://claude.com/docs/connectors/building/submission.md) et [critères](https://claude.com/docs/connectors/building/review-criteria.md), lus le 2026-12-20) :

- Fournir nom, accroche (200 caractères), description (2 000), catégories, icône, page d'aide, politique de confidentialité, contact, nom et site de l'éditeur.
- Avoir appelé chaque outil soi-même, dans Claude ou l'Inspector : le portail le fait confirmer.
- Relire les descriptions des outils contre les critères : une description qui dicte sa conduite à Claude au-delà de l'outil est refusée. Chaque outil doit porter un `title` et `readOnlyHint` ou `destructiveHint` ; les critères demandent `destructiveHint: true` pour un outil qui modifie ou supprime, or `leave_ride_group`, `switch_ride_group` et `leave_trip` portent `false`.
- Le contrôle est automatique par défaut (label « Community »), puis la publication se fait à la main dans le portail.
- Demander ensuite l'approbation de l'hôte des fichiers, seulement quand `MCP-9` se code.
