---
id: OPS-98
title: "Déployer osm-route-details avec le recalage de trace (API 1.19), staging puis production"
status: open
size: "S"
kind: externe
priority: P3
verified: 2026-12-21
---

## Reste à faire

`OPS-98` **Déployer osm-route-details avec le recalage de trace** ([plan](../../plans/2026-12-21-inverser-recalage.md)) — tant que la
production sert `1.19.0`, `POST /api/router/match` (`API-317`) répond `ROUTING_UNAVAILABLE` et l'inversion du planificateur
(`WEB-350`) retombe sur la géométrie retournée. La version `1.20.0` est étiquetée
et `docker-compose.shared.yml` la nomme ; la mesure sur le graphe planète est faite en local (0,3 s pour 54 km, 0,5 s à Tokyo, moins
de 10 Mo de mémoire anonyme en plus).

**La pile partagée sert staging et production** : il n'y a pas de staging du moteur seul. À faire, avec l'accord du
propriétaire : `scripts/deploy.sh --shared` sur le serveur, vérifier `router.match` dans `/v1/capabilities`, puis
déployer le backend et le site (`WEB-350`) sur staging, et ensuite la production. L'ajout au contrat du moteur est pur : le
backend en place n'en voit rien. Retour arrière : remettre `1.19.0`, l'option `MATCH` disparaît et le geste retombe sur la géométrie.
