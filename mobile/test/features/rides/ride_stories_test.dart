import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/features/moderation/data/moderation_repository.dart';
import 'package:pedalons/features/rides/data/ride_repository.dart';
import 'package:pedalons/features/rides/domain/ride_stories.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_stories_section.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'ride_fixtures.dart';

/// « Après la sortie » (ledger `API-347`) : la section et sa feuille.
DioException _refusal(int status, [String? code]) {
  final RequestOptions options = RequestOptions();
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response<Object>(
      requestOptions: options,
      statusCode: status,
      data: <String, Object>{'code': ?code},
    ),
  );
}

class _StubRides implements RideRepository {
  List<RideGroupStoryDto> groups = <RideGroupStoryDto>[];
  Object? readError;
  Object? saveError;
  int reads = 0;

  /// Le texte que rend l'enregistrement.
  RideStoryDto? savedStory;
  final List<(String, String?, String?, int?)> saved =
      <(String, String?, String?, int?)>[];

  @override
  Future<RideStoriesResponse> getStories(String t, String r) async {
    reads++;
    if (readError != null) throw readError!;
    return RideStoriesResponse(groups: groups);
  }

  @override
  Future<RideGroupStoryDto> saveStory(
    String t,
    String r,
    String groupId, {
    String? turnout,
    String? text,
    int? expectedVersion,
  }) async {
    if (saveError != null) throw saveError!;
    saved.add((groupId, turnout, text, expectedVersion));
    return RideGroupStoryDto(
      groupId: groupId,
      canEdit: true,
      story: savedStory,
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubModeration implements ModerationRepository {
  final List<(ReportTargetType, String, String?)> reports =
      <(ReportTargetType, String, String?)>[];

  @override
  Future<void> report({
    required String teamSlug,
    required ReportTargetType targetType,
    required String targetId,
    required ReportReason reason,
    String? message,
    String? notificationId,
    String? joinRequestId,
    String? rideGroupId,
  }) async => reports.add((targetType, targetId, rideGroupId));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

RideStoryDto _story({
  String? turnout = 'Une douzaine',
  String? text = 'Vent de face à l’aller.',
  bool authorIsLeader = true,
  bool canReport = false,
  int version = 3,
}) => RideStoryDto(
  turnout: turnout,
  text: text,
  author: const PublicUserDto(id: 'u1', displayName: 'Léa Martin'),
  authorIsLeader: authorIsLeader,
  canReport: canReport,
  updatedAt: '2026-10-12T08:00:00Z',
  version: version,
);

/// Après le départ des groupes du jeu d'essai (11 octobre 2026, 06:00 UTC).
final DateTime _after = DateTime.utc(2026, 10, 12);

RideDto _ride({
  bool member = true,
  String status = 'PUBLISHED',
  String startAt = '2026-10-11T06:00:00Z',
}) => fixtureRide(
  status: status,
  dateTime: startAt,
  groups: <RideGroupDto>[
    fixtureGroup(id: 'g1', name: 'A', startAt: startAt),
    fixtureGroup(id: 'g2', name: 'Cool', sortOrder: 1, startAt: startAt),
  ],
).copyWith(permissions: permissionsFor(member: member));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;
  late _StubRides rides;
  late _StubModeration moderation;

  setUp(() async {
    setCurrentLocale('fr');
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    rides = _StubRides();
    moderation = _StubModeration();
  });

  Future<void> open(
    WidgetTester tester, {
    RideDto? ride,
    String? groupId,
    Brightness brightness = Brightness.light,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        retry: (int _, Object _) => null,
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          rideRepositoryProvider.overrideWithValue(rides),
          moderationRepositoryProvider.overrideWithValue(moderation),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          builder: (BuildContext context, Widget? child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!,
          ),
          home: Scaffold(
            body: SingleChildScrollView(
              child: RideStoriesSection(
                rideKey: const RideKey(teamSlug: 'n-peloton', rideSlug: 'r'),
                ride: ride ?? _ride(),
                groupId: groupId,
                now: _after,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  test('readsStories : membre, sortie publiée, un groupe parti', () {
    expect(readsStories(_ride(), _after), isTrue);
    expect(readsStories(_ride(member: false), _after), isFalse);
    expect(readsStories(_ride(status: 'CANCELLED'), _after), isFalse);
    expect(readsStories(_ride(status: 'DRAFT'), _after), isFalse);
    expect(readsStories(_ride(), DateTime.utc(2026, 10, 1)), isFalse);
    final RideDto ride = _ride();
    expect(
      readsStories(
        ride.copyWith(
          groups: <RideGroupDto>[
            ride.groups.first,
            ride.groups.last.copyWith(startAt: '2027-01-01T00:00:00Z'),
          ],
        ),
        _after,
      ),
      isTrue,
    );
  });

  testWidgets('qui ne peut pas lire ne demande rien', (tester) async {
    await open(tester, ride: _ride(member: false));
    expect(rides.reads, 0);
    expect(find.byKey(keys.rideStory.section), findsNothing);
  });

  testWidgets('un membre lit, sans « Modifier »', (tester) async {
    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(groupId: 'g1', canEdit: false, story: _story()),
    ];
    await open(tester);
    expect(find.text('Après la sortie'), findsOneWidget);
    expect(find.text('3 inscriptions'), findsOneWidget);
    expect(find.text('Personnes présentes'), findsOneWidget);
    expect(find.text('Une douzaine'), findsOneWidget);
    expect(find.text('Vent de face à l’aller.'), findsOneWidget);
    expect(find.text('Léa Martin, capitaine'), findsOneWidget);
    expect(find.byKey(keys.rideStory.edit('g1')), findsNothing);
    expect(find.byKey(keys.rideStory.more('g1')), findsNothing);
    expect(find.byKey(keys.rideStory.card('g2')), findsNothing);
  });

  testWidgets('capitaine et organisation : bouton et signature', (
    tester,
  ) async {
    rides.groups = <RideGroupStoryDto>[
      const RideGroupStoryDto(groupId: 'g1', canEdit: true),
      RideGroupStoryDto(
        groupId: 'g2',
        canEdit: true,
        story: _story(authorIsLeader: false),
      ),
    ];
    await open(tester);
    expect(find.text('Raconter la sortie'), findsOneWidget);
    expect(find.text('Modifier'), findsOneWidget);
    expect(find.text('Léa Martin, organisation'), findsOneWidget);
  });

  testWidgets('sur la vue d’un groupe, sa seule carte', (tester) async {
    rides.groups = <RideGroupStoryDto>[
      const RideGroupStoryDto(groupId: 'g1', canEdit: true),
      const RideGroupStoryDto(groupId: 'g2', canEdit: true),
    ];
    await open(tester, groupId: 'g2');
    expect(find.byKey(keys.rideStory.card('g1')), findsNothing);
    expect(find.byKey(keys.rideStory.card('g2')), findsOneWidget);
  });

  testWidgets('rien à montrer : pas de section', (tester) async {
    rides.groups = <RideGroupStoryDto>[
      const RideGroupStoryDto(groupId: 'g1', canEdit: false),
    ];
    await open(tester);
    expect(find.byKey(keys.rideStory.section), findsNothing);
  });

  testWidgets('lecture ratée : une ligne et « Réessayer »', (tester) async {
    rides.readError = _refusal(500);
    await open(tester);
    expect(
      find.text("Impossible d'afficher ce qui a été écrit après la sortie."),
      findsOneWidget,
    );

    rides.readError = null;
    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(groupId: 'g1', canEdit: false, story: _story()),
    ];
    await tester.tap(find.byKey(keys.rideStory.retry));
    await tester.pumpAndSettle();
    expect(find.text('Une douzaine'), findsOneWidget);
  });

  testWidgets('un serveur d’avant (404) : ni section ni erreur', (
    tester,
  ) async {
    rides.readError = _refusal(404);
    await open(tester);
    expect(rides.reads, 1);
    expect(find.byKey(keys.rideStory.section), findsNothing);
  });

  testWidgets('signaler le texte envoie la personne et le groupe', (
    tester,
  ) async {
    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(
        groupId: 'g1',
        canEdit: false,
        story: _story(canReport: true),
      ),
    ];
    await open(tester);
    await tester.tap(find.byKey(keys.rideStory.more('g1')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Signaler ce texte'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.byKey(keys.moderation.reason(ReportReason.$valuesDefined.first)),
    );
    await tester.pump();
    await tester.tap(find.byKey(keys.moderation.sendReportButton));
    await tester.pumpAndSettle();
    expect(moderation.reports, <(ReportTargetType, String, String?)>[
      (ReportTargetType.member, 'u1', 'g1'),
    ]);
  });

  Future<void> openSheet(WidgetTester tester, {RideStoryDto? story}) async {
    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(groupId: 'g1', canEdit: true, story: story),
    ];
    await open(tester);
    await tester.ensureVisible(find.byKey(keys.rideStory.edit('g1')));
    await tester.tap(find.byKey(keys.rideStory.edit('g1')));
    await tester.pumpAndSettle();
  }

  Future<void> type(WidgetTester tester, Key field, String value) async {
    await tester.enterText(find.byKey(field), value);
    await tester.pump();
  }

  Future<void> save(WidgetTester tester) async {
    await tester.ensureVisible(find.byKey(keys.rideStory.save));
    await tester.tap(find.byKey(keys.rideStory.save));
    await tester.pumpAndSettle();
  }

  testWidgets('écrire : sans version, et la confirmation', (tester) async {
    await openSheet(tester);
    expect(
      find.text(
        '3 personnes avaient rejoint le groupe. Comptez aussi celles qui '
        'sont venues sans le rejoindre.',
      ),
      findsOneWidget,
    );
    // Rien à écrire : rien ne part.
    await save(tester);
    expect(rides.saved, isEmpty);

    await type(tester, keys.rideStory.turnout, 'Une douzaine');
    await save(tester);

    expect(rides.saved, <(String, String?, String?, int?)>[
      ('g1', 'Une douzaine', null, null),
    ]);
    expect(find.byKey(keys.rideStory.save), findsNothing);
    expect(find.text('Texte enregistré.'), findsOneWidget);
    expect(rides.reads, 2);
  });

  testWidgets('vider les deux champs envoie la version lue', (tester) async {
    await openSheet(tester, story: _story());
    await type(tester, keys.rideStory.turnout, '');
    await type(tester, keys.rideStory.text, '  ');
    await save(tester);
    expect(rides.saved, <(String, String?, String?, int?)>[
      ('g1', null, null, 3),
    ]);
  });

  testWidgets('au-delà de 120 ou 2000 caractères, rien ne part', (
    tester,
  ) async {
    await openSheet(tester);
    await type(tester, keys.rideStory.turnout, 'a' * 121);
    expect(find.text('121 / 120'), findsOneWidget);
    await save(tester);
    await type(tester, keys.rideStory.turnout, 'a' * 120);
    await type(tester, keys.rideStory.text, 'b' * 2001);
    await save(tester);
    expect(rides.saved, isEmpty);

    await type(tester, keys.rideStory.text, 'b' * 2000);
    await save(tester);
    expect(rides.saved, hasLength(1));
  });

  testWidgets('un échec garde la saisie', (tester) async {
    rides.saveError = _refusal(500);
    await openSheet(tester);
    await type(tester, keys.rideStory.text, 'Belle sortie.');
    await save(tester);
    expect(find.byKey(keys.rideStory.error), findsOneWidget);
    expect(find.text('Belle sortie.'), findsOneWidget);
    expect(find.byKey(keys.rideStory.showSaved), findsNothing);
  });

  testWidgets('conflit : le texte enregistré au-dessus de la saisie, puis la '
      'nouvelle version', (tester) async {
    rides.saveError = _refusal(409, 'RIDE_STORY_CONFLICT');
    await openSheet(tester, story: _story());
    await type(tester, keys.rideStory.text, 'Ma version.');
    await save(tester);
    expect(
      find.text(
        'Une autre personne a enregistré un texte entre-temps. Votre saisie '
        'est conservée ici.',
      ),
      findsOneWidget,
    );

    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(
        groupId: 'g1',
        canEdit: true,
        story: _story(text: 'Version d’une autre personne.', version: 4),
      ),
    ];
    await tester.tap(find.byKey(keys.rideStory.showSaved));
    await tester.pumpAndSettle();
    expect(find.text('Texte enregistré'), findsOneWidget);
    expect(find.text('Léa Martin, capitaine'), findsWidgets);
    expect(find.byKey(keys.rideStory.saved).hitTestable(), findsOneWidget);
    final Finder saved = find.descendant(
      of: find.byKey(keys.rideStory.saved),
      matching: find.text('Version d’une autre personne.'),
    );
    expect(saved, findsOneWidget);
    expect(
      tester.getTopLeft(saved).dy,
      lessThan(tester.getTopLeft(find.byKey(keys.rideStory.text)).dy),
    );
    expect(find.text('Ma version.'), findsOneWidget);

    rides.saveError = null;
    await save(tester);
    expect(rides.saved.single.$3, 'Ma version.');
    expect(rides.saved.single.$4, 4);
  });

  testWidgets('un texte inchangé ne s’enregistre pas', (tester) async {
    await openSheet(tester, story: _story());
    await save(tester);
    await type(tester, keys.rideStory.text, ' Vent de face à l’aller.  ');
    await save(tester);
    expect(rides.saved, isEmpty);

    await type(tester, keys.rideStory.text, 'Vent de dos.');
    await save(tester);
    expect(rides.saved, hasLength(1));
  });

  testWidgets('relecture ratée après l’enregistrement : le nouveau texte et '
      'sa version restent', (tester) async {
    await openSheet(tester, story: _story());
    await type(tester, keys.rideStory.text, 'Vent de dos.');
    rides.readError = _refusal(500);
    rides.savedStory = _story(text: 'Vent de dos.', version: 4);
    await save(tester);
    expect(rides.reads, 2);
    expect(find.text('Vent de dos.'), findsOneWidget);
    expect(find.byKey(keys.rideStory.retry), findsNothing);

    await tester.ensureVisible(find.byKey(keys.rideStory.edit('g1')));
    await tester.tap(find.byKey(keys.rideStory.edit('g1')));
    await tester.pumpAndSettle();
    await type(tester, keys.rideStory.text, 'Vent de côté.');
    await save(tester);
    expect(rides.saved.last.$4, 4);
  });

  testWidgets('conflit sur un texte vidé entre-temps : le dire, et pouvoir '
      'remettre la saisie', (tester) async {
    rides.saveError = _refusal(409, 'RIDE_STORY_CONFLICT');
    await openSheet(tester, story: _story());
    await type(tester, keys.rideStory.text, 'Ma version.');
    await save(tester);

    rides.groups = <RideGroupStoryDto>[
      const RideGroupStoryDto(groupId: 'g1', canEdit: true),
    ];
    await tester.tap(find.byKey(keys.rideStory.showSaved));
    await tester.pumpAndSettle();
    expect(
      find.text('Le texte enregistré a été vidé entre-temps.').hitTestable(),
      findsOneWidget,
    );

    // La saisie telle qu'elle a été ouverte : un changement, désormais.
    rides.saveError = null;
    await type(tester, keys.rideStory.text, 'Vent de face à l’aller.');
    await save(tester);
    expect(rides.saved.single.$4, isNull);
  });

  testWidgets('clavier ouvert : Enregistrer et le message d’échec à l’écran', (
    tester,
  ) async {
    rides.saveError = _refusal(500);
    await openSheet(tester);
    tester.view.viewInsets = const FakeViewPadding(bottom: 336);
    await tester.pumpAndSettle();
    await type(tester, keys.rideStory.text, 'Belle sortie.\n' * 8);
    await tester.tap(find.byKey(keys.rideStory.save));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(find.byKey(keys.rideStory.error).hitTestable(), findsOneWidget);
    final Rect button = tester.getRect(find.byKey(keys.rideStory.save));
    expect(button.bottom, lessThanOrEqualTo(844 - 336));
  });

  testWidgets('« Annuler » ferme, après confirmation s’il y a une saisie', (
    tester,
  ) async {
    await openSheet(tester);
    await type(tester, keys.rideStory.text, 'Belle sortie.');
    await tester.tap(find.byKey(keys.rideStory.cancel));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Abandonner'));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideStory.save), findsNothing);
    expect(rides.saved, isEmpty);
  });

  testWidgets('sortie fermée : le message, et une relecture', (tester) async {
    rides.saveError = _refusal(409, 'RIDE_STORY_CLOSED');
    await openSheet(tester);
    await type(tester, keys.rideStory.text, 'Belle sortie.');
    final int before = rides.reads;
    await save(tester);
    expect(
      find.text(
        "On ne peut pas raconter cette sortie : elle n'est pas partie, elle "
        "est annulée, ou l'équipe a coupé cette fonction.",
      ),
      findsOneWidget,
    );
    expect(rides.reads, greaterThan(before));
    expect(find.text('Belle sortie.'), findsOneWidget);
  });

  testWidgets('quitter avec une saisie demande confirmation', (tester) async {
    await openSheet(tester);
    await type(tester, keys.rideStory.text, 'Belle sortie.');

    // L'appui à côté de la feuille.
    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();
    expect(find.text('Abandonner les modifications ?'), findsOneWidget);
    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();
    expect(find.text('Belle sortie.'), findsOneWidget);

    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Abandonner'));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideStory.save), findsNothing);
    expect(rides.saved, isEmpty);
  });

  testWidgets('sans saisie, l’appui à côté ferme', (tester) async {
    await openSheet(tester, story: _story());
    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.rideStory.save), findsNothing);
  });

  testWidgets('thème sombre et texte agrandi, sans débordement', (
    tester,
  ) async {
    rides.groups = <RideGroupStoryDto>[
      RideGroupStoryDto(
        groupId: 'g1',
        canEdit: true,
        story: _story(
          turnout: 'Une douzaine, dont plusieurs personnes venues essayer',
          text: 'Très long récit. ' * 40,
          canReport: true,
        ),
      ),
    ];
    await open(tester, brightness: Brightness.dark, textScale: 2);
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(find.byKey(keys.rideStory.edit('g1')));
    await tester.tap(find.byKey(keys.rideStory.edit('g1')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
