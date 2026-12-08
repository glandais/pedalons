---
id: AUD-15
title: "`FetchType.EAGER` sur neuf `@ManyToOne` (`Ride`, `RideGroup`, `Trip`, `TripStage`, `UserTeam`)"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`AUD-15` **Plus aucune association chargée d'office** (audit B9, B11, 2026-12-08) — les huit `@ManyToOne` encore en
`FetchType.EAGER` (`Ride.start` et `end`, `RideGroup.route`, `Trip.route`, `TripStage.route`, `startPlace` et `endPlace`,
`UserTeam.user`) sont en `LAZY` ; l'audit en comptait neuf. Une requête qui n'a besoin ni du lieu ni du parcours ne les
paie plus, et celles qui les lisent passent par leur `join fetch` ou par lots de 32
(`quarkus.hibernate-orm.fetch.batch-size`). Suite backend passée sur optiplex, classes `…QueryCountTest` comprises
(les délais dépassés de deux classes tiennent à la machine, `OPS-78` ; vertes avec un délai plus long).

À ne pas défaire : une association nouvelle s'écrit `LAZY`, et ce qui est lu hors transaction (un travail de fond) se
charge dans la requête.
