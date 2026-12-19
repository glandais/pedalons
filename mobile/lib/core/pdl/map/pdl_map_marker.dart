import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/pdl_tokens.dart';
import 'pdl_map_obstacles.dart';

/// Un marqueur Flutter posé sur la carte : une position, un widget, et un
/// toucher qui rend son [id] (`PdlMap.onMarkerTapped`).
///
/// Générique : `core/pdl` ne sait pas ce qu'il montre — une pastille météo,
/// une goutte de pluie. L'écran construit le [child] avec ses jetons et ses
/// textes traduits, et fournit le [semanticLabel] que le lecteur d'écran
/// annonce.
///
/// **Égalité de valeur** sur ce qui identifie, place et annonce le marqueur —
/// [id], [lon], [lat], [size], [alignment], [semanticLabel] —, pas sur
/// [child] : l'égalité d'un `Widget` est son identité, et un écran qui
/// reconstruit ses marqueurs à chaque `build` les verrait tous changer. Le
/// libellé décrit ce que montre le widget : un contenu qui change change
/// aussi son libellé.
@immutable
class PdlMapMarker {
  const PdlMapMarker({
    required this.id,
    required this.lon,
    required this.lat,
    required this.size,
    required this.semanticLabel,
    required this.child,
    this.alignment = Alignment.center,
    this.rank,
  });

  /// Identité stable, rendue au toucher.
  final String id;
  final double lon;
  final double lat;

  /// La taille **visuelle** du [child]. La cible tactile, elle, ne descend
  /// jamais sous `PdlMetrics.tapTarget` : voir [PdlMapMarkerTarget].
  final Size size;

  /// Le point d'accroche du marqueur sur sa position : `center` le centre
  /// sur le point, `bottomCenter` le pose au-dessus, `topCenter` en dessous.
  final Alignment alignment;

  /// Qui cède la place quand la carte manque de place ([layoutMarkerBoxes]) :
  /// `null` reste toujours affiché, un rang bas passe avant un rang haut.
  final int? rank;

  /// Ce que le lecteur d'écran annonce : le marqueur est un bouton.
  final String semanticLabel;

  final Widget child;

  /// La boîte posée sur la carte : la taille visuelle, élargie à la cible
  /// tactile.
  Size get targetSize => Size(
    math.max(size.width, PdlMetrics.tapTarget),
    math.max(size.height, PdlMetrics.tapTarget),
  );

  @override
  bool operator ==(Object other) =>
      other is PdlMapMarker &&
      other.id == id &&
      other.lon == lon &&
      other.lat == lat &&
      other.size == size &&
      other.alignment == alignment &&
      other.rank == rank &&
      other.semanticLabel == semanticLabel;

  @override
  int get hashCode =>
      Object.hash(id, lon, lat, size, alignment, rank, semanticLabel);
}

/// L'écart laissé entre deux marqueurs que [spreadMarkerBoxes] écarte.
const double pdlMarkerGap = 4;

/// La boîte **visuelle** de [marker] quand son point tombe en [at] à l'écran,
/// accrochée selon son [PdlMapMarker.alignment] — comme la pose `WidgetLayer`.
Rect pdlMarkerBox(PdlMapMarker marker, Offset at) => Rect.fromLTWH(
  at.dx - marker.size.width / 2 * (marker.alignment.x + 1),
  at.dy - marker.size.height / 2 * (marker.alignment.y + 1),
  marker.size.width,
  marker.size.height,
);

/// De combien déplacer chaque boîte, en pixels d'écran, pour qu'aucune n'en
/// recouvre une autre (ledger `MOB-104`, `MOB-109`, le pendant de `WEB-128` et
/// `WEB-131`).
///
/// Chaque boîte recouverte glisse **à l'horizontale**, à sa hauteur, du
/// minimum qui la dégage, dans l'ordre de la liste : la première d'un
/// recouvrement reste sur son point, la suivante passe du côté où elle est
/// déjà, à droite à égalité (le départ d'une boucle à gauche de son arrivée).
/// Pas de rangée commune : sur un long parcours nord-sud dézoomé, chaque
/// pastille touche la suivante, et une rangée les emporterait toutes hors de
/// l'écran, loin de leur point ; elles se répartissent ainsi de part et
/// d'autre du tracé.
///
/// Bord à bord ne compte pas, [gap] ne sert qu'à l'écart posé. Une boîte seule
/// ne bouge pas, et aucune autre ne vient se poser sur elle. Une goutte posée
/// **sous** son point ne touche pas la pastille posée au-dessus : elles restent
/// où elles sont.
List<Offset> spreadMarkerBoxes(List<Rect> boxes, {double gap = pdlMarkerGap}) =>
    _spread(boxes, List<_MarkerRoom?>.filled(boxes.length, null), gap: gap);

