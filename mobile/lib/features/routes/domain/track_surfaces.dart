import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/foundation.dart';

import '../../../api/generated/export.dart';
import '../../../core/pdl/elevation/elevation_samples.dart';
import '../../../core/theme/map_colors.generated.dart';

/// Le revêtement le long d'un parcours (`MOB-81`) : la logique du site
/// (`frontend/src/lib/trackSurface.ts`), en Dart.
///
/// Les plages (`TrackDto.surfaces`) sont en **mètres le long de la piste**, la
/// mesure `M` des coordonnées G3DM repart de zéro sur chaque piste : un
/// segment se lit à son milieu sur `M`, sans passer par le [PolylineIndex].

/// Ce qui colore le tracé d'un parcours — et son profil, qui ne connaît que
/// la pente et le revêtement (ledger `MOB-105`) : la pente des montées, le
/// revêtement, le vent d'un leg météo (mode « Météo ») ou la pente équivalente
/// qui y ajoute le vent (mode « Difficulté », ledger `WEB-247`). Voir
/// `route_color_mode.dart` pour les modes proposés et le repli.
enum RouteColorBy { grade, surface, wind, difficulty }

extension RouteColorByWind on RouteColorBy {
  /// Météo ou Difficulté : la prévision du leg est sur la carte (pastilles,
  /// légende, crédit).
  bool get usesWind =>
      this == RouteColorBy.wind || this == RouteColorBy.difficulty;
}

/// Ce qu'une portion dessine, nomme et additionne (docs/LEDGER_*.md MOB-305) :
/// son revêtement, ou le trafic à attendre à la place de l'asphalte quand l'API
/// le dit. L'ordre est celui de la légende, le même qu'au site
/// (`TRACK_CLASSES`).
enum TrackClass {
  calm.traffic(TrackTraffic.calm),
  moderate.traffic(TrackTraffic.moderate),
  busy.traffic(TrackTraffic.busy),
  heavy.traffic(TrackTraffic.heavy),
  paved(TrackSurface.paved),
  pavedRough(TrackSurface.pavedRough),
  gravel(TrackSurface.gravel),
  dirt(TrackSurface.dirt),
  path(TrackSurface.path),
  unknown(TrackSurface.unknown),
  offNetwork(TrackSurface.offNetwork);

  const TrackClass(this.surface) : traffic = null;
  const TrackClass.traffic(TrackTraffic this.traffic)
    : surface = TrackSurface.paved;

  /// La classe d'une plage. Un trafic que ce client ne connaît pas laisse
  /// « Asphalte », un revêtement inconnu se lit « inconnu ».
  factory TrackClass.of(SurfaceSpanDto span) {
    final String? traffic = span.traffic;
    final TrackTraffic? level =
        span.surface == TrackSurface.paved && traffic != null
        ? TrackTraffic.fromJson(traffic)
        : null;
    return values.firstWhere(
      (TrackClass c) => level != null && c.traffic == level,
      orElse: () => values.firstWhere(
        (TrackClass c) => c.traffic == null && c.surface == span.surface,
        orElse: () => unknown,
      ),
    );
  }

  final TrackSurface surface;

  /// Le trafic à attendre, `null` d'une classe qui n'en dit rien.
  final TrackTraffic? traffic;

  /// Le trait de la classe dans [palette].
  Color color(MapPalette palette) => switch (traffic) {
    final TrackTraffic t => palette.traffic(t),
    null => palette.surface(surface),
  };

  /// Ce qui n'est pas de l'asphalte, et l'inconnu, se dessine en tiretés.
  bool get dashed => MapPalette.dashedSurfaces.contains(surface);
}

/// Longueur et part d'une classe de revêtement.
@immutable
class TrackSurfaceShare {
  const TrackSurfaceShare({
    required this.trackClass,
    required this.length,
    required this.share,
  });

  final TrackClass trackClass;

  /// En mètres.
  final double length;

  /// Dans `[0, 1]`.
  final double share;

  @override
  bool operator ==(Object other) =>
      other is TrackSurfaceShare &&
      other.trackClass == trackClass &&
      other.length == length &&
      other.share == share;

  @override
  int get hashCode => Object.hash(trackClass, length, share);

