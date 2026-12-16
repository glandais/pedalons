import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/rides/domain/ride_climb_columns.dart';

import '../routes/route_fixtures.dart';
import 'ride_fixtures.dart';

/// Les colonnes de « Cols et montées » sur « Tous » (ledger `MOB-266`).
void main() {
  RideGroupDto group(
    String id,
    int order,
    String? slug, {
    bool joined = false,
  }) => fixtureGroup(id: id, name: id, sortOrder: order, routeSlug: slug);

  RouteDetailDto route(String slug, {int climbs = 0}) => fixtureRouteDetail(
    slug: slug,
    tracks: <TrackDto>[
      TrackDto(
        line: GeoJsonLineString(
          type: GeoJsonLineStringTypeType.lineString,
          coordinates: <List<double>>[
            for (int i = 0; i <= 10; i++)
              <double>[5, 45 + i * 0.009, 300, i * 1000.0],
          ],
        ),
        climbs: <ClimbDto>[
          for (int i = 0; i < climbs; i++)
            ClimbDto(
              startDistance: i * 2000,
              endDistance: i * 2000 + 1000,
              elevationGain: 50,
              averageGradient: 5,
              maxGradient: 7,
              parts: const <ClimbPartDto>[],
            ),
        ],
      ),
    ],
  );

  test(
    'une colonne par parcours, dans l\'ordre du premier groupe qui le roule',
    () {
      final RideDto ride = fixtureRide(
        groups: <RideGroupDto>[
          group('g1', 0, 'long'),
          group('g2', 1, 'court'),
          group('g3', 2, 'moyen'),
        ],
      );
      final List<RideClimbColumn> columns = rideClimbColumns(ride);
      expect(columns.map((RideClimbColumn c) => c.routeSlug), <String?>[
        'long',
        'court',
        'moyen',
      ]);
      expect(columns.map((RideClimbColumn c) => c.colorIndex), <int>[0, 1, 2]);
    },
  );

  test('deux groupes sur un même parcours font une seule colonne', () {
    final RideDto ride = fixtureRide(
      groups: <RideGroupDto>[
        group('g1', 0, 'long'),
        group('g2', 1, 'court'),
        group('g3', 2, 'long'),
      ],
    );
    final List<RideClimbColumn> columns = rideClimbColumns(ride);
    expect(columns, hasLength(2));
    expect(columns.first.groups.map((RideGroupDto g) => g.id), <String>[
      'g1',
      'g3',
    ]);
    expect(columns.last.groups.single.id, 'g2');
  });

  test('un groupe sans parcours a sa propre colonne', () {
    final RideDto ride = fixtureRide(
      groups: <RideGroupDto>[
        group('g1', 0, 'long'),
        group('g2', 1, null),
        group('g3', 2, null),
      ],
    );
    final List<RideClimbColumn> columns = rideClimbColumns(ride);
    expect(columns, hasLength(3));
    expect(columns[1].routeSlug, isNull);
    expect(columns[1].groups.single.id, 'g2');
    expect(columns[2].groups.single.id, 'g3');
  });

  test('rideHasClimbs : faux sans géométrie, faux sans montée, vrai sinon', () {
    final RideDto ride = fixtureRide(
      groups: <RideGroupDto>[group('g1', 0, 'long'), group('g2', 1, null)],
    );
    final List<RideClimbColumn> columns = rideClimbColumns(ride);
    expect(rideHasClimbs(columns, const <String, RouteDetailDto>{}), isFalse);
    expect(
      rideHasClimbs(columns, <String, RouteDetailDto>{'long': route('long')}),
      isFalse,
    );
    expect(
      rideHasClimbs(columns, <String, RouteDetailDto>{
        'long': route('long', climbs: 2),
      }),
      isTrue,
    );
  });

  test(
    'rideClimbSlug : le groupe de la vue, l\'unique parcours, sinon rien',
    () {
      final RideGroupDto g1 = group('g1', 0, 'long');
      final RideGroupDto g2 = group('g2', 1, 'court');
      final RideDto two = fixtureRide(groups: <RideGroupDto>[g1, g2]);
      expect(rideClimbSlug(two, g2), 'court');
      expect(rideClimbSlug(two, null), isNull);

      final RideDto solo = fixtureRide(groups: <RideGroupDto>[g1]);
      expect(rideClimbSlug(solo, null), 'long');
      final RideDto noRoute = fixtureRide(
        groups: <RideGroupDto>[group('g1', 0, null)],
      );
      expect(rideClimbSlug(noRoute, null), isNull);
      expect(
        rideClimbSlug(fixtureRide(groups: const <RideGroupDto>[]), null),
        isNull,
      );
    },
  );

  test(
    'rideClimbTarget : mon groupe s\'il est dans la colonne, sinon le premier',
    () {
      final RideDto ride = fixtureRide(
        registeredGroupId: 'g3',
        groups: <RideGroupDto>[
          group('g1', 0, 'long'),
          group('g2', 1, 'court'),
          group('g3', 2, 'long'),
        ],
      );
      final List<RideClimbColumn> columns = rideClimbColumns(ride);
      expect(rideClimbTarget(columns[0], ride).id, 'g3');
      expect(rideClimbTarget(columns[1], ride).id, 'g2');
      final RideDto nobody = fixtureRide(
        groups: <RideGroupDto>[group('g1', 0, 'long'), group('g3', 2, 'long')],
      );
      expect(rideClimbTarget(rideClimbColumns(nobody).single, nobody).id, 'g1');
    },
  );
}