/// [spreadMarkerBoxes], chaque boîte gardée dans sa place ([rooms]) : un
/// glissement qui en sortirait est essayé de l'autre côté, puis en hauteur.
List<Offset> _spread(
  List<Rect> boxes,
  List<_MarkerRoom?> rooms, {
  double gap = pdlMarkerGap,
}) {
  final List<Rect> placed = <Rect>[];
  final List<int> pending = <int>[];
  for (int i = 0; i < boxes.length; i++) {
    bool alone = true;
    for (int j = 0; j < boxes.length && alone; j++) {
      alone = j == i || !boxes[i].overlaps(boxes[j]);
    }
    if (alone) {
      placed.add(boxes[i]);
    } else {
      pending.add(i);
    }
  }

  /// Le déplacement minimal de [box] vers la droite, ou vers la gauche.
  double clear(Rect box, List<Rect> taken, {required bool right}) {
    double dx = 0;
    while (true) {
      final Rect moved = box.shift(Offset(dx, 0));
      final int hit = taken.indexWhere(moved.overlaps);
      if (hit < 0) return dx;
      dx = right
          ? taken[hit].right + gap - box.left
          : taken[hit].left - gap - box.right;
    }
  }

  final List<Offset> shifts = List<Offset>.filled(boxes.length, Offset.zero);
  final List<int> done = <int>[];
  for (final int i in pending) {
    final Rect box = boxes[i];
    final _MarkerRoom? room = rooms[i];
    final List<Rect> taken = <Rect>[...placed, ...?room?.obstacles];
    final double toRight = clear(box, taken, right: true);
    final double toLeft = clear(box, taken, right: false);
    final List<double> sides = toLeft.abs() < toRight.abs()
        ? <double>[toLeft, toRight]
        : <double>[toRight, toLeft];
    Offset? shift;
    for (final double dx in sides) {
      if (room != null && !room.holds(box.shift(Offset(dx, 0)))) continue;
      shift = Offset(dx, 0);
      break;
    }
    // Aucun des deux côtés : la place libre la plus proche, en hauteur aussi.
    // Aucune place du tout, la boîte reste : se toucher vaut mieux que sortir.
    if (shift == null) {
      final Rect? free = _nearestFree(box, room!.zone, taken, gap: gap);
      shift = free == null ? Offset.zero : free.topLeft - box.topLeft;
    }
    shifts[i] = shift;
    // Le bord a fait passer la boîte devant celle qu'elle suivait : les deux
    // échangent leur place, et le départ d'une boucle reste à gauche de son
    // arrivée.
    if (room != null) {
      for (final int j in done) {
        final Rect mine = box.shift(shifts[i]);
        final Rect other = boxes[j].shift(shifts[j]);
        if (box.size != boxes[j].size ||
            !box.overlaps(boxes[j]) ||
            box.left < boxes[j].left ||
            mine.top != other.top ||
            mine.left >= other.left ||
            !room.holds(other) ||
            !(rooms[j]?.holds(mine) ?? true)) {
          continue;
        }
        shifts[i] = other.topLeft - box.topLeft;
        shifts[j] = mine.topLeft - boxes[j].topLeft;
        break;
      }
    }
    done.add(i);
    // `placed` ne garde que des places prises : un échange ne les change pas.
    placed.add(box.shift(shift));
  }
  return shifts;
}

/// La place laissée aux marqueurs d'une carte (docs/LEDGER_*.md MOB-201) : la
/// vue, ce que ses bords retiennent, et les commandes posées dessus.
@immutable
class PdlMarkerSpace {
  const PdlMarkerSpace({
    required this.view,
    this.insets = EdgeInsets.zero,
    this.obstacles = const <Rect>[],
    this.covers = const <Rect>[],
  });

