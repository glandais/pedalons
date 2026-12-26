# Le ledger : une entrée, un fichier

Ce répertoire porte tout ce qui reste à faire, tout ce qui a été livré depuis la v2 et tout ce qui a
été écarté exprès. Chaque entrée a un identifiant stable `PRÉFIXE-n` (`API-21`, `MOB-7`…) et son
propre fichier, `docs/ledger/<PRÉFIXE>/<ID>.md`. Les deux index
[`LEDGER_NEXT.md`](../LEDGER_NEXT.md) et [`LEDGER_DONE.md`](../LEDGER_DONE.md) sont **générés** à
partir de ces fichiers : une ligne par entrée, jamais modifiée à la main.

Rien ici ne bloque quoi que ce soit : la v2 est livrable en l'état, et chaque entrée ouverte supprime
une dégradation nommée plutôt que de réparer une panne.

## Où lire

| Question | Lire |
|---|---|
| Ce qui reste à faire, par domaine, et ce qui a été écarté | [`LEDGER_NEXT.md`](../LEDGER_NEXT.md) |
| Ce qui a été livré | [`LEDGER_DONE.md`](../LEDGER_DONE.md) |
| Une entrée précise | `docs/ledger/<PRÉFIXE>/<ID>.md` |
| Le contexte d'un domaine (recettes passées, tables d'audit, ce que les entrées supposent connu) | `docs/ledger/<PRÉFIXE>/README.md` |

## Une entrée

```markdown
---
id: WEB-139
title: "Aperçu de partage (OG/SSR) : la date disparaît dès qu'il y a une description"
status: open
size: "S"
group: "Heure de départ : audit du 7 novembre 2026"
kind: code
priority: P2
e2e: web:green
recette: browser:done phone-web:todo
verified: 2026-11-16
---

## Reste à faire

…

## Livré

…
```

`size` (XS, S, M, L) et `group` (un sous-titre dans l'index) sont facultatifs ; `kind` et `priority` sont
obligatoires sur une entrée ouverte ; `e2e` et `recette` sont facultatifs, mais leur absence veut dire « pas encore
jugé ». `verified` va avec une entrée ouverte, `done` (la date de livraison) avec une entrée livrée. Pas de commentaire
dans l'en-tête : le script le lit ligne à ligne.

- `status: open` : il reste quelque chose à faire, décrit sous « Reste à faire ». Une entrée
  dont une part est livrée garde les deux sections dans le même fichier.
- `status: done` : tout est livré. « Livré » s'écrit au passé, avec la date, la version d'API si
  le contrat a changé, le test qui la couvre, et les décisions qu'il ne faut pas défaire.
- `status: out` : écartée exprès, avec son motif sous « Écarté ». À relire avant de rouvrir :
  plusieurs sont des invariants que le code garde. Rouverte, elle repasse à `open` sous le même
  identifiant.
- `kind` dit ce qu'une entrée ouverte attend ; livrée ou écartée, elle le perd.
  - `code` : il reste de la fonctionnalité à écrire, ses tests avec. C'est aussi le cas d'une entrée
    qui mêle du code et une recette ; ce que `new` met sans `--kind`.
  - `tests` : la fonctionnalité est livrée, il ne reste que des tests à écrire, à lancer ou à faire
    passer au vert. `check` exige alors un `todo` ou un `written` dans `e2e` ; l'index le signale sur
    la ligne (`grep -l '^kind: tests' docs/ledger/*/*.md` les liste). Un e2e à écrire est du code :
    une entrée `recette`, `externe` ou `decision` ne peut pas porter de `…:todo` dans `e2e`.

  Les trois autres marquent une entrée qu'aucun changement de code ne ferme. L'index la signale sur
  sa ligne et la reprend dans « Ce qui ne se ferme pas par du code ».
  - `recette` : à constater à la main, sur un téléphone, dans un navigateur, sur un compteur GPS
    ou en production (un e-mail reçu, un webhook arrivé).
  - `externe` : dépend d'un tiers ou d'une opération hors du dépôt (un store, la Search Console,
    la bascule de biketeam).
  - `decision` : attend un arbitrage avant tout code.
- `priority` dit combien une entrée ouverte compte, de `P0` à `P3` ; livrée ou écartée, elle la
  perd, comme `kind`. `new` la demande (`--priority`) et n'en met aucune par défaut : une valeur
  par défaut viderait le champ de son sens. On pose les questions dans l'ordre, la première qui
  répond oui gagne :
  - `P0` : une personne en prod perd des données ou de l'accès, voit ce qu'elle ne devrait pas
    voir, ou une faille exploitable est ouverte.
  - `P1` : une personne utilisatrice voit la dégradation dans un parcours courant (sorties,
    parcours, inscription, connexion, posts, notifications).
  - `P2` : visible mais dans un coin rare, ou dette qui ralentit le dev ou l'exploitation.
  - `P3` : presque jamais visible, ou du confort.

  La priorité ne dépend ni de `kind` ni de `size`. `P1` reste autour de 15 à 20 % des entrées
  ouvertes, sinon le champ ne trie plus rien. L'index affiche la priorité en tête de ligne, trie
  chaque section par priorité et reprend les `P0` et `P1` en haut, dans « Priorités P0 et P1 ».
- `e2e` dit ce qu'il reste à faire dans les suites de bout en bout, une valeur par suite :
  `web` (Playwright, `frontend/e2e/`) et `mobile` (Patrol, `mobile/patrol_test/`), à l'état `todo`
  (à écrire), `written` (écrit, pas encore vert ou jamais lancé) ou `green`. Une suite ne porte
  qu'un état, le moins avancé : un test écrit et un autre à écrire font `web:todo`. `e2e: none`
  dit qu'aucun e2e n'a de sens (backend pur, compteur GPS, exploitation, texte).
- `recette` dit ce qu'il reste à constater à la main, une valeur par surface : `browser`,
  `phone-web` (le site sur un téléphone), `android`, `ios`, `karoo`, `garmin`, `prod` (un e-mail
  reçu, un webhook arrivé, le vrai moteur), à l'état `todo` ou `done`. Une surface reste `todo` tant
  qu'il y reste quelque chose à voir ; le texte dit ce qui est déjà vu, et quand. `recette: none`
  dit qu'il n'y a rien à constater.
  - Pas de `recette` sur une entrée dont le code n'est pas écrit : elle se fixe à la livraison.
  - Une recette n'est portée que par une entrée ; celle qui la délègue (« recette suivie par
    `BILL-11` ») n'a pas le champ.
  - `prod` constate un comportement ; une opération à mener (purger un cache, passer une redirection
    à 301) n'est pas une recette, c'est `kind: externe`.
  - L'index reprend les deux champs par suite et par surface : « Tests e2e à écrire ou à faire
    passer », « Recettes à faire ». Une entrée livrée peut garder `green` et `done`, jamais
    `todo` ni `written`.