  @override
  String toString() => 'TrackSurfaceShare($trackClass, $length m, $share)';
}

List<SurfaceSpanDto>? _readySpans(TrackDto track) {
  final List<SurfaceSpanDto>? spans = track.surfaces;
  if (track.surfaceState == TrackSurfaceState.ready.json &&
      spans != null &&
      spans.isNotEmpty) {
    return spans;
  }
  return null;
}

/// Au moins une piste a son revêtement.
bool hasTrackSurfaces(List<TrackDto> tracks) =>
    tracks.any((TrackDto t) => _readySpans(t) != null);

/// Aucune piste n'a son revêtement, et au moins une est en cours de calcul.
bool trackSurfacesPending(List<TrackDto> tracks) =>
    !hasTrackSurfaces(tracks) &&
    tracks.any(
      (TrackDto t) => t.surfaceState == TrackSurfaceState.pending.json,
    );

/// La classe à [m] mètres (dichotomie : les plages sont contiguës et triées),
/// `unknown` hors plages. Une borne appartient à la plage qui y commence.
TrackClass classAtDistance(List<SurfaceSpanDto>? spans, double m) {
  if (spans == null || spans.isEmpty) return TrackClass.unknown;
  int lo = 0;
  int hi = spans.length - 1;
  while (lo <= hi) {
    final int mid = (lo + hi) >> 1;
    final SurfaceSpanDto span = spans[mid];
    if (m < span.from) {
      hi = mid - 1;
    } else if (m > span.to || (m == span.to && mid < spans.length - 1)) {
      lo = mid + 1;
    } else {
      return TrackClass.of(span);
    }
  }
  return TrackClass.unknown;
}

/// La classe de chaque segment de [coords] (une de moins que de sommets),
/// lue au milieu du segment sur la mesure `M` ; `unknown` sans plages ou sans
/// `M`.
List<TrackClass> _lineSegments(
  List<SurfaceSpanDto>? spans,
  List<List<double>> coords,
) => <TrackClass>[
  for (int i = 1; i < coords.length; i++)
    spans == null || coords[i - 1].length < 4 || coords[i].length < 4
        ? TrackClass.unknown
        : classAtDistance(spans, (coords[i - 1][3] + coords[i][3]) / 2),
];

/// Une classe par segment des lignes aplaties, dans l'ordre (autant que
/// `segmentCount`). `null` quand aucune piste n'a son revêtement.
List<TrackClass>? segmentClasses(List<TrackDto> tracks) {
  if (!hasTrackSurfaces(tracks)) return null;
  return <TrackClass>[
    for (final TrackDto t in tracks)
      ..._lineSegments(_readySpans(t), t.line.coordinates),
  ];
}

/// Les traits de la carte : un par segment ([segmentClasses]), à la couleur
/// de [palette].
List<Color>? surfaceSegmentColors(List<TrackDto> tracks, MapPalette palette) {
  return segmentClasses(tracks)
      ?.map((TrackClass c) => c.color(palette))
      .toList();
}

/// Les segments à tirer ([surfaceSegmentColors] en parallèle) : ce qui n'est
/// pas de l'asphalte, et l'inconnu, se dessine en tiretés aux deux clients.
List<bool>? surfaceSegmentDashes(List<TrackDto> tracks) =>
    segmentClasses(tracks)?.map((TrackClass c) => c.dashed).toList();

/// Longueur et part de chaque classe sur les pistes prêtes, dans l'ordre de la
/// légende, classes vides retirées.
List<TrackSurfaceShare> surfaceShares(List<TrackDto> tracks) {
  final Map<TrackClass, double> lengths = <TrackClass, double>{};
  double total = 0;
  for (final TrackDto t in tracks) {
    for (final SurfaceSpanDto span
        in _readySpans(t) ?? const <SurfaceSpanDto>[]) {
      final double length = span.to - span.from;
      if (length <= 0) continue;
      final TrackClass key = TrackClass.of(span);
      lengths[key] = (lengths[key] ?? 0) + length;
      total += length;
    }
  }
  if (total <= 0) return const <TrackSurfaceShare>[];
  return <TrackSurfaceShare>[
    for (final TrackClass c in TrackClass.values)
      if (lengths.containsKey(c))
        TrackSurfaceShare(
          trackClass: c,
          length: lengths[c]!,
          share: lengths[c]! / total,
        ),
  ];
}