  final Size view;

  /// Ce que les bords retiennent : une marge, la zone sûre, ce qui occupe le
  /// bas.
  final EdgeInsets insets;

  /// Les commandes, le crédit, l'échelle, les points de départ et d'arrivée.
  final List<Rect> obstacles;

  /// Les panneaux ouverts ([PdlMapObstacle.covers]) : un marqueur ne s'en
  /// écarte que si son point n'est pas dessous.
  final List<Rect> covers;

  /// La place d'un marqueur accroché en [point], ou `null` si son point est hors
  /// de la vue : il sort alors de l'écran avec lui, au lieu de rester collé au
  /// bord. Un point visible mais hors de la place libre — sous le tiroir du
  /// bas, contre un bord — l'élargit jusqu'à lui, sans quoi la pastille
  /// s'éloignerait de son point puis sauterait quand il sort.
  _MarkerRoom? _roomFor(Offset point) {
    final Rect frame = Offset.zero & view;
    if (!frame.contains(point)) return null;
    return _MarkerRoom(
      insets.deflateRect(frame).expandToInclude(point & Size.zero),
      <Rect>[
        ...obstacles,
        for (final Rect c in covers)
          if (!c.contains(point)) c,
      ],
    );
  }
}

class _MarkerRoom {
  const _MarkerRoom(this.zone, this.obstacles);

  final Rect zone;
  final List<Rect> obstacles;

  bool holds(Rect box) =>
      _within(box, zone) && !obstacles.any((Rect o) => o.overlaps(box));

  /// [box] ramenée dans la place, au plus près. Sans place libre, seulement
  /// dans les bords.
  Rect settle(Rect box) {
    if (holds(box)) return box;
    return _nearestFree(box, zone, obstacles) ?? _clamped(box, zone);
  }
}

/// Une tolérance pour les arrondis : une boîte posée au ras du bord y tient.
bool _within(Rect box, Rect zone) =>
    box.left >= zone.left - precisionErrorTolerance &&
    box.top >= zone.top - precisionErrorTolerance &&
    box.right <= zone.right + precisionErrorTolerance &&
    box.bottom <= zone.bottom + precisionErrorTolerance;

/// [box] ramenée dans [zone] ; centrée sur l'axe où elle est plus grande.
Rect _clamped(Rect box, Rect zone) {
  double axis(double start, double extent, double from, double to) =>
      extent > to - from
      ? (from + to - extent) / 2
      : start.clamp(from, to - extent);
  return Offset(
        axis(box.left, box.width, zone.left, zone.right),
        axis(box.top, box.height, zone.top, zone.bottom),
      ) &
      box.size;
}

/// La place la plus proche de [box] dans [zone], hors de [taken] ; `null` s'il
/// n'y en a pas. La plus proche touche toujours un bord de la zone ou d'une
/// place prise : seules ces positions sont essayées.
Rect? _nearestFree(
  Rect box,
  Rect zone,
  List<Rect> taken, {
  double gap = pdlMarkerGap,
}) {
  final Rect start = _clamped(box, zone);
  Rect? best;
  double bestDistance = double.infinity;
  final List<double> tops = <double>[
    start.top,
    for (final Rect t in taken) ...<double>[
      t.top - gap - box.height,
      t.bottom + gap,
    ],
  ];
  for (final double left in <double>[
    start.left,
    for (final Rect t in taken) ...<double>[
      t.left - gap - box.width,
      t.right + gap,
    ],
  ]) {
    for (final double top in tops) {
      final Rect at = Offset(left, top) & box.size;
      final double distance = (at.topLeft - box.topLeft).distanceSquared;
      if (distance >= bestDistance ||
          !_within(at, zone) ||
          taken.any(at.overlaps)) {
        continue;
      }
      best = at;
      bestDistance = distance;
    }
  }
  return best;
}

/// L'écart minimal gardé autour d'un marqueur qui peut céder sa place.
const double pdlMarkerClearance = 16;

