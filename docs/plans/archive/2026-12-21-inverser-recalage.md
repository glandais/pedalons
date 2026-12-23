# Inverser et aller-retour, recalés par le moteur Pédalons

Plan du 21 décembre 2026, validé le même jour. Ledger `API-317` (moteur et backend), `OPS-98` (déploiement), `WEB-350`
(planificateur). Mesure : [note](../../research/2026-12-21-inverser-moteur-pedalons.md). Conception du moteur :
`docs/design/technique/ord-match-lot1.md` d'osm-route-details.

Acquis : appariement puis contournement, sans Stadia ; petit contresens à long détour gardé et signalé « à pied ».

## Lot 0 : cadrage (fait le 21 décembre 2026)
- « À pied », mesuré sur 847 traces : 200 m interdits au plus, détour de plus de 300 m **et** de plus de trois fois
  l'interdit. 33 traces (3,9 %), 2,3 km gardés à contresens au lieu de 15,8 km de détours.

## Lot 1 : moteur (osm-route-details, API 1.19)
- `POST /v1/router/match`. Entrée : `polyline` (précision 6, déjà dans le sens voulu), `ride_type`. Limites annoncées dans `capabilities.router.match`.
- Sortie : `polyline`, `distance_m`, `unpaved`, et `flags`, des plages de points de type `on_foot`, `wrong_way`, `off_network` (portion rendue telle que reçue) ou `detour`.
- Réécrire proprement la sonde : appariement dans `ord-graph-match`, contournement à part. Coût 1 sur la trace, 1,2 à moins de 40 m, 5 au-delà ; jamais d'accès interdit ajouté.
- Réutiliser l'index par cellules, la file et le budget du routeur. Ne rien journaliser de la trace.
- Tests : sens unique, rond-point, chaussées séparées, trou, « à pied », boucle voulue conservée, arrêt sur budget.
- Contrôle : retrouver les chiffres de la note sur les 807 traces, puis mesurer temps et mémoire sur le graphe planète.
- Release, puis déploiement en staging. **Point d'arrêt : ton accord avant la production.**

## Lot 2 : backend (contrat 22.2.0)
- `POST /api/router/match` : mêmes droits que `/api/router`, compté dans le plafond journalier (1 par geste), altitudes par `GpxPipeline`.
- Moteur absent, trop ancien ou en échec : erreur `ROUTING_UNAVAILABLE`, sans appel à Stadia.
- Tests avec `FakeRouterEngineGateway` ; clients web et mobile régénérés.

## Lot 3 : planificateur web et bundle de l'app
- Reporter la branche `feat/web-100-b2b1-inverser` sur celle-ci, sans son bundle généré ni ses anciennes pages de docs.
- « Inverser » et « Aller-retour » demandent le recalage ; seul le retour est recalé. Une entrée d'historique, annulation sans requête.
- En échec : géométrie retournée et avertissement. Un tracé avec des lignes droites voulues les garde ; seuls les morceaux entre elles sont recalés.
- Passages signalés visibles sur la carte, avec un résumé (« 1 passage à pied, 2 détours »). Textes fr et en, page d'aide, bundle mobile reconstruit.
- Tests unitaires, e2e `gpx-planner` (bureau et téléphone), puis recette navigateur, téléphone et app Android.

## Tranché (21 décembre 2026)
- Quota : un tracé dessiné puis inversé continue de compter à l'enregistrement.
- Ordre : moteur en production avant de livrer le lot 3, pour ne jamais offrir l'inversion sans recalage.
