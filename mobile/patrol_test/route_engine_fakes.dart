import 'dart:math' as math;

import 'package:pedalons/api/generated/export.dart';

import 'api/routes_seed.dart' show eastward;

/// The answers of the route generator's engine that the e2e stack cannot give (its
/// osm-route-details has no graph), built from the generated DTOs for `fake_responses.dart`.
/// Mirrors the web suite's `candidates()` (`route-generator.e2e.ts`) and `OFFER` / `proposals()`
/// (`route-retouch.e2e.ts`), placed where the Patrol seeds are: around Grenoble, on the start of
/// `eastward()`.

/// The start of `eastward()` — the team's location in the generator test, the start of the seeded
/// route in the retouch test.
const double kEngineStartLon = 5.7245;
const double kEngineStartLat = 45.1885;

// ── The generator ─────────────────────────────────────────────────────────

/// The lengths of the three generated loops, km: the second, the one the test picks, is the
/// 50 km the generator asks for by default.
const List<double> kGeneratedLoopsKm = <double>[44, 50, 56];

/// Three loops of [kGeneratedLoopsKm] from the team's location, heading east first: circles
/// through the start, centred east of it, one point every ~200 m.
RouteGeneratorResponse generatedLoops() => RouteGeneratorResponse(
  partialCoverage: false,
  candidates: <GeneratedRouteDto>[
    for (int i = 0; i < kGeneratedLoopsKm.length; i++)
      _generated(_loop(kGeneratedLoopsKm[i]), i),
  ],
);

List<(double, double)> _loop(double km) {
  const int count = 240;
  final double radiusM = km * 1000 / (2 * math.pi);
  final double perDegLon = _metresPerDegLon(kEngineStartLat);
  // The centre is due east of the start; the loop leaves eastward along its south side, which is
  // what a « Est » bearing asks for, and comes back from the north.
  final double centreLon = kEngineStartLon + radiusM / perDegLon;
  return <(double, double)>[
    for (int k = 0; k <= count; k++)
      (
        centreLon +
            radiusM * math.cos(math.pi + 2 * math.pi * k / count) / perDegLon,
        kEngineStartLat +
            radiusM *
                math.sin(math.pi + 2 * math.pi * k / count) /
                _metresPerDegLat,
      ),
  ];
}

GeneratedRouteDto _generated(List<(double, double)> line, int index) =>
    GeneratedRouteDto(
      polyline: encodePolyline6(line),
      fingerprint: '0123456789abcdef',
      distanceM: lineLengthM(line),
      ascentM: 520 + index * 80,
      descentM: 520 + index * 80,
      teamShare: <double>[0.8, 0.6, 0.4][index],
      unpavedShare: 0,
      sharedM: 0,
      crossings: 0,
      bounds: boundsOf(line),
    );

// ── The retouch ───────────────────────────────────────────────────────────

/// The seeded route's length: `eastward()`, 80 legs of 50 m.
const double kRetouchOriginalM = 4000;

/// The offer of a route the engine can retouch — the web suite's `OFFER` on the 4 km route:
/// 30 % either way, at least 0.5 km of change.
RouteRetouchOfferDto retouchOffer() => const RouteRetouchOfferDto(
  available: true,
  operations: <RouteRetouchOperation>[
    RouteRetouchOperation.resize,
    RouteRetouchOperation.moveEnd,
  ],
  originalDistanceM: kRetouchOriginalM,
  minDistanceKm: 2.8,
  maxDistanceKm: 5.2,
  minChangeKm: 0.5,
  maxChangeShare: 0.3,
  endSnapM: 500,
  proposalsMax: 3,
  rideType: 'ROAD',
);

/// The offer of a route whose analysis is not finished: « Retoucher » shows, inert.
RouteRetouchOfferDto retouchOfferNotReady() => RouteRetouchOfferDto(
  available: false,
  operations: const <RouteRetouchOperation>[],
  unavailableReason: RouteRetouchUnavailable.notReady.json,
);

/// The detour of each lengthening proposal, metres north of the route: proposal i is
/// `4 km + 2 × detour` long — 5, 5.5 and 6 km.
const List<double> kRetouchDetoursM = <double>[500, 750, 1000];