/// Ce que devient chaque boîte à ce zoom (ledger `MOB-117`, le pendant de
/// `WEB-142`) : `null` si elle est masquée, sinon son déplacement.
///
/// Une boîte de rang `null` reste toujours, écartée des autres de sa sorte par
/// [spreadMarkerBoxes]. Les autres sont essayées par rang, puis dans l'ordre
/// de la liste : chacune n'est gardée que si rien de déjà posé ne se trouve à
/// moins de [clearance], et les autres ne la font jamais bouger.
///
/// Avec [space] et [points] (le point de chaque marqueur à l'écran), chaque
/// boîte est d'abord ramenée, au plus près, dans la place libre de la carte :
/// ni coupée par un bord, ni sous une commande (ledger `MOB-201`).
List<Offset?> layoutMarkerBoxes(
  List<Rect> boxes,
  List<int?> ranks, {
  double clearance = pdlMarkerClearance,
  PdlMarkerSpace? space,
  List<Offset>? points,
}) {
  assert(space == null || points?.length == boxes.length);
  final List<_MarkerRoom?> rooms = <_MarkerRoom?>[
    for (int i = 0; i < boxes.length; i++) space?._roomFor(points![i]),
  ];
  final List<Rect> homes = <Rect>[
    for (int i = 0; i < boxes.length; i++)
      rooms[i]?.settle(boxes[i]) ?? boxes[i],
  ];
  final List<int> required = <int>[
    for (int i = 0; i < boxes.length; i++)
      if (ranks[i] == null) i,
  ];
  final List<Offset> spread = _spread(
    <Rect>[for (final int i in required) homes[i]],
    <_MarkerRoom?>[for (final int i in required) rooms[i]],
  );
  final List<Offset?> result = List<Offset?>.filled(boxes.length, null);
  final List<Rect> placed = <Rect>[];
  for (int k = 0; k < required.length; k++) {
    final int i = required[k];
    final Rect at = homes[i].shift(spread[k]);
    result[i] = at.topLeft - boxes[i].topLeft;
    placed.add(at);
  }
  // `sort` n'étant pas stable, l'indice départage les rangs égaux.
  final List<int> candidates =
      <int>[
        for (int i = 0; i < boxes.length; i++)
          if (ranks[i] != null) i,
      ]..sort((int a, int b) {
        final int byRank = ranks[a]!.compareTo(ranks[b]!);
        return byRank != 0 ? byRank : a.compareTo(b);
      });
  for (final int i in candidates) {
    if (placed.any(homes[i].inflate(clearance).overlaps)) continue;
    result[i] = homes[i].topLeft - boxes[i].topLeft;
    placed.add(homes[i]);
  }
  return result;
}

/// Le cap de la carte sous un [PdlMapMarker] : degrés, sens horaire, 0 =
/// nord en haut. [PdlMap] le pose autour de chaque marqueur, que MapLibre
/// garde droit à l'écran quand la carte tourne : un dessin qui montre une
/// direction **absolue** (une flèche de vent) retranche ce cap pour rester
/// juste. Hors d'une carte, 0.
class PdlMapBearing extends InheritedWidget {
  const PdlMapBearing({super.key, required this.bearing, required super.child});

  final double bearing;

  /// Le cap de la carte qui entoure [context], 0 hors d'une carte. Le widget
  /// qui le lit se reconstruit quand la carte tourne.
  static double of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PdlMapBearing>()?.bearing ?? 0;

  @override
  bool updateShouldNotify(PdlMapBearing oldWidget) =>
      oldWidget.bearing != bearing;
}

/// La cible d'un [PdlMapMarker] : au moins 44 × 44, le visuel accroché dans
/// la boîte selon [PdlMapMarker.alignment] — une pastille posée au-dessus de
/// son point garde son bas sur le point —, un bouton pour le lecteur d'écran.
///
/// Sans [onTap], le marqueur n'est qu'une image : ni bouton, ni toucher.
class PdlMapMarkerTarget extends StatelessWidget {
  const PdlMapMarkerTarget({super.key, required this.marker, this.onTap});

  final PdlMapMarker marker;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Size box = marker.targetSize;
    return Semantics(
      container: true,
      button: onTap != null,
      label: marker.semanticLabel,
      onTap: onTap,
      child: ExcludeSemantics(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: SizedBox.fromSize(
            size: box,
            child: Align(
              alignment: marker.alignment,
              child: SizedBox.fromSize(size: marker.size, child: marker.child),
            ),
          ),
        ),
      ),
    );
  }
}
