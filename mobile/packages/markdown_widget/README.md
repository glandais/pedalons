# markdown_widget (copie locale)

Copie de **markdown_widget 2.3.2+8**, <https://github.com/asjqkkkk/markdown_widget> (licence MIT, voir
`LICENSE`, conservée telle quelle).

## Pourquoi elle est dans le dépôt

Le paquet amont est en sommeil et lisait le `Theme` et les `MaterialLocalizations` du Material
déprécié du SDK, ce qui bloquait le passage de l'app à `package:material_ui` ; la copie lit désormais
`material_ui`, comme l'app (ledger `MOB-149`).
On ne la ré-ajoute **jamais** depuis pub.dev ; le paquet se corrige ici.

## Écarts avec l'amont

- `lib/` copié ; `example/`, `test/`, les README traduits, `CHANGELOG.md` et les dossiers de plateforme
  ne sont pas repris (les tests amont ne seraient pas relancés : le rendu est couvert par
  `test/core/widgets/markdown_content_test.dart` de l'app).
- Retrait de la table des matières : `lib/config/toc.dart` (`TocController`, `TocWidget`, `Toc`) et
  `lib/widget/markdown.dart` (`MarkdownWidget`, liste défilante). L'app n'emploie que `MarkdownBlock`.
  Conséquences : dépendances `scroll_to_index` et `visibility_detector` retirées ;
  `MarkdownGenerator` perd `headingNodeFilter` et le paramètre `onTocList` de `buildWidgets`.
- `url_launcher` conservé : le `LinkNode` par défaut ouvre le lien avec `launchUrl` quand aucun `onTap`
  n'est donné.
- `pubspec.yaml` réécrit (`publish_to: none`, SDK de l'app) ; `analysis_options.yaml` ajouté, uniquement pour que
  les lints de l'app ne s'appliquent pas à ce code amont.
- Imports `package:flutter/material.dart` remplacés par `package:material_ui/material_ui.dart` (chaque
  fichier lit aussi `Theme`, `Colors` ou `Icons`) ; `widget_visitor.dart`, qui n'emploie que des widgets,
  passe de `cupertino.dart` à `package:flutter/widgets.dart`.
- Trois styles de la configuration que l'amont perdait (ledger `MOB-283`) : `TBodyNode.style` lit
  `bodyStyle` (il lisait `headerStyle`, le corps d'un tableau était en gras), et `CodeNode.style` applique
  `CodeConfig` par-dessus le style du paragraphe (l'inverse effaçait la chasse fixe). Le troisième se
  règle côté app : `PreConfig.styleNotMatched`, sans quoi le texte non coloré d'un bloc de code n'a aucun style.
- Aucun reformatage : les sources restent identiques à l'amont, hors les retraits ci-dessus.
  `format.sh` ne parcourt que `lib`, `test` et `patrol_test`, il ne touche pas ce dossier.