/// Three lengthenings of the seeded route: it leaves the route at 1.5 km, goes north by the
/// detour, east for 1 km, back south at 2.5 km, and goes on as before. The changed stretch is the
/// detour, the rest is the original, point for point.
RouteRetouchResponse retouchLengthenings(double targetKm) =>
    RouteRetouchResponse(
      operation: RouteRetouchOperation.resize.json!,
      originalDistanceM: kRetouchOriginalM,
      originalAscentM: 200,
      originalDescentM: 0,
      targetDistanceM: targetKm * 1000,
      candidates: <RetouchedRouteDto>[
        for (final double detour in kRetouchDetoursM) _lengthening(detour),
      ],
    );

RetouchedRouteDto _lengthening(double detourM) {
  final List<(double, double)> original = <(double, double)>[
    for (final (double lat, double lon, double _) in eastward()) (lon, lat),
  ];
  // eastward() is a point every 50 m: index 30 is 1.5 km, index 50 is 2.5 km.
  final (double lonA, double latA) = original[30];
  final (double lonD, double _) = original[50];
  final int steps = (detourM / 50).round();
  final double perDegLon = _metresPerDegLon(latA);
  final double north = detourM / _metresPerDegLat;
  final List<(double, double)> line = <(double, double)>[
    ...original.sublist(0, 31),
    for (int k = 1; k <= steps; k++) (lonA, latA + north * k / steps),
    for (int k = 1; k <= 20; k++) (lonA + 50.0 * k / perDegLon, latA + north),
    for (int k = steps - 1; k >= 1; k--) (lonD, latA + north * k / steps),
    ...original.sublist(50),
  ];
  final int startIndex = 30;
  final int endIndex = 30 + steps + 20 + (steps - 1) + 1;
  return RetouchedRouteDto(
    polyline: encodePolyline6(line),
    fingerprint: '0123456789abcdef',
    distanceM: lineLengthM(line),
    ascentM: 200 + detourM / 10,
    descentM: detourM / 10,
    kind: RetouchKind.lengthen.json!,
    variant: RetouchVariant.best.json,
    keptShare: 0.75,
    unmatchedM: 0,
    changed: RetouchedSpanDto(
      fromM: 1500,
      toM: 2500,
      newM: 1000 + 2 * detourM,
      startIndex: startIndex,
      endIndex: endIndex,
      teamShare: 0.5,
      unpavedShare: 0,
      crossings: 0,
    ),
    bounds: boundsOf(line),
  );
}

// ── Geometry ──────────────────────────────────────────────────────────────

const double _metresPerDegLat = 111320;

double _metresPerDegLon(double lat) => 111320 * math.cos(lat * math.pi / 180);

/// A polyline of precision 6, latitude then longitude — the site's `encode2`, the reverse of the
/// app's `decodePolyline6`. [line] is `(lon, lat)`.
String encodePolyline6(List<(double, double)> line) {
  final StringBuffer out = StringBuffer();
  void encode(int value) {
    int v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      out.writeCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out.writeCharCode(v + 63);
  }

  int lastLat = 0;
  int lastLon = 0;
  for (final (double lon, double lat) in line) {
    final int la = (lat * 1e6).round();
    final int lo = (lon * 1e6).round();
    encode(la - lastLat);
    encode(lo - lastLon);
    lastLat = la;
    lastLon = lo;
  }
  return out.toString();
}

/// The length of [line] (`(lon, lat)`), metres, along great circles.
double lineLengthM(List<(double, double)> line) {
  double total = 0;
  for (int i = 1; i < line.length; i++) {
    total += _haversineM(line[i - 1], line[i]);
  }
  return total;
}

double _haversineM((double, double) a, (double, double) b) {
  const double earthM = 6371000;
  double rad(double deg) => deg * math.pi / 180;
  final double dLat = rad(b.$2 - a.$2);
  final double dLon = rad(b.$1 - a.$1);
  final double h =
      math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(a.$2)) *
          math.cos(rad(b.$2)) *
          math.pow(math.sin(dLon / 2), 2);
  return 2 * earthM * math.asin(math.sqrt(h));
}

BoundsDto boundsOf(List<(double, double)> line) => BoundsDto(
  minLon: line.map((p) => p.$1).reduce(math.min),
  maxLon: line.map((p) => p.$1).reduce(math.max),
  minLat: line.map((p) => p.$2).reduce(math.min),
  maxLat: line.map((p) => p.$2).reduce(math.max),
);
