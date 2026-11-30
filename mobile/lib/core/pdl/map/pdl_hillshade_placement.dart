/// Types de couche qui ne sont qu'un aplat : l'ombrage se pose au-dessus.
const Set<String> pdlFlatLayerTypes = <String>{
  'background',
  'fill',
  'raster',
  'hillshade',
};

/// La couche sous laquelle poser l'ombrage du relief, ou `null` = au sommet.
///
/// [layers] est la pile du style, **du bas vers le haut**. Règle (identique au
/// web, `docs/LEDGER_*.md BRAND-12`) :
/// - la couche [selfId] (l'ombrage lui-même) est ignorée ;
/// - [anchor], servi par le fond, présent dans le style → sous cette couche ;
/// - sinon sous la première couche qui n'est pas un aplat
///   ([pdlFlatLayerTypes]) : noms, routes, eau et courbes restent lisibles ;
/// - aucune → `null`, au sommet.
String? hillshadeBelowLayerId(
  Iterable<({String id, String type})> layers, {
  String? anchor,
  String? selfId,
}) {
  final List<({String id, String type})> stack = <({String id, String type})>[
    for (final ({String id, String type}) l in layers)
      if (l.id != selfId) l,
  ];
  if (anchor != null &&
      stack.any((({String id, String type}) l) => l.id == anchor)) {
    return anchor;
  }
  for (final ({String id, String type}) l in stack) {
    if (!pdlFlatLayerTypes.contains(l.type)) return l.id;
  }
  return null;
}
