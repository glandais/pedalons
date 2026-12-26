import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/config/locale_context.dart';
import 'package:pedalons/core/pagination/pagination.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/moderation/data/moderation_repository.dart';
import 'package:pedalons/features/notifications/data/notifications_repository.dart';
import 'package:pedalons/features/notifications/presentation/notification_display.dart';
import 'package:pedalons/features/notifications/presentation/pages/notifications_page.dart';
import 'package:pedalons/features/notifications/presentation/widgets/notification_tile.dart';
import 'package:pedalons/features/notifications/providers/notifications_provider.dart';
import 'package:pedalons/keys.dart';

import '../../support/localization.dart';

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
  }) async => reports.add((targetType, targetId, notificationId));

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// La boîte de réception : ce qu'elle rend, et surtout ce qu'elle formule
/// elle-même.
///
/// Le point de tout l'étage client est là : l'API n'envoie **aucun texte
/// rendu** (`docs/plans/archive/2026-09-18-notifications.md` §3), donc un écran qui
/// afficherait `RIDE_PUBLISHED` tel quel serait passé à côté. Les cas ci-dessous
/// vérifient la phrase, la destination et la distinction lu / non lu.
class _StubRepository implements NotificationsRepository {
  _StubRepository(this.items, {this.unread = 0, this.total});

  final List<NotificationDto> items;

  /// Le total annoncé par le serveur, quand il dépasse ce que la page rend.
  final int? total;
  int unread;
  final List<String> markedRead = <String>[];
  bool markedAll = false;

  @override
  Future<PageResult<NotificationDto>> fetchPage({
    int page = 0,
    int size = 20,
    bool unreadOnly = false,
  }) async {
    final List<NotificationDto> visible = unreadOnly
        ? items.where((NotificationDto n) => n.isUnread).toList()
        : items;
    return PageResult<NotificationDto>(
      items: page == 0 ? visible : <NotificationDto>[],
      total: total ?? visible.length,
    );
  }

  @override
  Future<int> unreadCount() async => unread;

  @override
  Future<void> markRead(String id) async => markedRead.add(id);

  @override
  Future<void> markAllRead() async {
    markedAll = true;
    for (int i = 0; i < items.length; i++) {
      items[i] = items[i].copyWith(read: true);
    }
    unread = 0;
  }

  @override
  Future<NotificationPreferencesDto> preferences() async =>
      const NotificationPreferencesDto(
        channels: <NotificationChannel>[],
        preferences: <NotificationPreferenceDto>[],
        teams: <NotificationTeamPreferenceDto>[],
        emailDigest: false,
      );

  @override
  Future<NotificationPreferencesDto> setPreference({
    required NotificationType type,
    required NotificationChannel channel,
    required bool enabled,
  }) async => preferences();

  @override
  Future<NotificationPreferencesDto> setTeamMuted({
    required String teamSlug,
    required bool muted,
  }) async => preferences();

  @override
  Future<NotificationPreferencesDto> setEmailDigest(bool enabled) async =>
      preferences();
}

NotificationDto _notification({
  String id = 'n1',
  NotificationType type = NotificationType.ridePublished,
  NotificationSubjectType subject = NotificationSubjectType.ride,
  bool read = false,
  bool expired = false,
  String? actorName = 'Gaby Landais',
  List<NotificationChange> changes = const <NotificationChange>[],
  String? excerpt,
  String subjectName = 'Sortie du dimanche',
  String? subjectDateTime,
  String? subjectTimezone,
  String? stageSlug,
}) {
  return NotificationDto(
    id: id,
    type: type.toJson(),
    read: read,
    expired: expired,
    createdAt: DateTime.now()
        .subtract(const Duration(minutes: 5))
        .toUtc()
        .toIso8601String(),
    actorName: actorName,
    teamSlug: 'gaby',
    teamName: 'Gaby',
    subjectType: subject.toJson(),
    subjectSlug: 'sortie-du-dimanche',
    subjectName: subjectName,
    changes: changes,
    excerpt: excerpt,
    subjectDateTime: subjectDateTime,
    subjectTimezone: subjectTimezone,
    stageSlug: stageSlug,
  );
}

