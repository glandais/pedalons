import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

/// Ce que des images ont coûté : les peintures et les reconstructions,
/// comptées par les crochets de débogage du SDK (ledger `MOB-20`).
///
/// **On compte des textes, jamais des frontières** : `paintChild` appelle
/// `debugOnProfilePaint` avant de regarder si l'enfant est un
/// `RepaintBoundary`, donc une frontière est comptée même quand son calque est
/// seulement recomposé. Un texte (une icône en est un), lui, n'est compté que
/// si son contenu est vraiment réenregistré.
///
/// Cela dit le travail évité, pas les images par seconde : celles-ci se
/// mesurent sur un téléphone, avec le protocole de `MOB-20`.
class FrameCount {
  /// Les textes à l'écran au départ et repeints ensuite, avec leur compte. Un
  /// texte qui entre à l'écran se peint forcément une fois : il n'y est pas.
  final Map<RenderParagraph, int> repaintedTexts = <RenderParagraph, int>{};

  /// Les types des widgets montés au départ et reconstruits ensuite, dans l'ordre. Ceux
  /// d'une carte qui entre à l'écran n'y sont pas.
  final List<Type> rebuilt = <Type>[];

  /// Le nombre de textes à l'écran au départ : une attente « rien de repeint »
  /// ne vaut que s'il y avait quelque chose à repeindre.
  int visibleTexts = 0;

  /// Les repeintures des textes de [finder], en tout.
  int textPaintsIn(Finder finder) {
    final Set<RenderObject> roots = finder
        .evaluate()
        .map((Element e) => e.renderObject!)
        .toSet();
    int total = 0;
    for (final MapEntry<RenderParagraph, int> e in repaintedTexts.entries) {
      for (RenderObject? o = e.key; o != null; o = o.parent) {
        if (roots.contains(o)) {
          total += e.value;
          break;
        }
      }
    }
    return total;
  }

  /// Les repeintures de textes, en tout.
  int get textPaints => repaintedTexts.values.fold(0, (int a, int b) => a + b);

  /// Le contenu de chaque texte repeint, relevé sur le moment : un texte
  /// démonté depuis ne se lit plus.
  final Map<RenderParagraph, String> _labels = <RenderParagraph, String>{};

  /// Les textes repeints, en clair, pour le message d'un test en échec.
  String get describeTexts => <String>[
    for (final MapEntry<RenderParagraph, int> e in repaintedTexts.entries)
      '${e.value} × « ${_labels[e.key]} »',
  ].join('\n');
}

/// Compte ce que [frames] repeint et reconstruit. Les deux crochets sont
/// remis à `null` avant de rendre la main : le cadre de test l'exige.
Future<FrameCount> countFrames(
  WidgetTester tester,
  Future<void> Function() frames,
) async {
  final FrameCount count = FrameCount();
  final Rect screen =
      Offset.zero & (tester.view.physicalSize / tester.view.devicePixelRatio);
  final Set<RenderParagraph> visible = <RenderParagraph>{
    for (final Element e in find.byType(RichText).evaluate())
      if (e.renderObject case final RenderParagraph p
          when p.hasSize &&
              screen.overlaps(p.localToGlobal(Offset.zero) & p.size))
        p,
  };
  count.visibleTexts = visible.length;
  // Pas le second argument de `debugOnRebuildDirtyWidget` : le SDK ne le
  // tient à jour que sous `debugPrintRebuildDirtyWidgets`, il est toujours
  // faux ici.
  final Set<Element> mounted = tester.allElements.toSet();
  debugOnProfilePaint = (RenderObject o) {
    if (o is RenderParagraph && visible.contains(o)) {
      count.repaintedTexts.update(o, (int n) => n + 1, ifAbsent: () => 1);
      count._labels[o] = o.text.toPlainText();
    }
  };
  debugOnRebuildDirtyWidget = (Element e, bool _) {
    if (mounted.contains(e)) count.rebuilt.add(e.widget.runtimeType);
  };
  try {
    await frames();
  } finally {
    debugOnProfilePaint = null;
    debugOnRebuildDirtyWidget = null;
  }
  return count;
}

/// Compte dix pas de défilement de 20 points de la page, un cadre par pas.
Future<FrameCount> countScroll(WidgetTester tester) {
  final ScrollPosition position = pagePosition(tester);
  expect(
    position.maxScrollExtent - position.pixels,
    greaterThan(200),
    reason: 'la page doit pouvoir défiler de 200 points',
  );
  return countFrames(tester, () async {
    for (int i = 0; i < 10; i++) {
      position.jumpTo(position.pixels + 20);
      await tester.pump(const Duration(milliseconds: 16));
    }
  });
}

/// Le défileur vertical de la page : le premier, les rangées de pastilles
/// défilent à l'horizontale.
ScrollPosition pagePosition(WidgetTester tester) => tester
    .stateList<ScrollableState>(find.byType(Scrollable))
    .firstWhere((ScrollableState s) => s.position.axis == Axis.vertical)
    .position;