- `verified` se met à jour chaque fois qu'on relit une entrée ouverte contre le code, qu'on la
  modifie ou non. `node scripts/ledger.mjs stale` liste celles qu'on n'a pas relues depuis
  trente jours.

## Les gestes

```bash
node scripts/ledger.mjs new API "Titre de l'entrée" --priority P2 --size S   # crée docs/ledger/API/API-<n>.md
node scripts/ledger.mjs new MOB "Recette de …" --priority P1 --kind recette  # ne se ferme pas par du code
node scripts/ledger.mjs new WEB "Titre" --priority P3 --e2e "web:todo" --recette "phone-web:todo"
node scripts/ledger.mjs next API                               # le prochain numéro libre, sans rien créer
node scripts/ledger.mjs index                                  # régénère LEDGER_NEXT.md et LEDGER_DONE.md
node scripts/ledger.mjs check                                  # ce que la CI vérifie
node scripts/ledger.mjs stale 30                               # entrées ouvertes non relues depuis 30 jours
```

- **Créer** : `new`, puis écrire sous « Reste à faire » la dégradation que l'entrée supprime et où
  elle vit dans le code. Un gros chantier a son plan dans `docs/plans/` et une entrée d'un
  paragraphe qui y renvoie.
- **Livrer** : dans le commit du travail, passer `status` à `done`, poser `done:`, retirer
  `verified:`, `kind:` et `priority:`, et réécrire le texte au passé sous « Livré ». S'il reste une part ouverte, garder
  `status: open` et les deux sections ; une scission en deux sujets donne un numéro neuf à l'un
  des deux.
- **Écarter** : `status: out`, le motif sous « Écarté ». Jamais de suppression silencieuse.
- Dans tous les cas, finir par `node scripts/ledger.mjs index` et commiter les deux index avec.

## La nomenclature

- **L'identifiant ne change jamais.** Il suit l'entrée quand elle est reformulée, livrée ou
  écartée : c'est le nom de son fichier.
- **Un numéro ne sert qu'une fois.** Un numéro abandonné n'est pas recyclé, un fichier d'entrée ne
  se supprime pas.
- **Un renvoi cite l'identifiant seul** : « ledger `WEB-3` » dans une doc,
  `docs/LEDGER_*.md WEB-14` dans un commentaire de code. Cette seconde forme reste juste : les deux
  index nomment chaque identifiant et pointent vers son fichier. `grep -rn 'WEB-14'` retrouve
  l'entrée et tous ses renvois ; `check` refuse un renvoi de code vers un identifiant qui n'existe
  pas.
