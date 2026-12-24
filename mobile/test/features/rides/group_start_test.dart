import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/rides/domain/group_start.dart';

import 'ride_fixtures.dart';

/// `docs/LEDGER_*.md MOB-112` : l'heure qui concerne la personne a une source
/// unique — son groupe s'il est connu, sinon la sortie.
void main() {
  const String rideAt = '2026-10-11T06:00:00Z';

  test('un groupe qui part avec la sortie rend l’instant de la sortie', () {
    expect(
      myStartAt(
        rideAt,
        fixtureGroup(startAt: rideAt),
        groupStarts: const <String>[],
      ),
      rideAt,
    );
  });

  test('un groupe à l’heure propre rend son propre départ', () {
    expect(
      myStartAt(
        rideAt,
        fixtureGroup(startAt: '2026-10-11T06:30:00Z'),
        groupStarts: const <String>[],
      ),
      '2026-10-11T06:30:00Z',
    );
  });

  test('sans groupe rejoint, le départ de la sortie', () {
    expect(myStartAt(rideAt, null, groupStarts: const <String>[]), rideAt);
  });

  test('sans groupe rejoint, le premier départ des groupes (WEB-404)', () {
    const List<String> starts = <String>[
      '2026-10-11T06:30:00Z',
      '2026-10-11T05:00:00Z',
    ];
    expect(
      myStartAt(rideAt, null, groupStarts: starts),
      '2026-10-11T05:00:00Z',
    );
    expect(rideFirstDeparture(rideAt, starts), '2026-10-11T05:00:00Z');
  });
}
