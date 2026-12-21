---
id: ISSUE-2
title: "Obfusquer le code Dart des builds release de l'appli"
status: out
---

## Écarté

`ISSUE-2` **Obfusquer le code Dart des builds release de l'appli** — écarté le 22 décembre 2026 :
aucun des trois chemins de build release (`publish_test.sh`, `publish_beta.sh`, le workflow
`mobile-release.yml`) ne passe `--obfuscate`, et rien ne le prévoit. Les piles Dart arrivent donc
lisibles, avec la fonction et le fichier dont `ErrorFingerprint` tire l'empreinte.

Si l'obfuscation revenait un jour, trois conditions à remplir d'abord, sur les trois chemins
(déduites du code, sans build obfusqué) :

- conserver les symboles de `--split-debug-info` pour chaque build publié ;
- décoder la pile avant de calculer l'empreinte : `DART_FRAME` ne reconnaît pas des adresses, et
  l'empreinte se réduirait à la plateforme, au type et au message, ce qui confondrait des bugs
  distincts de même message ;
- envoyer un type d'erreur stable : `client_error.dart` prend `error.runtimeType`, dont le nom
  obfusqué peut changer d'un build à l'autre.