/// La répartition du revêtement sur [from]…[to] (mètres, mesure `M` de
/// [track]) : les plages prêtes rognées à l'intervalle, sommées par classe,
/// classes vides retirées, dans l'ordre de la légende (docs/LEDGER_*.md
/// MOB-264, plan §3.3).
List<TrackSurfaceShare> surfaceSharesInRange(
  TrackDto track,
  double from,
  double to,
) {
  final Map<TrackClass, double> lengths = <TrackClass, double>{};
  double total = 0;
  for (final SurfaceSpanDto span
      in _readySpans(track) ?? const <SurfaceSpanDto>[]) {
    final double length = math.max(
      0.0,
      math.min(span.to.toDouble(), to) - math.max(span.from.toDouble(), from),
    );
    if (length <= 0) continue;
    final TrackClass key = TrackClass.of(span);
    lengths[key] = (lengths[key] ?? 0) + length;
    total += length;
  }
  if (total <= 0) return const <TrackSurfaceShare>[];
  return <TrackSurfaceShare>[
    for (final TrackClass c in TrackClass.values)
      if (lengths.containsKey(c))
        TrackSurfaceShare(
          trackClass: c,
          length: lengths[c]!,
          share: lengths[c]! / total,
        ),
  ];
}

/// La classe de chaque barre du profil : la plus longue des segments qu'elle
/// couvre (égalité : ordre de la légende), sur les mêmes sommets que
/// `elevationPointsFromLines` ; le pont entre deux pistes ne compte pas.
/// `null` d'une barre sans segment couvert.
List<TrackClass?> barClasses(ElevationSamples samples, List<TrackDto> tracks) =>
    barDominant<TrackClass>(
      samples,
      tracks,
      (TrackDto t, List<List<double>> coords) =>
          _lineSegments(_readySpans(t), coords),
      order: TrackClass.values,
    );

/// La valeur de chaque barre du profil : celle des segments qu'elle couvre qui
/// totalise la plus grande longueur, sur les mêmes sommets que
/// `elevationPointsFromLines` ; le pont entre deux pistes ne compte pas.
/// `null` d'une barre sans segment couvert.
///
/// [segmentsOf] rend une valeur par segment des coordonnées d'une piste,
/// coordonnées sans longitude/latitude déjà écartées. Une égalité se tranche
/// par [order] quand il est donné, sinon par la première valeur rencontrée.
/// Sert au revêtement ([barClasses]).
List<T?> barDominant<T extends Object>(
  ElevationSamples samples,
  List<TrackDto> tracks,
  List<T> Function(TrackDto track, List<List<double>> coords) segmentsOf, {
  List<T>? order,
}) {
  final List<T?> segments = _barSegments<T>(tracks, segmentsOf);
  final List<T?> result = <T?>[];
  _walkBars(samples, segments.length, (
    int index,
    ElevationBar bar,
    List<(int, double)> overlaps,
  ) {
    final Map<T, double> weights = <T, double>{};
    for (final (int j, double overlap) in overlaps) {
      final T? s = segments[j];
      if (s != null) weights[s] = (weights[s] ?? 0) + overlap;
    }
    T? best;
    double bestWeight = 0;
    for (final T s in order ?? weights.keys) {
      final double w = weights[s] ?? 0;
      if (w > bestWeight) {
        best = s;
        bestWeight = w;
      }
    }
    result.add(best);
  });
  return result;
}

