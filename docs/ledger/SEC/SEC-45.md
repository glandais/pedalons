---
id: SEC-45
title: "Une bibliothèque d'analyse de fichiers de trace n'est pas protégée contre l'expansion d'entités"
status: done
e2e: none
recette: none
done: 2026-12-08
---

## Livré

`SEC-45` **Un GPX ne peut plus déclarer d'entités : V2 de l'audit de novembre** (2026-12-08) — **confirmé** en
exécutant l'analyseur : celui de vcyclist (xmlutil) développe les entités d'une DTD sans borne. Un fichier de quelques
centaines d'octets aux entités imbriquées (« billion laughs »), ou une longue entité répétée, finissait en
`OutOfMemoryError` sur un tas de 512 Mo, malgré les 10 Mo et les 4 000 km de `SEC-6`. Les entités externes, elles,
n'étaient pas résolues : aucune lecture de fichier ni appel réseau.

`GpxXml.parse` (`infrastructure.gpx`) est désormais la seule entrée de l'analyseur : elle refuse toute déclaration
`<!DOCTYPE`, dont un GPX n'a jamais besoin, avant de lire le fichier. Un refus est un `GPX_FAILURE`, comme un fichier
illisible. Tests : `GpxXmlTest` (entités imbriquées, entité seule, DTD externe, déclaration cachée par un caractère de
contrôle, fichiers ordinaires et réparés).

À ne pas défaire : la réparation des fichiers approximatifs se fait dans `GpxXml` et non dans l'analyseur, et son
résultat est contrôlé à nouveau, car elle retire des caractères et peut recoller une déclaration ; la règle
`gpx_is_parsed_through_the_guard` d'`ArchitectureTest` interdit `GpxParserJvm` à toute autre classe.
