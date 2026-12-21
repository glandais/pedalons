---
id: SEC-50
title: "La désactivation d'un domaine ne s'applique pas à tous les chemins de résolution"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`SEC-50` **Un domaine désactivé ne se résout plus par aucun chemin : V7 de l'audit de novembre** (2026-12-08) —
**confirmé** : seul le nom du domaine lui-même regardait `active`. Un alias encore actif d'un domaine désactivé servait
toujours le site, un jeton portant son `domainId` l'ouvrait depuis un hôte inconnu (le chemin des appareils), et un
lien d'activation y créait encore un compte. `DomainAliasRepository.findByHostname` exige maintenant un domaine parent
actif et non supprimé ; `PedalonsQueryContext` et `AuthService.activateAccount` passent par
`DomainRepository.findActiveById`. Au passage, un alias ne peut plus prendre le nom d'un domaine désactivé
(`existsByDomain`) : il l'aurait remplacé, puis perdu à sa réactivation. Tests : `DomainResolverTest`,
`AccessTokenDomainTest`, `DomainRepositoryTest`.

Les tâches de fond étaient hors de portée ; les notifications et la synchronisation GPS regardent `active` depuis `API-313`.