/// La moyenne, pondérée par la longueur, des valeurs connues des segments que
/// couvre chaque barre du profil (même parcours des segments que
/// [barDominant]) ; `null` quand rien n'est couvert ou quand la longueur
/// inconnue (valeur `null`) dépasse la longueur connue. Le pont entre deux
/// pistes ne compte pour aucune des deux. Sert au vent du profil (Météo et
/// Difficulté, ledger `WEB-245`, `WEB-247`).
List<double?> barMean(
  ElevationSamples samples,
  List<TrackDto> tracks,
  List<double?> Function(TrackDto track, List<List<double>> coords) segmentsOf,
) {
  // Le pont est `null` dans [segments] comme une valeur inconnue : on le
  // distingue en passant par un marqueur.
  final List<double?> segments = <double?>[];
  final List<bool> bridge = <bool>[];
  bool first = true;
  for (final TrackDto t in tracks) {
    final List<List<double>> coords = _coordsOf(t);
    if (coords.isEmpty) continue;
    if (!first) {
      segments.add(null);
      bridge.add(true);
    }
    first = false;
    final List<double?> own = segmentsOf(t, coords);
    segments.addAll(own);
    bridge.addAll(List<bool>.filled(own.length, false));
  }
  final List<double?> result = <double?>[];
  _walkBars(samples, segments.length, (
    int index,
    ElevationBar bar,
    List<(int, double)> overlaps,
  ) {
    double known = 0;
    double unknown = 0;
    double sum = 0;
    for (final (int j, double overlap) in overlaps) {
      if (bridge[j]) continue;
      final double? v = segments[j];
      if (v == null) {
        unknown += overlap;
      } else {
        known += overlap;
        sum += v * overlap;
      }
    }
    result.add(known > 0 && known >= unknown ? sum / known : null);
  });
  return result;
}

/// [barMean] sur des valeurs déjà calculées, une par segment de chaque piste de
/// [tracks] ([perTrack], aux mêmes indices). Des coordonnées écartées (sans
/// longitude/latitude) désaligneraient une liste : sa piste se lit inconnue.
List<double?> barMeanBySegment(
  ElevationSamples samples,
  List<TrackDto> tracks,
  List<List<double?>> perTrack,
) {
  final Map<TrackDto, int> indexOf = Map<TrackDto, int>.identity();
  for (int i = 0; i < tracks.length; i++) {
    indexOf[tracks[i]] = i;
  }
  return barMean(samples, tracks, (TrackDto t, List<List<double>> coords) {
    final int count = coords.length - 1;
    final List<double?> own = perTrack[indexOf[t]!];
    return own.length == count ? own : List<double?>.filled(count, null);
  });
}

/// Les coordonnées d'une piste sans celles qui n'ont ni longitude ni latitude,
/// écartées comme le fait `PolylineIndex.fromLineStrings`.
List<List<double>> _coordsOf(TrackDto t) => <List<double>>[
  for (final List<double> c in t.line.coordinates)
    if (c.length >= 2) c,
];

/// La valeur du segment `j → j+1` de l'index, `null` pour un pont. Les lignes
/// vides sont écartées.
List<T?> _barSegments<T extends Object>(
  List<TrackDto> tracks,
  List<T> Function(TrackDto track, List<List<double>> coords) segmentsOf,
) {
  final List<T?> segments = <T?>[];
  bool first = true;
  for (final TrackDto t in tracks) {
    final List<List<double>> coords = _coordsOf(t);
    if (coords.isEmpty) continue;
    if (!first) segments.add(null);
    first = false;
    segments.addAll(segmentsOf(t, coords));
  }
  return segments;
}

/// Pour chaque barre, les segments qu'elle recouvre : leur indice et la
/// longueur recouverte (strictement positive).
void _walkBars(
  ElevationSamples samples,
  int segmentCount,
  void Function(int index, ElevationBar bar, List<(int, double)> overlaps)
  onBar,
) {
  final List<ElevationPoint> points = samples.points;
  int cursor = 0;
  int index = 0;
  for (final ElevationBar bar in samples.bars) {
    final List<(int, double)> overlaps = <(int, double)>[];
    int j = cursor;
    while (j < points.length - 1 && j < segmentCount) {
      final double segStart = points[j].distance;
      final double segEnd = points[j + 1].distance;
      if (segStart >= bar.end) break;
      final double overlap =
          (segEnd < bar.end ? segEnd : bar.end) -
          (segStart > bar.start ? segStart : bar.start);
      if (overlap > 0) overlaps.add((j, overlap));
      if (segEnd <= bar.end) {
        j++;
        cursor = j;
      } else {
        break;
      }
    }
    onBar(index++, bar, overlaps);
  }
}
