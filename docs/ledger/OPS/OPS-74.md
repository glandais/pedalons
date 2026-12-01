---
id: OPS-74
title: "Le flux de changements SSE tient derrière Traefik en production"
status: done
size: "S"
group: "Événements de changement : plan du 2026-12-01"
recette: prod:done
done: 2026-12-01
---

## Livré

`OPS-74` **Le flux de changements SSE tient derrière Traefik en production**, constaté le 2026-12-01
sur le build `c8a77522a`, contrat `16.20.0`. La chaîne est Caddy (TLS, `reverse_proxy` simple, sans
compression ni délai), puis le Traefik v3.8 de l'environnement (aucun `respondingTimeouts`
configuré), puis le backend ; Varnish ne sert qu'à imgproxy.

- **Banc local** : un Traefik v3.8 avec ses valeurs par défaut a tenu un flux SSE 100 s. Le
  `readTimeout` de 60 s de la v3 ne coupe pas une réponse en cours, il n'y a rien à régler.
- **Pré-production** (`staging.pedalons.fr`, une session dans Chrome) :
  - flux tenu 179 s, avec `:ok` immédiat et `:ping` toutes les 25 s, sans tampon ;
  - signaux réels à la seconde : `TRACK` puis `ELEVATION_HD` d'un parcours retouché, puis la
    `WEATHER` de la sortie qui l'utilise ;
  - un remplacement progressif du backend (`docker service update --force`, 42 s) a fermé le flux
    proprement dès le début de l'arrêt, et la page s'est reconnectée seule.
- **Production** (`www.pedalons.fr`) :
  - flux tenu 93 s avec ses battements ;
  - un parcours retouché par une équipe Illimitée a déclenché la `WEATHER` de ses trois sorties dans
    la même seconde (`API-242`), puis son `ELEVATION_HD` 2 s plus tard, puis l'`EDITED` d'une sortie ;
  - un anonyme reçoit 401 ;
  - aucune erreur du canal dans les journaux du backend.

La limitation de débit `ratelimit-api` n'a rien gêné. Une seule connexion longue par onglet ne la met
toutefois pas à l'épreuve d'une reconnexion en masse après un déploiement : le délai aléatoire des
clients (`WEB-248`, `MOB-210`) est fait pour cela.
