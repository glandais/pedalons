---
id: AUD-35
title: "`debugPrint` restants dans le code livré de l'app"
status: done
size: "S"
e2e: none
recette: none
done: 2026-12-19
---

## Livré

Les `debugPrint` du code livré de l'app (hors `dev/` et `screenshots/`) passent par le journal de l'app :

- `core/utils/link_launcher.dart` : `openLink`, `openExternally` et `openWebPage` écrivent un `AppLog.instance.warn('link', …)`, le texte filtré par `sanitizeLogText` (le `debugPrintStack` est retiré). `openExternally` ne cite **toujours pas** l'URL, qui porte un code d'autorisation OAuth : à ne pas défaire.
- `core/pdl/map/pdl_map_controller.dart` : les six échecs de dessin (« Mass layer not drawn »…) passent par le nouveau `PdlMap.reportFailure`, qui les remet à `PdlMap.errorSink` (branché sur `AppLog` par `main.dart`). `core/pdl` n'importe toujours pas `AppLog` (il tire `api/generated`).
- `core/pdl/map/pdl_map.dart` : `reportError` et `reportLog` passaient déjà par `errorSink` ; le `debugPrint` qui reste n'est que le repli sans `errorSink` (tests).

`AppLog` n'écoute toujours pas `debugPrint` : chaque appel est explicite. Test : `test/core/utils/link_launcher_test.dart` (le refus laisse une entrée `link`, sans l'URL ni la query string).
