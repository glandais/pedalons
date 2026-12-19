import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/trips/domain/trip_dates.dart';
import 'package:pedalons/features/trips/domain/trip_form.dart';

const String _paris = 'Europe/Paris';
const String _tokyo = 'Asia/Tokyo';

TripStageForm _stage(String dateTime, [String? id]) =>
    TripStageForm(id: id, name: id ?? dateTime, dateTime: dateTime);

List<String> _inParis(int count) => List<String>.filled(count, _paris);

List<String> _dates(List<TripStageForm> stages) => <String>[
  for (final TripStageForm s in stages) s.dateTime,
];

List<String?> _ids(List<TripStageForm> stages) => <String?>[
  for (final TripStageForm s in stages) s.id,
];

/// Les treize cas du plan `2026-12-19-feuille-de-voyage.md` §5.4, dans son
/// ordre et sous ses numéros : les mêmes que `tripDates.test.ts` au site.
void main() {
  final List<TripStageForm> three = <TripStageForm>[
    _stage('2027-06-12T08:00:00', 'a'),
    _stage('2027-06-13T09:30:00', 'b'),
    _stage('2027-06-14T07:15:00', 'c'),
  ];

  group('les dates d\'un voyage', () {
    test('1. départ reculé de 3 jours : chaque étape aussi, à son heure', () {
      final moved = moveDeparture(
        three,
        _inParis(3),
        _paris,
        '2027-06-09T08:00:00',
      );
      expect(moved.days, -3);
      expect(_dates(moved.stages), <String>[
        '2027-06-09T08:00:00',
        '2027-06-10T09:30:00',
        '2027-06-11T07:15:00',
      ]);
    });

    test('2. par-dessus un changement d\'heure : les heures murales ne '
        'bougent pas', () {
      // La France quitte l'heure d'été le 31 octobre 2027.
      final moved = moveDeparture(
        <TripStageForm>[
          _stage('2027-10-30T08:00:00'),
          _stage('2027-10-31T08:00:00'),
        ],
        _inParis(2),
        _paris,
        '2027-11-06T08:00:00',
      );
      expect(moved.days, 7);
      expect(_dates(moved.stages), <String>[
        '2027-11-06T08:00:00',
        '2027-11-07T08:00:00',
      ]);
    });

    test('3. l\'heure seule : seule la première étape change', () {
      final moved = moveDeparture(
        three,
        _inParis(3),
        _paris,
        '2027-06-12T06:30:00',
      );
      expect(moved.days, 0);
      expect(_dates(moved.stages), <String>[
        '2027-06-12T06:30:00',
        '2027-06-13T09:30:00',
        '2027-06-14T07:15:00',
      ]);
    });

    test('4. sans étape : la date du voyage est la sienne', () {
      const List<TripStageForm> none = <TripStageForm>[];
      const List<String> zones = <String>[];
      final moved = moveDeparture(none, zones, _paris, '2027-06-20T08:00:00');
      expect(moved.stages, isEmpty);
      expect(moved.days, 0);
      expect(departureOfStages(none, zones, _paris), isNull);
      expect(
        departureDiffers('2027-06-20T08:00:00', none, zones, _paris),
        isFalse,
      );
    });

    test('5. un décalage laisse intactes les étapes reçues, pour '
        '« Annuler »', () {
      final List<String> before = _dates(three);
      moveDeparture(three, _inParis(3), _paris, '2027-07-01T05:00:00');
      expect(_dates(three), before);
    });

    test('6. étape 2 avant l\'étape 1 : dit sur la 2, pas sur la 1', () {
      expect(
        stageDateFindings(<TripStageForm>[
          _stage('2027-06-13T08:00:00'),
          _stage('2027-06-12T08:00:00'),
        ], _inParis(2)),
        <Matcher>[isNull, isA<StageBeforePrevious>()],
      );
    });

    test('7. deux étapes le même jour, dans l\'ordre : le même jour', () {
      expect(
        stageDateFindings(<TripStageForm>[
          _stage('2027-06-12T08:00:00'),
          _stage('2027-06-12T18:00:00'),
        ], _inParis(2)),
        <Matcher>[isNull, isA<StageSameDay>()],
      );
    });

    test('8. le lundi puis le jeudi : deux jours sans étape', () {
      expect(
        stageDateFindings(<TripStageForm>[
          _stage('2027-06-14T18:00:00'),
          _stage('2027-06-17T06:00:00'),
        ], _inParis(2)),
        <StageDateFinding?>[null, const StageGap(2)],
      );
    });

    test('9. Tokyo à 8 h puis Paris à 7 h le même jour : dans l\'ordre, le '
        'même jour', () {
      expect(
        stageDateFindings(
          <TripStageForm>[
            _stage('2027-06-12T08:00:00'),
            _stage('2027-06-12T07:00:00'),
          ],
          <String>[_tokyo, _paris],
        ),
        <Matcher>[isNull, isA<StageSameDay>()],
      );
    });

    test('10. voyage au lundi, première étape au samedi : le départ '
        'diffère', () {
      final List<TripStageForm> stages = <TripStageForm>[
        _stage('2026-12-12T08:00:00'),
        _stage('2026-12-13T08:00:00'),
      ];
      expect(
        departureDiffers('2026-12-14T08:00:00', stages, _inParis(2), _paris),
        isTrue,
      );
      expect(
        departureDiffers('2026-12-12T08:00:00', stages, _inParis(2), _paris),
        isFalse,
      );
    });

    test('11. tri par date : deux étapes à la même minute gardent leur '
        'ordre', () {
      final List<TripStageForm> stages = <TripStageForm>[
        _stage('2027-06-14T08:00:00', 'c'),
        _stage('2027-06-12T08:00:00', 'a1'),
        _stage('2027-06-13T08:00:00', 'b'),
        _stage('2027-06-12T08:00:00', 'a2'),
      ];
      expect(
        dateOrder(stages, _inParis(4)).map((int i) => stages[i].id),
        <String>['a1', 'a2', 'b', 'c'],
      );
    });

    test('12. le départ est celui de la plus tôt, dans le fuseau de la '
        'première de la liste', () {
      expect(
        departureOfStages(
          <TripStageForm>[
            _stage('2027-06-13T08:00:00'),
            _stage('2027-06-12T08:00:00'),
            _stage('2027-06-14T08:00:00'),
          ],
          <String>[_paris, _tokyo, _paris],
          _paris,
        ),
        '2027-06-12T01:00:00',
      );
    });

    test('13. deux étapes échangées prennent la date l\'une de l\'autre, rien '
        'à dire', () {
      final List<TripStageForm> swapped = swapStages(three, 0, 1);
      expect(_ids(swapped), <String>['b', 'a', 'c']);
      expect(_dates(swapped), _dates(three));
      expect(stageDateFindings(swapped, _inParis(3)), <StageDateFinding?>[
        null,
        null,
        null,
      ]);
    });
  });

  test('la nouvelle heure s\'écrit dans le fuseau de l\'étape la plus tôt', () {
    final moved = moveDeparture(
      <TripStageForm>[
        _stage('2027-06-13T08:00:00'),
        _stage('2027-06-12T08:00:00'),
      ],
      <String>[_paris, _tokyo],
      _paris,
      '2027-06-12T02:00:00',
    );
    expect(_dates(moved.stages), <String>[
      '2027-06-13T08:00:00',
      '2027-06-12T09:00:00',
    ]);
  });

  test('les jours se comptent sur le calendrier, heures mises à part', () {
    expect(daysBetweenWallTimes('2027-06-14T23:00:00', '2027-06-15T01:00'), 1);
    expect(
      daysBetweenWallTimes('2027-10-30T08:00:00', '2027-11-01T08:00:00'),
      2,
    );
    expect(
      daysBetweenWallTimes('2027-01-01T08:00:00', '2026-12-31T08:00:00'),
      -1,
    );
  });
}
