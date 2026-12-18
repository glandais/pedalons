---
id: AUD-35
title: "`debugPrint` restants dans le code livré de l'app"
status: open
size: "S"
kind: code
priority: P3
e2e: none
recette: none
verified: 2026-12-18
---

## Reste à faire

| ID | Thème | Audit | Gravité | Constat |
|---|---|---|---|---|
| `AUD-35` | Mobile | M12 | Mineur | `main.dart` est propre, mais des `debugPrint` restent dans le code livré : `core/utils/link_launcher.dart` (lien refusé par le système, avec `debugPrintStack`), `core/pdl/map/pdl_map.dart` (erreurs de MapLibre faute d'`errorSink`) et `core/pdl/map/pdl_map_controller.dart` (couches non dessinées). Ils ne laissent aucune trace dans le journal que joint un rapport. Les passer sur `AppLog`, **en filtrant par `sanitizeLogText`** : `AppLog` n'écoute pas `debugPrint` à dessein (`core/logging/app_log.dart`), parce qu'un message qui cite une URL complète y ferait entrer des jetons, et `link_launcher` cite l'URL. Hors périmètre : `dev/` et `screenshots/`, qui ne partent pas en production |
