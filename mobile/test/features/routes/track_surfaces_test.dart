import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/pdl/elevation/elevation_samples.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/features/routes/domain/route_elevation_builder.dart';
import 'package:pedalons/features/routes/domain/track_slope_colors.dart';
import 'package:pedalons/features/routes/domain/track_surfaces.dart';

/// Le revêtement le long d'un parcours (ledger `MOB-81`) : la logique du site
/// (`trackSurface.ts`), mêmes bornes.
SurfaceSpanDto span(double from, double to, TrackSurface surface) =>
    SurfaceSpanDto(from: from, to: to, surface: surface);

/// Une piste G3DM : un sommet tous les [step] mètres, `M` repartant de zéro.
TrackDto track({
  required int vertices,
  double step = 100,
  double lat = 45,
  String? state = 'READY',
  List<SurfaceSpanDto>? spans,
}) => TrackDto(
  line: GeoJsonLineString(
    type: GeoJsonLineStringTypeType.lineString,
    coordinates: <List<double>>[
      for (int i = 0; i < vertices; i++)
        <double>[5, lat + i * step / 111195, 100, i * step],
    ],
  ),
  climbs: const <ClimbDto>[],
  surfaceState: state,
  surfaces: spans,
);

void main() {
  final List<SurfaceSpanDto> spans = <SurfaceSpanDto>[
    span(0, 100, TrackSurface.paved),
    span(100, 300, TrackSurface.gravel),
  ];

  group('classAtDistance', () {
    test('une borne appartient à la plage qui y commence', () {
      expect(classAtDistance(spans, 0), TrackClass.paved);
      expect(classAtDistance(spans, 99.9), TrackClass.paved);
      expect(classAtDistance(spans, 100), TrackClass.gravel);
      expect(classAtDistance(spans, 300), TrackClass.gravel);
    });

    test('hors plages, sans plages ou liste vide : inconnu', () {
      expect(classAtDistance(spans, -1), TrackClass.unknown);
      expect(classAtDistance(spans, 300.1), TrackClass.unknown);
      expect(classAtDistance(null, 10), TrackClass.unknown);
      expect(classAtDistance(const <SurfaceSpanDto>[], 10), TrackClass.unknown);
    });
  });

  group('trafic sur l\'asphalte (ledger `MOB-305`)', () {
    SurfaceSpanDto paved(double from, double to, String? traffic) =>
        SurfaceSpanDto(
          from: from,
          to: to,
          surface: TrackSurface.paved,
          traffic: traffic,
        );

    test('le niveau remplace « Asphalte », et lui seul', () {
      expect(TrackClass.of(paved(0, 1, 'CALM')), TrackClass.calm);
      expect(TrackClass.of(paved(0, 1, 'MODERATE')), TrackClass.moderate);
      expect(TrackClass.of(paved(0, 1, 'BUSY')), TrackClass.busy);
      expect(TrackClass.of(paved(0, 1, 'HEAVY')), TrackClass.heavy);
      expect(TrackClass.of(paved(0, 1, null)), TrackClass.paved);
      expect(
        TrackClass.of(paved(0, 1, 'BUSY').copyWith(surface: TrackSurface.dirt)),
        TrackClass.dirt,
      );
    });

    test('un niveau ou un revêtement d\'une version suivante', () {
      expect(TrackClass.of(paved(0, 1, 'SOMETHING_NEW')), TrackClass.paved);
      expect(
        TrackClass.of(span(0, 1, TrackSurface.$unknown)),
        TrackClass.unknown,
      );
    });

    test('parts, traits et tiretés, dans l\'ordre de la légende', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(
          vertices: 5,
          spans: <SurfaceSpanDto>[
            paved(0, 100, 'HEAVY'),
            span(100, 200, TrackSurface.gravel),
            paved(200, 300, 'CALM'),
            paved(300, 400, 'HEAVY'),
          ],
        ),
      ];
      expect(
        surfaceShares(tracks)
            .map((TrackSurfaceShare s) => (s.trackClass, s.length)),
        <(TrackClass, double)>[
          (TrackClass.calm, 100),
          (TrackClass.heavy, 200),
          (TrackClass.gravel, 100),
        ],
      );
      expect(surfaceSegmentColors(tracks, MapPalette.dark), <Color>[
        MapPalette.dark.traffic(TrackTraffic.heavy),
        MapPalette.dark.surface(TrackSurface.gravel),
        MapPalette.dark.traffic(TrackTraffic.calm),
        MapPalette.dark.traffic(TrackTraffic.heavy),
      ]);
      expect(surfaceSegmentDashes(tracks), <bool>[false, true, false, false]);
    });
  });

  group('hasTrackSurfaces / trackSurfacesPending', () {
    test('prêt avec des plages', () {
      expect(
        hasTrackSurfaces(<TrackDto>[track(vertices: 4, spans: spans)]),
        isTrue,
      );
      expect(
        trackSurfacesPending(<TrackDto>[track(vertices: 4, spans: spans)]),
        isFalse,
      );
    });

    test('prêt sans plage, absent ou indisponible : rien', () {
      for (final TrackDto t in <TrackDto>[
        track(vertices: 4, spans: const <SurfaceSpanDto>[]),
        track(vertices: 4, state: null),
        track(vertices: 4, state: 'UNAVAILABLE'),
      ]) {
        expect(hasTrackSurfaces(<TrackDto>[t]), isFalse);
        expect(trackSurfacesPending(<TrackDto>[t]), isFalse);
      }
    });

    test('en cours seulement quand aucune piste n\'est prête', () {
      final TrackDto pending = track(vertices: 4, state: 'PENDING');
      expect(trackSurfacesPending(<TrackDto>[pending]), isTrue);
      expect(
        trackSurfacesPending(<TrackDto>[
          pending,
          track(vertices: 4, spans: spans),
        ]),
        isFalse,
      );
    });
  });

  group('segmentClasses', () {
    test('une classe par segment, lue au milieu', () {
      final List<TrackClass>? s = segmentClasses(<TrackDto>[
        track(vertices: 4, spans: spans),
      ]);
      expect(s, <TrackClass>[
        TrackClass.paved,
        TrackClass.gravel,
        TrackClass.gravel,
      ]);
    });

    test('autant que segmentCount, une piste non prête est inconnue', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(vertices: 4, spans: spans),
        track(vertices: 3, state: 'PENDING'),
      ];
      final List<TrackClass>? s = segmentClasses(tracks);
      expect(s, hasLength(segmentCount(tracks.map((t) => t.line.coordinates))));
      expect(s!.sublist(3), <TrackClass>[
        TrackClass.unknown,
        TrackClass.unknown,
      ]);
    });

    test('null sans aucune piste prête', () {
      expect(
        segmentClasses(<TrackDto>[track(vertices: 4, state: 'PENDING')]),
        isNull,
      );
      expect(segmentClasses(const <TrackDto>[]), isNull);
    });

    test('un sommet sans mesure M : inconnu', () {
      const TrackDto t = TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            <double>[5, 45, 100],
            <double>[5, 45.001, 100],
          ],
        ),
        climbs: <ClimbDto>[],
        surfaceState: 'READY',
        surfaces: <SurfaceSpanDto>[
          SurfaceSpanDto(from: 0, to: 100, surface: TrackSurface.paved),
        ],
      );
      expect(segmentClasses(const <TrackDto>[t]), <TrackClass>[
        TrackClass.unknown,
      ]);
    });
  });

  test(
    'surfaceShares : ordre de la légende, parts, classes vides retirées',
    () {
      final List<TrackSurfaceShare> shares = surfaceShares(<TrackDto>[
        track(
          vertices: 5,
          spans: <SurfaceSpanDto>[
            span(0, 100, TrackSurface.offNetwork),
            span(100, 300, TrackSurface.gravel),
            span(300, 400, TrackSurface.paved),
          ],
        ),
        track(vertices: 3, state: 'PENDING'),
      ]);

      expect(shares.map((s) => s.trackClass), <TrackClass>[
        TrackClass.paved,
        TrackClass.gravel,
        TrackClass.offNetwork,
      ]);
      expect(shares.map((s) => s.length), <double>[100, 200, 100]);
      expect(shares.map((s) => s.share), <double>[0.25, 0.5, 0.25]);
      expect(surfaceShares(const <TrackDto>[]), isEmpty);
    },
  );

  group('barClasses', () {
    ElevationSamples samples(List<TrackDto> tracks, int bars) =>
        elevationSamplesFromLines(
          tracks.map((t) => t.line.coordinates),
          targetBars: bars,
        )!;

    test('une barre par segment', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(vertices: 4, spans: spans),
      ];
      expect(barClasses(samples(tracks, 3), tracks), <TrackClass?>[
        TrackClass.paved,
        TrackClass.gravel,
        TrackClass.gravel,
      ]);
    });

    test('la classe dominante d\'une barre qui couvre plusieurs segments', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(vertices: 4, spans: spans),
      ];
      // [0, 150] : 100 m d'asphalte contre 50 m de gravier.
      expect(barClasses(samples(tracks, 2), tracks), <TrackClass?>[
        TrackClass.paved,
        TrackClass.gravel,
      ]);
    });

    test('le pont entre deux pistes ne compte pas', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(
          vertices: 2,
          spans: <SurfaceSpanDto>[span(0, 100, TrackSurface.paved)],
        ),
        track(
          vertices: 2,
          lat: 45.0018,
          spans: <SurfaceSpanDto>[span(0, 100, TrackSurface.gravel)],
        ),
      ];
      final List<TrackClass?> bars = barClasses(samples(tracks, 3), tracks);
      expect(bars, <TrackClass?>[TrackClass.paved, null, TrackClass.gravel]);
    });

    test('une piste non prête est inconnue', () {
      final List<TrackDto> tracks = <TrackDto>[
        track(
          vertices: 3,
          spans: <SurfaceSpanDto>[span(0, 200, TrackSurface.dirt)],
        ),
        track(vertices: 3, lat: 45.0030, state: 'PENDING'),
      ];
      final List<TrackClass?> bars = barClasses(samples(tracks, 5), tracks);
      expect(bars.first, TrackClass.dirt);
      expect(bars.last, TrackClass.unknown);
    });
  });

  test('surfaceSegmentColors rend le trait de chaque classe', () {
    final List<Color>? colors = surfaceSegmentColors(<TrackDto>[
      track(vertices: 4, spans: spans),
    ], MapPalette.light);
    expect(colors, <Color>[
      MapPalette.light.surface(TrackSurface.paved),
      MapPalette.light.surface(TrackSurface.gravel),
      MapPalette.light.surface(TrackSurface.gravel),
    ]);
  });

  test('surfaceSegmentColors suit la palette du ton qu\'on lui donne', () {
    final List<TrackDto> tracks = <TrackDto>[track(vertices: 4, spans: spans)];
    expect(surfaceSegmentColors(tracks, MapPalette.dark), <Color>[
      MapPalette.dark.surface(TrackSurface.paved),
      MapPalette.dark.surface(TrackSurface.gravel),
      MapPalette.dark.surface(TrackSurface.gravel),
    ]);
  });

  // MOB-264, plan §3.3 (S1) : le revêtement de la seule montée.
  group('surfaceSharesInRange', () {
    final TrackDto t = track(
      vertices: 3,
      spans: <SurfaceSpanDto>[
        span(0, 10100, TrackSurface.paved),
        span(10100, 10600, TrackSurface.gravel),
        span(10600, 20000, TrackSurface.paved),
      ],
    );

    test('S1 : les plages sont rognées à l\'intervalle', () {
      final List<TrackSurfaceShare> shares = surfaceSharesInRange(
        t,
        10000,
        12000,
      );
      expect(shares.map((TrackSurfaceShare s) => s.trackClass), <TrackClass>[
        TrackClass.paved,
        TrackClass.gravel,
      ]);
      expect(shares.map((TrackSurfaceShare s) => s.length), <double>[
        1500,
        500,
      ]);
      expect(shares.map((TrackSurfaceShare s) => s.share), <double>[
        0.75,
        0.25,
      ]);
    });

    test('hors de toute plage, ou piste pas prête : rien', () {
      expect(surfaceSharesInRange(t, 30000, 31000), isEmpty);
      expect(
        surfaceSharesInRange(
          track(
            vertices: 3,
            state: 'PENDING',
            spans: <SurfaceSpanDto>[span(0, 100, TrackSurface.paved)],
          ),
          0,
          100,
        ),
        isEmpty,
      );
    });
  });
}
