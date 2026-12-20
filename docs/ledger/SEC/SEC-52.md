---
id: SEC-52
title: "La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur…"
status: open
kind: externe
priority: P3
e2e: none
recette: prod:todo
verified: 2026-12-20
---

## Reste à faire

| ID | Priorité (audit) | Audit | Sévérité | Constat |
|---|---|---|---|---|
| `SEC-52` | — | Lot 3b du générateur de parcours (16 novembre 2026) | Faible | La clé de cloisonnement du moteur de parcours circule en clair sur le réseau partagé des piles, et le moteur n'a pas de liste de clés admises : un conteneur de ce réseau peut l'appeler avec une clé à lui. Chiffrer le réseau ou configurer la liste du moteur (`docker-compose.shared.yml`) ; taille S |

**Côté code, fait le 12 décembre 2026** (`API-207`, lot 7) : `docker-compose.shared.yml` passe
`ORD_ALLOWED_NAMESPACES` (lu dans `~/shared/.env`, `[]` par défaut, liste entre guillemets) à
`generator.storage.allowed_namespaces` du moteur, qui ne laisse alors **créer** un espace qu'aux `ns8` listés ;
le backend journalise le `ns8` de sa clé au démarrage (`NamespaceKey.ns8()`, couvert par `NamespaceKeyTest`), et
`docs/OPERATIONS.md` (« The allowed namespaces ») dit comment remplir la liste et l'ordre lors d'une rotation de clé.
Le réseau chiffré est écarté : l'hôte est un Swarm à un seul nœud, et l'option `encrypted` du pilote overlay ne
chiffre que le VXLAN entre nœuds (inférence de la documentation Docker, non vérifiée au `tcpdump`).

**Reste (opération sur l'hôte)** : relire le `ns8` de prod et de staging dans leurs journaux, poser
`ORD_ALLOWED_NAMESPACES=["…","…"]` dans `~/shared/.env`, `scripts/deploy.sh --shared`, puis vérifier qu'un dépôt
forcé de chaque environnement passe encore. Risque restant : un conteneur du réseau peut encore générer au curseur 1
(le seul sans surcouche), borné par la file du moteur.

**Relu le 2026-12-20** : le code est tel que décrit (`docker-compose.shared.yml` passe `ORD_ALLOWED_NAMESPACES`, défaut
`[]`). **En production, l'opération n'est pas faite** : le service `pedalons-shared_osm-route-details` porte
`ORD_GENERATOR__STORAGE__ALLOWED_NAMESPACES=[]` (lecture seule de `docker service inspect`), donc aucune liste de clés
admises ; le moteur tourne en 1.19.0. Staging et production partagent ce moteur : la liste doit nommer les deux `ns8`.