- **Le préfixe dit le domaine**, et le répertoire. Un préfixe nouveau s'ajoute à la table
  ci-dessous, qui fixe aussi l'ordre des sections des index ; un préfixe existant ne se renomme pas.

| Préfixe | Domaine |
|---|---|
| `MOB` | Application mobile (Flutter), dont la recette sur appareil |
| `WEB` | Site web (React, SSR), dont la suite e2e Playwright |
| `API` | Contrat d'API et backend |
| `OPS` | Exploitation, déploiement, recette du backend en conditions réelles |
| `NOTIF` | Notifications (in-app, e-mail, push, webhook d'équipe) |
| `MOD` | Modération et signalement de contenu |
| `ISSUE` | « Signaler un problème » et remontée des erreurs vers GitHub |
| `MIG` | Migration biketeam → Pédalons |
| `BRAND` | Charte, code couleur métier |
| `SEC` | Sécurité applicative, dont les suites de l'audit de septembre 2026 ([`plans/archive/2026-09-security-audit.md`](../plans/archive/2026-09-security-audit.md)) |
| `AUD` | Suivi de l'audit d'infrastructure de février ([`plans/archive/2026-02-14-project-audit.md`](../plans/archive/2026-02-14-project-audit.md), archivé) |
| `LEGAL` | Politique de confidentialité, CGU, déclarations des stores |
| `BILL` | Monétisation : paliers, facturation Qonto, suivi des abonnements, droits par équipe ([`plans/2026-10-17-monetisation.md`](../plans/2026-10-17-monetisation.md)) |
| `MCP` | Serveur MCP (`mcp/`) : outils générés depuis le contrat, skills, paquet npm et image ([`plans/2026-12-20-serveur-mcp.md`](../plans/2026-12-20-serveur-mcp.md)) |
| `MSG` | Messagerie interne : conversations de sortie, d'équipe, privées et générales ([`plans/2026-12-26-messagerie.md`](../plans/2026-12-26-messagerie.md)) |

Toute évolution d'API listée dans une entrée demande un bump de `pedalons.api.version` dans
`backend/src/main/resources/application.properties`, puis la régénération des deux clients
(compétence `contract-first-api`).

## Les autres sources

Le ledger ne couvre que les suites de la v2 et des chantiers qui l'ont suivie. D'autres sources
restent ouvertes :

- [`BACKLOG.md`](../BACKLOG.md) : la roadmap produit (P0 → Icebox), les idées qui n'ont pas encore
  d'entrée ici. Une idée qui reçoit un identifiant quitte ce fichier-là ; rien de livré n'y reste.
- [`plans/archive/`](../plans/archive/) : les plans exécutés, qui gardent le **pourquoi** détaillé
  des décisions ; [`plans/archive/audit-ux/BRIEF.md`](../plans/archive/audit-ux/BRIEF.md) est
  l'entrant de design de la v2.
- [`plans/archive/2026-02-14-project-audit.md`](../plans/archive/2026-02-14-project-audit.md) : audit
  d'infrastructure, CI/CD et qualité des modules, archivé le 18 décembre 2026 avec ses statuts figés ;
  ses lignes ouvertes sont suivies sous `AUD`, qui fait foi.
- [`plans/archive/2026-09-security-audit.md`](../plans/archive/2026-09-security-audit.md) : audit de
  sécurité de septembre 2026, archivé le 9 octobre 2026 ; ses ouverts sont suivis sous `SEC`, qui
  fait foi.
- [`plans/archive/2026-07-28-migration-vcyclist.md`](../plans/archive/2026-07-28-migration-vcyclist.md) : gpx2web
  remplacé par vcyclist dans le backend, exécuté (fusionné le 14 octobre 2026) et déployé. Suivi
  clos sous `OPS-31` ; plan archivé.
- [`plans/archive/2026-07-25-privacy-improvement-opportunities.md`](../plans/archive/2026-07-25-privacy-improvement-opportunities.md) :
  les options d'amélioration de la vie privée ; ce qui en reste ouvert, le sort des jetons
  Karoo, est suivi sous `SEC-12`.

## D'où vient ce format

Jusqu'au 16 novembre 2026 le ledger tenait dans deux fichiers, `LEDGER_NEXT.md` et
`LEDGER_DONE.md`, de 200 Ko et 930 Ko. Les entrées y ont été relues une à une contre le code ce
jour-là (d'où le `verified` commun), puis découpées telles quelles : le texte d'une entrée est celui
qu'elle avait, tables d'audit comprises, et la prose qui les entourait est dans le `README.md` de
chaque préfixe.