void main() {
  setUpAll(() async {
    // L'écran affiche un compteur : `.plural()` exige une locale chargée.
    await loadTestTranslations();
  });

  late _StubModeration moderation;

  setUp(() => moderation = _StubModeration());

  Widget app(_StubRepository repository) {
    return ProviderScope(
      overrides: [
        notificationsRepositoryProvider.overrideWithValue(repository),
        moderationRepositoryProvider.overrideWithValue(moderation),
      ],
      child: MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: const NotificationsPage(),
      ),
    );
  }

  Future<void> open(WidgetTester tester, _StubRepository repository) async {
    await tester.pumpWidget(app(repository));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
  }

  testWidgets('une notification est formulée par le client, pas par l\'API', (
    WidgetTester tester,
  ) async {
    await open(tester, _StubRepository(<NotificationDto>[_notification()]));

    expect(find.text('Gaby Landais a publié une sortie'), findsOneWidget);
    expect(find.text('Sortie du dimanche'), findsOneWidget);
    // Le type brut ne doit jamais atteindre l'écran.
    expect(find.textContaining('RIDE_PUBLISHED'), findsNothing);
  });

  testWidgets(
    'une publication sans acteur nomme l\'équipe plutôt qu\'un trou',
    (WidgetTester tester) async {
      await open(
        tester,
        _StubRepository(<NotificationDto>[_notification(actorName: null)]),
      );

      expect(find.text('Gaby a publié une sortie'), findsOneWidget);
      expect(find.textContaining('null'), findsNothing);
    },
  );

  testWidgets('le compteur et le pied passent par le formateur, et le pied '
      'nomme ce qu\'il compte', (WidgetTester tester) async {
    await open(
      tester,
      _StubRepository(<NotificationDto>[_notification()], total: 2585),
    );

    // Milliers en espace insécable normale (U+00A0), comme sur les cartes.
    expect(find.text('2\u00a0585 notifications'), findsOneWidget);
    expect(find.text('2585 notifications'), findsNothing);
    final PdlPagedListFooter footer = tester.widget<PdlPagedListFooter>(
      find.byType(PdlPagedListFooter),
    );
    expect(footer.progressLabel, '1 notification sur 2\u00a0585');
  });

  testWidgets('la boîte vide le dit, et ne propose pas de sortie de filtre', (
    WidgetTester tester,
  ) async {
    await open(tester, _StubRepository(<NotificationDto>[]));

    expect(find.text('Aucune notification'), findsOneWidget);
    expect(find.text('Toutes'), findsOneWidget); // le segmenté, pas un bouton
    expect(find.text('Effacer les filtres'), findsNothing);
  });

  testWidgets('« Tout marquer lu » n\'apparaît qu\'avec des non lues', (
    WidgetTester tester,
  ) async {
    final _StubRepository withUnread = _StubRepository(<NotificationDto>[
      _notification(),
    ], unread: 1);
    await open(tester, withUnread);
    expect(find.bySemanticsLabel('Tout marquer lu'), findsOneWidget);

    await open(
      tester,
      _StubRepository(<NotificationDto>[_notification(read: true)]),
    );
    expect(find.bySemanticsLabel('Tout marquer lu'), findsNothing);
  });

  testWidgets('un sujet inconnu reste lisible, mais n\'est pas tapable', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _StubRepository(<NotificationDto>[
        _notification(subject: NotificationSubjectType.$unknown),
      ]),
    );

    expect(find.text('Gaby Landais a publié une sortie'), findsOneWidget);
  });

  // Ledger `NOTIF-33` : un message se lit en entier, et lui seul porte le
  // `⋯` qui signale son auteur avec la notification.
  testWidgets('un message a son titre, son texte entier et son menu', (
    WidgetTester tester,
  ) async {
    final String text = 'Rendez-vous déplacé côté parking. ' * 8;
    await open(
      tester,
      _StubRepository(<NotificationDto>[
        _notification(
          id: 'm',
          type: NotificationType.rideUpdated,
          changes: const <NotificationChange>[NotificationChange.message],
          excerpt: text,
        ).copyWith(actorId: 'u-1'),
        _notification(id: 'p'),
      ]),
    );

    expect(
      find.text('Gaby Landais vous a écrit au sujet d\'une sortie'),
      findsOneWidget,
    );
    expect(tester.widget<Text>(find.text(text)).maxLines, isNull);
    expect(find.byKey(keys.notifications.moreButton('p')), findsNothing);

    await tester.tap(find.byKey(keys.notifications.moreButton('m')));
    await tester.pumpAndSettle();
    expect(find.byKey(keys.moderation.reportAction), findsOneWidget);
    expect(find.byKey(keys.moderation.blockAction), findsOneWidget);

    await tester.tap(find.byKey(keys.moderation.reportAction));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.moderation.reason(ReportReason.spam)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(keys.moderation.sendReportButton));
    await tester.pumpAndSettle();
    expect(moderation.reports, <(ReportTargetType, String, String?)>[
      (ReportTargetType.member, 'u-1', 'm'),
    ]);
  });

  test('la destination vient du sujet, jamais du type', () {
    expect(_notification().path(), '/equipes/gaby/sorties/sortie-du-dimanche');
    // Le fil d'une étape est sur la vue de l'étape (docs/LEDGER_*.md MOB-273).
    expect(
      _notification(
        subject: NotificationSubjectType.trip,
        stageSlug: 'etape-2',
      ).path(),
      '/equipes/gaby/voyages/sortie-du-dimanche/etapes/etape-2',
    );
    expect(
      _notification(subject: NotificationSubjectType.trip).path(),
      '/equipes/gaby/voyages/sortie-du-dimanche',
    );
    expect(
      _notification(subject: NotificationSubjectType.post).path(),
      '/equipes/gaby/articles/sortie-du-dimanche',
    );
    // Un sujet qu'une version plus ancienne ne connaît pas n'invente pas de
    // route : la ligne se rend, elle ne mène nulle part.
    expect(
      _notification(subject: NotificationSubjectType.$unknown).path(),
      isNull,
    );
  });

  test('une sortie supprimée ou dépubliée mène à l\'agenda (NOTIF-32)', () {
    expect(
      _notification(
        type: NotificationType.rideCancelled,
        subject: NotificationSubjectType.team,
      ).path(),
      '/equipes/gaby/agenda',
    );
    expect(
      _notification(
        type: NotificationType.teamInvitation,
        subject: NotificationSubjectType.team,
      ).path(),
      '/equipes',
    );
  });

  test('un signalement nomme l\'équipe et mène à la file de l\'app '
      '(MOB-168)', () {
    final NotificationDto reported = _notification(
      type: NotificationType.contentReported,
      subject: NotificationSubjectType.report,
      actorName: null,
      subjectName: 'Gaby',
    );
    // Aucun acteur : le signaleur est anonyme pour l'équipe.
    expect(reported.title(), 'Nouveau signalement dans Gaby');
    // La file de l'équipe, un écran de l'app : le chemin que le serveur met
    // dans le push, dans la langue de l'app (route `teamAdminReports`).
    expect(reported.path(), '/equipes/gaby/admin/signalements');
    setCurrentLocale('en');
    addTearDown(() => setCurrentLocale('fr'));
    expect(reported.path(), '/teams/gaby/admin/reports');
  });

  testWidgets('les types de la phase 5 ont leur phrase, pas leur code', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _StubRepository(<NotificationDto>[
        _notification(
          id: 'c',
          type: NotificationType.commentOnMyPublication,
          excerpt: 'Superbe parcours !',
        ),
        _notification(
          id: 'j',
          type: NotificationType.rideJoined,
          actorName: 'Léa',
          excerpt: 'Groupe rapide',
        ),
        _notification(
          id: 'r',
          type: NotificationType.rideReminder,
          actorName: null,
        ),
      ]),
    );

    expect(
      find.text('Gaby Landais a commenté votre publication'),
      findsOneWidget,
    );
    expect(find.text('Superbe parcours !'), findsOneWidget);
    // Le nom du groupe n'est pas une citation : il est présenté comme tel.
    expect(find.text('Léa a rejoint votre sortie'), findsOneWidget);
    expect(find.text('Groupe « Groupe rapide »'), findsOneWidget);
    expect(find.text('Rappel : votre sortie part demain'), findsOneWidget);
    expect(find.textContaining('COMMENT_ON_MY_PUBLICATION'), findsNothing);
  });

  test('une modification de sortie dit ce qui a changé', () {
    String title(List<NotificationChange> changes) => _notification(
      type: NotificationType.rideUpdated,
      changes: changes,
    ).title();

    expect(
      title(<NotificationChange>[NotificationChange.dateTime]),
      'Une sortie change de date',
    );
    expect(
      title(<NotificationChange>[NotificationChange.startPlace]),
      'Une sortie change de point de départ',
    );
    expect(
      title(<NotificationChange>[
        NotificationChange.dateTime,
        NotificationChange.startPlace,
      ]),
      'Une sortie change de date et de point de départ',
    );
    // Rien de connu : la phrase générique, jamais un trou.
    expect(
      title(<NotificationChange>[NotificationChange.$unknown]),
      'Une sortie a été modifiée',
    );
  });

  group('la date du sujet, un rendez-vous (docs/LEDGER_*.md API-60)', () {
    // 2036-10-11T23:00Z (la base des fuseaux s'arrête en 2037) : dimanche 12
    // octobre, 08:00 à Tokyo, 01:00 à Paris. Au format unique du départ
    // (ledger `MOB-115`), l'année dite : ce n'est pas l'année en cours.
    const String at = '2036-10-11T23:00:00Z';

    setUp(() => AppFormatters.setDisplayTimezone('Europe/Paris'));
    tearDown(() => AppFormatters.setDisplayTimezone(null));

    test('un rappel se lit dans le fuseau de la sortie, avec la mention', () {
      expect(
        _notification(
          type: NotificationType.rideReminder,
          subjectDateTime: at,
          subjectTimezone: 'Asia/Tokyo',
        ).subjectDateLine(),
        'Départ : dim. 12 oct. 2036 · 08:00 · heure de Tokyo '
        '(01:00 chez vous)',
      );
    });

    test('le même décalage ne dit rien de plus', () {
      expect(
        _notification(
          type: NotificationType.rideReminder,
          subjectDateTime: at,
          subjectTimezone: 'Europe/Brussels',
        ).subjectDateLine(),
        'Départ : dim. 12 oct. 2036 · 01:00',
      );
    });

    test('une notification sans fuseau figé se lit chez le lecteur', () {
      expect(
        _notification(
          type: NotificationType.rideReminder,
          subjectDateTime: at,
        ).subjectDateLine(),
        'Départ : dim. 12 oct. 2036 · 01:00',
      );
    });

    test('l\'arrivée du parcours a sa phrase, la date et le lieu priment', () {
      String title(List<NotificationChange> changes) => _notification(
        type: NotificationType.rideUpdated,
        changes: changes,
      ).title();
      expect(
        title(<NotificationChange>[NotificationChange.route]),
        'Le parcours de votre groupe est disponible',
      );
      // Remplacé par un autre (NOTIF-31).
      expect(
        title(<NotificationChange>[NotificationChange.routeChanged]),
        'Le parcours de votre groupe a changé',
      );
      expect(
        title(<NotificationChange>[
          NotificationChange.routeChanged,
          NotificationChange.startPlace,
        ]),
        'Une sortie change de point de départ',
      );
      expect(
        title(<NotificationChange>[
          NotificationChange.route,
          NotificationChange.dateTime,
        ]),
        'Une sortie change de date',
      );
    });

    test('une sortie qui a de nouveau lieu prime sur tout (NOTIF-32)', () {
      final NotificationDto back = _notification(
        type: NotificationType.rideUpdated,
        changes: <NotificationChange>[
          NotificationChange.dateTime,
          NotificationChange.routeChanged,
          NotificationChange.reinstated,
        ],
        subjectDateTime: at,
        subjectTimezone: 'Asia/Tokyo',
      );
      expect(back.title(), 'La sortie a de nouveau lieu');
      expect(
        back.subjectDateLine(),
        startsWith('Départ : dim. 12 oct. 2036 · 08:00 · '),
      );
      expect(back.icon(), PdlIcons.reinstated);
      expect(back.icon(), isNot(PdlIcons.cancelled));
      expect(back.path(), '/equipes/gaby/sorties/sortie-du-dimanche');
    });

    test('une nouvelle date se dit, un autre changement non', () {
      expect(
        _notification(
          type: NotificationType.rideUpdated,
          changes: <NotificationChange>[NotificationChange.dateTime],
          subjectDateTime: at,
          subjectTimezone: 'Asia/Tokyo',
        ).subjectDateLine(),
        startsWith('Nouvelle date : dim. 12 oct. 2036 · 08:00 · '),
      );
      expect(
        _notification(
          type: NotificationType.rideUpdated,
          changes: <NotificationChange>[NotificationChange.startPlace],
          subjectDateTime: at,
          subjectTimezone: 'Asia/Tokyo',
        ).subjectDateLine(),
        isNull,
      );
      expect(
        _notification(
          subjectDateTime: at,
          subjectTimezone: 'Asia/Tokyo',
        ).subjectDateLine(),
        isNull,
      );
    });

    testWidgets('la ligne apparaît dans la boîte', (WidgetTester tester) async {
      await open(
        tester,
        _StubRepository(<NotificationDto>[
          _notification(
            type: NotificationType.rideReminder,
            subjectDateTime: at,
            subjectTimezone: 'Asia/Tokyo',
          ),
        ]),
      );

      expect(find.textContaining('heure de Tokyo'), findsOneWidget);
    });
  });

  testWidgets('une invitation nomme l\'invitant et l\'équipe', (
    WidgetTester tester,
  ) async {
    await open(
      tester,
      _StubRepository(<NotificationDto>[
        _notification(
          type: NotificationType.teamInvitation,
          subject: NotificationSubjectType.team,
          subjectName: 'Gaby',
        ),
      ]),
    );

    expect(
      find.text('Gaby Landais vous invite à rejoindre Gaby'),
      findsOneWidget,
    );
  });

  test('un sujet TEAM mène à la liste des équipes', () {
    expect(
      _notification(
        type: NotificationType.teamInvitation,
        subject: NotificationSubjectType.team,
      ).path(),
      '/equipes',
    );
  });

  testWidgets('« Tout marquer lu » sous « Non lues » vide la liste', (
    WidgetTester tester,
  ) async {
    final _StubRepository repository = _StubRepository(<NotificationDto>[
      _notification(id: 'a', subjectName: 'Sortie A'),
      _notification(id: 'b', subjectName: 'Sortie B', read: true),
    ], unread: 1);
    await open(tester, repository);
    expect(find.text('Sortie A'), findsOneWidget);
    expect(find.text('Sortie B'), findsOneWidget);

    await tester.tap(find.text('Non lues'));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }
    expect(find.text('Sortie A'), findsOneWidget);
    expect(find.text('Sortie B'), findsNothing);

    await tester.tap(find.bySemanticsLabel('Tout marquer lu'));
    for (int i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 10));
    }

    expect(repository.markedAll, isTrue);
    expect(find.text('Sortie A'), findsNothing);
    // RL10 : « Non lues » est un filtre, que le vide filtré nomme.
    expect(find.text('Aucune notification pour ces filtres'), findsOneWidget);
    expect(find.text('Rien ne correspond à : Non lues.'), findsOneWidget);
    expect(find.text('Effacer les filtres'), findsOneWidget);
    expect(find.bySemanticsLabel('Tout marquer lu'), findsNothing);
  });

  group('une notification expirée (NOTIF-17)', () {
    testWidgets('se lit comme lue et atténuée, sans pastille ni graisse', (
      WidgetTester tester,
    ) async {
      // Le serveur met `read` à vrai sur une expirée : c'est le cas réel.
      await open(
        tester,
        _StubRepository(<NotificationDto>[
          _notification(id: 'live', subjectName: 'Sortie à venir'),
          _notification(
            id: 'past',
            subjectName: 'Sortie passée',
            read: true,
            expired: true,
          ),
        ], unread: 1),
      );

      // Une seule pastille : celle de la non lue.
      expect(find.byKey(keys.notifications.unreadDot), findsOneWidget);
      final Finder pastTile = find.ancestor(
        of: find.text('Sortie passée'),
        matching: find.byType(NotificationTile),
      );
      final Finder liveTile = find.ancestor(
        of: find.text('Sortie à venir'),
        matching: find.byType(NotificationTile),
      );
      expect(
        tester
            .widget<Opacity>(
              find.descendant(of: pastTile, matching: find.byType(Opacity)),
            )
            .opacity,
        lessThan(1),
      );
      expect(
        find.descendant(of: liveTile, matching: find.byType(Opacity)),
        findsNothing,
      );
      // Le texte ne change pas, et le titre perd sa graisse de non lue.
      final Text title = tester.widget<Text>(
        find.descendant(
          of: pastTile,
          matching: find.text('Gaby Landais a publié une sortie'),
        ),
      );
      expect(title.style?.fontWeight, isNot(FontWeight.w600));
    });

    testWidgets('jamais ouverte, elle ne compte toujours pas comme non lue', (
      WidgetTester tester,
    ) async {
      // `read` à faux et `expired` à vrai : le client se fie à `expired`
      // plutôt que de recompter avec l'horloge du téléphone.
      final _StubRepository repository = _StubRepository(<NotificationDto>[
        _notification(id: 'past', subjectName: 'Sortie passée', expired: true),
      ]);
      await open(tester, repository);

      expect(find.byKey(keys.notifications.unreadDot), findsNothing);
      expect(find.bySemanticsLabel('Tout marquer lu'), findsNothing);
    });

    test('l\'ouvrir n\'envoie rien : elle n\'est déjà plus non lue', () async {
      final NotificationDto past = _notification(id: 'past', expired: true);
      final _StubRepository repository = _StubRepository(<NotificationDto>[
        past,
      ]);
      final NotificationsNotifier notifier = NotificationsNotifier(
        repository,
        unreadOnly: false,
      );
      await notifier.markRead(past);
      expect(repository.markedRead, isEmpty);
      notifier.dispose();
    });

    testWidgets('n\'apparaît pas sous « Non lues »', (
      WidgetTester tester,
    ) async {
      await open(
        tester,
        _StubRepository(<NotificationDto>[
          _notification(id: 'live', subjectName: 'Sortie à venir'),
          _notification(
            id: 'past',
            subjectName: 'Sortie passée',
            read: true,
            expired: true,
          ),
        ], unread: 1),
      );
      expect(find.text('Sortie passée'), findsOneWidget);

      await tester.tap(find.text('Non lues'));
      for (int i = 0; i < 4; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(find.text('Sortie à venir'), findsOneWidget);
      expect(find.text('Sortie passée'), findsNothing);
    });
  });
}
