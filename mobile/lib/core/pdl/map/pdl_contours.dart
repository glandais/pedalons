import 'package:maplibre/maplibre.dart';
import 'package:material_ui/material_ui.dart';

/// Les courbes de niveau à dessiner sous les tracés, **sans DTO**.
///
/// [tileUrl] est un gabarit `{z}/{x}/{y}` de tuiles vectorielles, jamais écrit
/// ici : il vient de `ConfigDto.contours`. Le gabarit plutôt qu'un TileJSON :
/// celui du serveur de tuiles donne des chemins relatifs, que MapLibre ne
/// résout pas (ledger `MOB-252`).
@immutable
class PdlContours {
  const PdlContours({
    required this.tileUrl,
    required this.minZoom,
    required this.maxZoom,
    required this.attribution,
    required this.lineColor,
    required this.textColor,
    required this.haloColor,
    required this.unitSymbol,
    this.metersPerUnit = 1,
  });

  final String tileUrl;

  /// La plage de zoom **des tuiles**. Au-delà de [maxZoom], MapLibre étire les
  /// dernières.
  final int minZoom;
  final int maxZoom;

  /// Le crédit de la source, que `PdlMapAttribution` affiche avec ceux du fond.
  final String attribution;

  final Color lineColor;
  final Color textColor;
  final Color haloColor;

  /// L'unité des altitudes écrites, et ce qu'elle vaut en mètres : les tuiles
  /// sont en mètres.
  final String unitSymbol;
  final double metersPerUnit;

  @override
  bool operator ==(Object other) =>
      other is PdlContours &&
      other.tileUrl == tileUrl &&
      other.minZoom == minZoom &&
      other.maxZoom == maxZoom &&
      other.attribution == attribution &&
      other.lineColor == lineColor &&
      other.textColor == textColor &&
      other.haloColor == haloColor &&
      other.unitSymbol == unitSymbol &&
      other.metersPerUnit == metersPerUnit;

  @override
  int get hashCode => Object.hash(
    tileUrl,
    minZoom,
    maxZoom,
    attribution,
    lineColor,
    textColor,
    haloColor,
    unitSymbol,
    metersPerUnit,
  );
}

/// La source et les deux couches des courbes de niveau : le trait, et
/// l'altitude des courbes maîtresses.
abstract final class PdlContourTiles {
  /// La couche des tuiles, son altitude en mètres et son rang : 1 pour une
  /// courbe maîtresse, 0 pour une intermédiaire.
  static const String sourceLayerId = 'contours';
  static const String elevationProperty = 'ele';
  static const String levelProperty = 'level';

  /// Sous ce zoom un massif entier tient en quelques pixels, et les courbes ne
  /// seraient qu'un voile. Le même que le site (`CONTOUR_MIN_ZOOM`).
  static const double lineMinZoom = 7;
  static const double labelMinZoom = lineMinZoom + 1;

  static VectorSource source(String id, PdlContours contours) =>
      VectorSource.tiles(
        id: id,
        tiles: <String>[contours.tileUrl],
        minZoom: contours.minZoom.toDouble(),
        maxZoom: contours.maxZoom.toDouble(),
        attribution: contours.attribution,
      );

  static Expression<bool> _major() =>
      Expression.get(levelProperty).cast<num>() > const .literal(0);

  static LineStyleLayer lineLayer({
    required String id,
    required String sourceId,
    required PdlContours contours,
  }) => LineStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: sourceLayerId,
    minZoom: lineMinZoom,
    color: .literal(contours.lineColor),
    width: Expression.select<num>(<(Expression<bool>, Expression<num>)>[
      (_major(), const .literal(1.1)),
    ], fallback: const .literal(0.5)),
  );

  /// Les altitudes, dans la police [font] : voir [pdlContourLabelFont].
  static SymbolStyleLayer labelLayer({
    required String id,
    required String sourceId,
    required PdlContours contours,
    required List<String> font,
  }) => SymbolStyleLayer(
    id: id,
    sourceId: sourceId,
    sourceLayerId: sourceLayerId,
    minZoom: labelMinZoom,
    filter: _major(),
    placement: const .literal(SymbolPlacement.line),
    textField: Expression.raw(<Object?>[
      'concat',
      <Object?>[
        'to-string',
        <Object?>[
          'round',
          <Object?>[
            '/',
            <Object?>['get', elevationProperty],
            contours.metersPerUnit,
          ],
        ],
      ],
      ' ${contours.unitSymbol}',
    ]),
    textFont: .literal(font),
    // 45° par défaut, ce qui écarte presque toutes les altitudes : en montagne
    // les courbes sont trop sinueuses. Au-delà de 90°, les chiffres s'empilent
    // (comparé sur simulateur, MOB-252).
    textMaxAngle: const .literal(90),
    textSize: const .literal(10),
    textColor: .literal(contours.textColor),
    textHaloColor: .literal(contours.haloColor),
    textHaloWidth: const .literal(1),
  );
}

/// La couche sous laquelle poser les courbes : le premier libellé **du fond**,
/// pour que les noms de lieux restent lisibles et que tout ce que l'app ajoute
/// reste au-dessus. `null` = au sommet, quand le fond n'a pas de libellé.
///
/// [ownPrefix] écarte nos propres couches, encore dans la pile lors d'une
/// nouvelle pose.
String? contoursBelowLayerId(
  Iterable<StyleLayer> layers, {
  required String ownPrefix,
}) {
  for (final StyleLayer layer in layers) {
    if (layer.type == 'symbol' && !layer.id.startsWith(ownPrefix)) {
      return layer.id;
    }
  }
  return null;
}

/// La police des altitudes : celle du premier libellé du fond qui en nomme une,
/// ou `null` pour ne rien écrire.
///
/// Un fond raster n'a pas de police du tout, et chaque fond vectoriel sert les
/// siennes : on emprunte plutôt que d'en nommer une qu'il ne sert peut-être pas.
List<String>? pdlContourLabelFont(
  Iterable<StyleLayer> layers, {
  required String ownPrefix,
}) {
  for (final StyleLayer layer in layers) {
    if (layer is! SymbolStyleLayer || layer.id.startsWith(ownPrefix)) continue;
    // Lu dans le JSON : `textFont` rendrait la police par défaut de la
    // spécification quand la couche n'en nomme aucune.
    final Object? layout = layer.toJson()['layout'];
    if (layout is! Map || !layout.containsKey('text-font')) continue;
    if (layer.textFont case Literal<List<String>>(:final List<String> value)
        when value.isNotEmpty) {
      return value;
    }
  }
  return null;
}
