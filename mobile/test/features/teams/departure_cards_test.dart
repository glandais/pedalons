import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/core/theme/map_colors.generated.dart';
import 'package:pedalons/core/theme/map_palette.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/material.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pdl_colors.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/core/widgets/zone_mention_line.dart';
import 'package:pedalons/features/auth/data/auth_repository.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:pedalons/features/auth/domain/auth_state.dart';
import 'package:pedalons/features/auth/providers/auth_provider.dart';
import 'package:pedalons/features/calendar/presentation/widgets/agenda_card.dart';
import 'package:pedalons/features/home/presentation/widgets/week_agenda_section.dart';
import 'package:pedalons/features/rides/presentation/widgets/ride_group_place_line.dart';
import 'package:pedalons/features/rides/providers/participation_changes.dart';
import 'package:pedalons/features/teams/presentation/widgets/publication_card.dart';
import 'package:pedalons/features/routes/presentation/widgets/gps_button.dart';
import 'package:pedalons/features/trips/domain/trip_stage_route.dart';
import 'package:pedalons/features/trips/presentation/widgets/stage_card.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import '../trips/trip_fixtures.dart';

/// Ledgers `MOB-114` et `MOB-115` (règle `BRAND-8`, BRANDING §7.1, §7.8,
/// §8.3) : sur les cartes du fil, la date quitte la rangée de statistiques
/// pour la boîte du jour posée sur l'image et une ligne « Départ 09:00 » en
/// 700 sous le titre ; l'agenda met l'heure en tête et en gras ; la carte
/// d'étape ne tronque plus l'heure.
///
/// Dates en 2036 : la base des fuseaux embarquée s'arrête en 2037.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadTestTranslations);

  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    AppFormatters.setDisplayTimezone('Europe/Paris');
  });
  tearDown(() => AppFormatters.setDisplayTimezone(null));

  const TeamPublicationDto team = TeamPublicationDto(
    enableRoutes: true,
    accessible: true,
    id: 't1',
    slug: 'n-peloton',
    name: 'N-Peloton',
    visibility: 'PUBLIC',
  );
  const MediaDto media = MediaDto(
    markdown: '',
    assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
  );

  // Mardi 29 juillet 2036, 21:30 à Paris ; retour à 23:40.
  PublicationDtoRide ride({
    String dateTime = '2036-07-29T19:30:00Z',
    String endDateTime = '2036-07-29T21:40:00Z',
    bool finished = false,
    int groupCount = 2,
    String status = 'PUBLISHED',
  }) => PublicationDtoRide(
    updatedAt: '2026-01-01T00:00:00Z',
    version: 1,
    permissions: kNoPermissions,
    timezone: 'Europe/Paris',
    tags: const <TagDto>[],
    groupSummaries: const <RideGroupSummaryDto>[],
    team: team,
    id: 'r1',
    slug: 'np-665',
    name: 'N-Peloton #665',
    media: media,
    dateTime: dateTime,
    endDateTime: endDateTime,
    status: status,
    // La visibilité de son équipe : le cas ordinaire, sans badge de
    // visibilité (règle R1, KIT §9).
    visibility: 'PUBLIC',
    participantCount: 10,
    groupCount: groupCount,
    groups: const <RideGroupDto>[],
    topParticipants: const <PublicUserDto>[],
    deleted: false,
    registered: false,
    full: false,
    finished: finished,
  );

  // Du vendredi 17 octobre 2036, 09:00 à Paris, au dimanche 19.
  const PublicationDtoTrip trip = PublicationDtoTrip(
    updatedAt: '2026-01-01T00:00:00Z',
    permissions: kNoPermissions,
    team: team,
    id: 'trip1',
    slug: 'gtmc',
    name: 'GTMC',
    media: media,
    dateTime: '2036-10-17T07:00:00Z',
    timezone: 'Europe/Paris',
    endDateTime: '2036-10-19T16:00:00Z',
    status: 'PUBLISHED',
    finished: false,
    visibility: 'PUBLIC',
    participantCount: 3,
    stageCount: 3,
    stages: <TripStageDto>[],
    participants: <PublicUserDto>[],
    deleted: false,
    registered: false,
    tags: <TagDto>[],
  );

  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    double width = 1000,
    Brightness brightness = Brightness.light,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = Size(width, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          // La carte d'étape lit le ton du fond : sans config, pas de minuterie
          mapStyleProvider.overrideWith(
            (Ref ref, Brightness _) =>
                const AsyncValue<ResolvedMapStyle?>.data(null),
          ),
          unitSystemProvider.overrideWithValue(UnitSystem.metric),
          authProvider.overrideWith((ref) => _StubAuthNotifier(ref)),
          registrationOverridesProvider.overrideWith(
            (ref) => const <String, bool>{},
          ),
        ],
        child: MaterialApp(
          theme: PedalonsTheme.build(brightness),
          home: MediaQuery(
            data: MediaQueryData(
              size: Size(width, 3000),
              textScaler: TextScaler.linear(textScale),
            ),
            child: Scaffold(body: SingleChildScrollView(child: child)),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  /// Les libellés des badges de la carte, dans l'ordre.
  List<String> badgeLabels(WidgetTester tester) => tester
      .widgetList<PdlBadge>(find.byType(PdlBadge))
      .map((PdlBadge b) => b.label)
      .toList();

  Finder onImage(Type type) => find.descendant(
    of: find.byType(PdlCardMedia),
    matching: find.byType(type),
  );

  group('carte de sortie du fil', () {
    for (final (Brightness mode, String url) in <(Brightness, String)>[
      (Brightness.light, 'ride-light'),
      (Brightness.dark, 'ride-dark'),
    ]) {
      testWidgets('une sortie passée sans parcours à elle montre sa vignette, '
          'pas le dégradé — $mode (MOB-175)', (WidgetTester tester) async {
        // Le parcours porté par les groupes, ou l'image de tracé de la sortie
        // elle-même : la sortie n'a pas de parcours à elle, mais l'API sert la
        // vignette.
        await pump(
          tester,
          PublicationCard(
            publication: ride(finished: true).copyWith(
              thumbnailLightUrl: 'ride-light',
              thumbnailDarkUrl: 'ride-dark',
            ),
          ),
          brightness: mode,
        );
        expect(
          tester.widget<PdlCardMedia>(find.byType(PdlCardMedia)).imageUrl,
          url,
        );
      });
    }

    const PlaceDetailDto mairie = PlaceDetailDto(
      id: 'p1',
      name: 'Place de la Mairie',
      address: 'Huelgoat',
      startPlace: true,
      endPlace: false,
    );
    const RideGroupDto groupB = RideGroupDto(
      id: 'g-b',
      name: 'B',
      startAt: '2036-07-29T19:30:00Z',
      countParticipants: 11,
      participants: <PublicUserDto>[],
      sortOrder: 1,
      registered: true,
      full: false,
      distance: 78000,
      elevationGain: 980,
    );

    testWidgets('règle R11 : « Groupe B · Place de la Mairie » sous le départ '
        'd’une personne inscrite, le lieu seul sinon', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        PublicationCard(
          publication: ride().copyWith(
            startPlace: mairie,
            registered: true,
            registeredGroupId: 'g-b',
            registeredGroup: groupB,
          ),
        ),
      );
      final Finder line = find.byKey(keys.feed.groupPlaceLine('np-665'));
      expect(
        tester.widget<RideGroupPlaceLine>(line).label,
        'Groupe B · Place de la Mairie',
      );
      expect(find.textContaining('Huelgoat'), findsNothing);
      expect(
        tester.getTopLeft(line).dy,
        greaterThan(tester.getTopLeft(find.text('Départ 21:30')).dy),
      );

      await pump(
        tester,
        PublicationCard(publication: ride().copyWith(startPlace: mairie)),
      );
      expect(
        tester.widget<RideGroupPlaceLine>(line).label,
        'Place de la Mairie',
      );

      await pump(tester, PublicationCard(publication: ride()));
      expect(line, findsNothing);
    });

    testWidgets('règle R3 : distance et D+ d’affichage, rien sans eux', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        PublicationCard(
          publication: ride().copyWith(
            distance: 92400,
            elevationGain: 1240,
            displayDistance: 78000,
            displayElevationGain: 980,
          ),
        ),
      );
      expect(find.text(AppFormatters.formatDistance(78000)), findsOneWidget);
      expect(find.text(AppFormatters.formatElevation(980)), findsOneWidget);
      expect(find.text(AppFormatters.formatDistance(92400)), findsNothing);

      await pump(
        tester,
        PublicationCard(
          publication: ride().copyWith(distance: 92400, elevationGain: 1240),
        ),
      );
      expect(find.byIcon(PdlIcons.distance), findsNothing);
    });

    // Ledger `MOB-139`, D1 : un brouillon se badge, comme une publication.
    testWidgets('une sortie en brouillon porte « Brouillon »', (
      WidgetTester tester,
    ) async {
      await pump(tester, PublicationCard(publication: ride(status: 'DRAFT')));
      expect(badgeLabels(tester), <String>['Sortie', 'Brouillon']);

      await pump(tester, PublicationCard(publication: ride()));
      expect(badgeLabels(tester), isNot(contains('Brouillon')));
    });

    // Ledger `MOB-139`, D10 : le compteur de groupes n'a pas l'icône des
    // personnes.
    testWidgets('le compteur de groupes a sa propre icône', (
      WidgetTester tester,
    ) async {
      await pump(tester, PublicationCard(publication: ride()));
      final PdlStat groups = tester
          .widgetList<PdlStat>(find.byType(PdlStat))
          .firstWhere((PdlStat s) => s.value == '2\u00a0groupes');
      expect(groups.icon, PdlIcons.rideGroup);
      expect(groups.icon, isNot(PdlIcons.people));
    });

    testWidgets('une sortie sans groupe n’a pas de compteur de personnes', (
      WidgetTester tester,
    ) async {
      await pump(tester, PublicationCard(publication: ride(groupCount: 0)));
      expect(find.textContaining('personne'), findsNothing);
      await pump(tester, PublicationCard(publication: ride()));
      expect(find.textContaining('10\u00a0personnes'), findsOneWidget);
    });

    // Ledger `MOB-277` : les places, comme sur le site.
    testWidgets('une sortie plafonnée : « 10/16 personnes » et la barre, '
        'rouge une fois pleine ; sans plafond, ni l’un ni l’autre', (
      WidgetTester tester,
    ) async {
      final Finder bar = find.byKey(keys.feed.seatsBar(ride().slug));
      await pump(
        tester,
        PublicationCard(publication: ride().copyWith(maxParticipants: 16)),
      );
      expect(find.text('10/16\u00a0personnes'), findsOneWidget);
      expect(tester.widget<PdlProgressBar>(bar).value, 10 / 16);
      final Color? open = tester.widget<PdlProgressBar>(bar).color;

      await pump(
        tester,
        PublicationCard(
          publication: ride().copyWith(maxParticipants: 10, full: true),
        ),
      );
      expect(tester.widget<PdlProgressBar>(bar).color, isNot(open));

      await pump(tester, PublicationCard(publication: ride()));
      expect(bar, findsNothing);
    });

    testWidgets('boîte du jour posée sur l’image, « Départ 21:30 » en 700 '
        'sous le titre, et plus de date dans les statistiques', (
      WidgetTester tester,
    ) async {
      await pump(tester, PublicationCard(publication: ride()));

      expect(onImage(PdlDayBox), findsOneWidget);
      final PdlDayBox box = tester.widget<PdlDayBox>(find.byType(PdlDayBox));
      expect(box.posed, isTrue);
      expect(box.weekday, 'mar.');
      expect(box.day, '29');

      final Text headline = tester.widget<Text>(find.text('Départ 21:30'));
      expect(headline.style?.fontWeight, FontWeight.w700);
      expect(headline.style?.fontSize, 16);
      expect(find.textContaining('retour vers'), findsNothing);

      // La date n'est plus une statistique (BRAND-8).
      expect(
        tester
            .widgetList<PdlStat>(find.byType(PdlStat))
            .where((PdlStat s) => s.icon == PdlIcons.date),
        isEmpty,
      );
      // Ni « Aujourd'hui » ni « Demain » : pas de pastille.
      expect(find.byType(PdlDayPill), findsNothing);
    });

    testWidgets('demain : la pastille « Demain » en haut de l’image', (
      WidgetTester tester,
    ) async {
      final DateTime tomorrow = DateTime.now().toUtc().add(
        const Duration(days: 1),
      );
      await pump(
        tester,
        PublicationCard(
          publication: ride(
            dateTime: tomorrow.toIso8601String(),
            endDateTime: tomorrow
                .add(const Duration(hours: 3))
                .toIso8601String(),
          ),
        ),
      );

      expect(onImage(PdlDayPill), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(PdlDayPill),
          matching: find.text('Demain'),
        ),
        findsOneWidget,
      );
    });

    testWidgets('une sortie passée n’annonce pas « Aujourd’hui »', (
      WidgetTester tester,
    ) async {
      final DateTime earlier = DateTime.now().toUtc().subtract(
        const Duration(minutes: 1),
      );
      await pump(
        tester,
        PublicationCard(
          publication: ride(
            dateTime: earlier.toIso8601String(),
            endDateTime: earlier.toIso8601String(),
            finished: true,
          ),
        ),
      );

      expect(find.byType(PdlDayPill), findsNothing);
    });

    testWidgets('le lecteur d’écran lit le départ et son jour d’un tenant', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await pump(tester, PublicationCard(publication: ride()));

      expect(
        find.bySemanticsLabel('Départ 21:30, mar. 29 juil. 2036'),
        findsOneWidget,
      );
      semantics.dispose();
    });

    for (final Brightness brightness in Brightness.values) {
      testWidgets('à 320 px en ${brightness.name}, rien ne déborde', (
        WidgetTester tester,
      ) async {
        await pump(
          tester,
          PublicationCard(publication: ride()),
          width: 320,
          brightness: brightness,
          textScale: 1.3,
        );
        expect(tester.takeException(), isNull);
        expect(find.text('Départ 21:30'), findsOneWidget);
      });
    }
  });

  group('carte de voyage du fil', () {
    // Ledger `MOB-139`, D1 et D2 : « Annulé » et « Brouillon », comme la
    // sortie.
    testWidgets(
      'un voyage annulé porte « Annulé », un brouillon « Brouillon »',
      (WidgetTester tester) async {
        await pump(
          tester,
          PublicationCard(publication: trip.copyWith(status: 'CANCELLED')),
        );
        expect(badgeLabels(tester), <String>['Voyage', 'Annulé']);

        await pump(
          tester,
          PublicationCard(publication: trip.copyWith(status: 'DRAFT')),
        );
        expect(badgeLabels(tester), <String>['Voyage', 'Brouillon']);

        await pump(tester, const PublicationCard(publication: trip));
        expect(badgeLabels(tester), <String>['Voyage']);
      },
    );

    testWidgets('boîte du jour turquoise posée, « Départ 09:00 » et la plage '
        'du voyage', (WidgetTester tester) async {
      await pump(tester, const PublicationCard(publication: trip));

      expect(onImage(PdlDayBox), findsOneWidget);
      final PdlDayBox box = tester.widget<PdlDayBox>(find.byType(PdlDayBox));
      expect(box.posed, isTrue);
      expect(box.tone, isNotNull);
      expect(box.day, '17');
      expect(find.text('Départ 09:00'), findsOneWidget);
      // 2036 n'est pas l'année en cours : la plage la dit (BRANDING §8.3).
      expect(find.text('ven. 17 → dim. 19 oct. 2036'), findsOneWidget);
      expect(
        tester
            .widgetList<PdlStat>(find.byType(PdlStat))
            .where((PdlStat s) => s.icon == PdlIcons.date),
        isEmpty,
      );
    });

    testWidgets('lu d’ailleurs, la mention commente l’heure affichée', (
      WidgetTester tester,
    ) async {
      AppFormatters.setDisplayTimezone('America/New_York');
      await pump(tester, const PublicationCard(publication: trip));

      // 07:00Z en octobre : 09:00 à Paris, 03:00 à New York.
      expect(find.text('Départ 09:00'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(ZoneMentionLine),
          matching: find.textContaining('03:00'),
        ),
        findsOneWidget,
      );
    });
  });

  group('agenda du calendrier', () {
    const CalendarEventDto event = CalendarEventDto(
      id: 'e1',
      title: 'N-Peloton #665',
      start: '2036-07-29T19:30:00Z',
      allDay: false,
      type: 'RIDE',
      teamSlug: 'n-peloton',
      teamName: 'N-Peloton des collines et des vallées',
      entitySlug: 'np-665',
      registered: false,
      status: 'PUBLISHED',
      timezone: 'Europe/Paris',
      finished: false,
      startPlaceName: 'Parking du lac de la Cassière, côté plage',
    );

    // Ledger `MOB-277` : l'état complet, comme sur le site ; `BRAND-13` pour
    // la couleur unique d'un voyage et de ses étapes.
    testWidgets('un état au plus, « En cours » et « Terminée » compris', (
      WidgetTester tester,
    ) async {
      String at(int minutes) => DateTime.now()
          .toUtc()
          .add(Duration(minutes: minutes))
          .toIso8601String();
      final CalendarEventDto underWay = event.copyWith(
        start: at(-60),
        end: at(60),
      );
      final CalendarEventDto over = event.copyWith(
        start: at(-60),
        end: at(-5),
        finished: true,
      );
      for (final (CalendarEventDto e, List<String> expected)
          in <(CalendarEventDto, List<String>)>[
            (event, <String>[]),
            (underWay, <String>['En cours']),
            (over, <String>['Terminée']),
            (over.copyWith(type: 'TRIP'), <String>['Terminé']),
            // Sans fin, le serveur dit qu'elle est passée.
            (event.copyWith(finished: true), <String>['Terminée']),
            (underWay.copyWith(status: 'CANCELLED'), <String>['Annulé']),
            (underWay.copyWith(status: 'DRAFT'), <String>['Brouillon']),
          ]) {
        await pump(tester, AgendaCard(event: e));
        expect(badgeLabels(tester), expected);
        await pump(tester, WeekAgendaRow(event: e));
        expect(badgeLabels(tester), expected);
      }
    });

    test('une étape a la couleur du voyage', () {
      for (final PdlColors c in <PdlColors>[PdlColors.light, PdlColors.dark]) {
        expect(
          calendarEventColor(c, 'TRIP_STAGE'),
          calendarEventColor(c, 'TRIP'),
        );
        expect(calendarEventColor(c, 'TRIP'), c.accentTeal);
        expect(calendarEventColor(c, 'RIDE'), c.accentBlue);
      }
    });

    testWidgets('l’heure en tête et en gras, jamais tronquée, même étroit', (
      WidgetTester tester,
    ) async {
      await pump(tester, const AgendaCard(event: event), width: 260);

      // L'heure ouvre la ligne, dans son propre morceau, en 700.
      final Finder time = find.text('21:30 · ', findRichText: true);
      expect(time, findsOneWidget);
      final InlineSpan head = tester.widget<RichText>(time).text;
      final List<TextSpan> spans = <TextSpan>[];
      head.visitChildren((InlineSpan s) {
        if (s is TextSpan && s.text == '21:30') spans.add(s);
        return true;
      });
      expect(spans.single.style?.fontWeight, FontWeight.w700);
      expect(
        tester.renderObject<RenderParagraph>(time).didExceedMaxLines,
        isFalse,
      );
      // L'heure n'est plus au milieu de « Équipe · 21:30 · Lieu ».
      expect(find.textContaining('· 21:30 ·'), findsNothing);
      // Le lieu n'est plus derrière l'équipe : il a sa propre ligne (règle
      // R11).
      expect(find.textContaining('vallées · Parking'), findsNothing);
      expect(
        find.text('Parking du lac de la Cassière, côté plage'),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('règle R11 : « heure · équipe · groupe », puis le lieu sur sa '
        'ligne ; « J’y vais » sans le groupe', (WidgetTester tester) async {
      await pump(
        tester,
        AgendaCard(
          event: event.copyWith(
            teamName: 'Vélo Club des Monts',
            registered: true,
            groupName: 'B',
            startPlaceName: 'Place de la Mairie',
          ),
        ),
      );

      // « Groupe B » : un nom d'un caractère prend le mot (2026-11-12).
      expect(
        tester
            .widgetList<Text>(
              find.descendant(
                of: find.byKey(keys.calendar.agendaMeta('np-665')),
                matching: find.byType(Text),
              ),
            )
            .map((Text t) => t.data ?? t.textSpan!.toPlainText())
            .join(),
        '21:30 · Vélo Club des Monts · Groupe B',
      );
      expect(
        tester
            .widget<Text>(find.byKey(keys.calendar.agendaPlace('np-665')))
            .data,
        'Place de la Mairie',
      );
      expect(
        find.descendant(
          of: find.byKey(keys.calendar.agendaRegisteredBadge('np-665')),
          matching: find.text('J\'y vais'.toUpperCase()),
        ),
        findsOneWidget,
      );
      expect(find.textContaining('J\'Y VAIS ·'), findsNothing);
    });

    testWidgets('règle R3 : la distance d’affichage, pas celle de la sortie', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        AgendaCard(
          event: event.copyWith(
            distance: 92400,
            elevationGain: 1240,
            displayDistance: 78000,
            displayElevationGain: 980,
          ),
        ),
      );
      expect(find.text(AppFormatters.formatDistance(78000)), findsOneWidget);
      expect(find.text(AppFormatters.formatElevation(980)), findsOneWidget);
      expect(find.text(AppFormatters.formatDistance(92400)), findsNothing);

      await pump(
        tester,
        AgendaCard(event: event.copyWith(distance: 92400, elevationGain: 1240)),
      );
      expect(find.text(AppFormatters.formatDistance(92400)), findsNothing);
    });

    test('l’en-tête de jour dit le jour de semaine, et « Demain »', () {
      final DateTime day = DateTime(2036, 7, 29);
      expect(
        calendarDayLabel(day, now: DateTime(2036, 7, 29, 10)),
        'Aujourd\'hui · mardi 29 juillet',
      );
      expect(
        calendarDayLabel(day, now: DateTime(2036, 7, 28, 23)),
        'Demain · mardi 29 juillet',
      );
      expect(
        calendarDayLabel(day, now: DateTime(2036, 7, 27)),
        'mardi 29 juillet',
      );
    });
  });

  group('carte d’étape', () {
    // Mardi 12 août 2036, 08:30 à Paris.
    final TripStageDto stage = fixtureStage(
      index: 1,
      name: 'Clermont-Ferrand → Issoire par les crêtes',
      dateTime: '2036-08-12T06:30:00Z',
    );

    testWidgets('« mar. 12 août 2036 · 08:30 » sur une ligne en 600, '
        'l’heure jamais tronquée, même étroit et en grand texte', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        StageCard(
          stage: stage,
          paletteIndex: null,
          selected: false,
          onTap: () {},
        ),
        width: 300,
        textScale: 1.3,
      );

      final Finder line = find.byKey(keys.trip.stageDeparture('j1'));
      expect(line, findsOneWidget);
      final Finder text = find.descendant(
        of: line,
        matching: find.text('mar. 12 août 2036 · 08:30'),
      );
      expect(text, findsOneWidget);
      expect(tester.widget<Text>(text).style?.fontWeight, FontWeight.w600);
      expect(
        tester.renderObject<RenderParagraph>(text).didExceedMaxLines,
        isFalse,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('le trait prend la couleur donnée ; sans parcours, pas de '
        'trait (MOB-267)', (WidgetTester tester) async {
      await pump(
        tester,
        StageCard(stage: stage, paletteIndex: 1, selected: false, onTap: () {}),
      );
      expect(
        tester.widget<PdlColorTrack>(find.byType(PdlColorTrack)).color,
        MapPalette.light.multiTrackStroke(1).color,
      );

      await pump(
        tester,
        StageCard(
          stage: stage,
          paletteIndex: null,
          selected: false,
          onTap: () {},
        ),
      );
      expect(find.byType(PdlColorTrack), findsNothing);
    });

    testWidgets('règle R11 : « Départ → Arrivée » sous la date', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        StageCard(
          stage: fixtureStage(
            index: 1,
            name: 'Par les crêtes',
            startPlaceName: 'Clermont-Ferrand',
            endPlaceName: 'Issoire',
          ),
          paletteIndex: null,
          selected: false,
          onTap: () {},
        ),
      );

      expect(
        find.descendant(
          of: find.byKey(keys.trip.stagePlaces('j1')),
          matching: find.text('Clermont-Ferrand → Issoire'),
        ),
        findsOneWidget,
      );
      // Sous la date, pas à côté du titre.
      expect(
        tester.getTopLeft(find.byKey(keys.trip.stagePlaces('j1'))).dy,
        greaterThan(
          tester.getTopLeft(find.byKey(keys.trip.stageDeparture('j1'))).dy,
        ),
      );
    });

    testWidgets('plus de « GPS » sur la carte, même inscrite (ledger '
        'MOB-261) : il est dans l’en-tête de la vue de l’étape', (
      WidgetTester tester,
    ) async {
      await pump(
        tester,
        StageCard(
          stage: fixtureStage(index: 1, route: fixtureStageRoute()),
          paletteIndex: 0,
          selected: false,
          onTap: () {},
        ),
      );
      expect(find.byType(GpsButton), findsNothing);
      expect(find.byKey(keys.trip.stageGps('j1')), findsNothing);
    });

    testWidgets('« Parcours à venir » sous le nom quand la page le dit, rien '
        'sinon', (WidgetTester tester) async {
      final TripStageDto bare = fixtureStage(index: 2);
      await pump(
        tester,
        StageCard(
          stage: bare,
          paletteIndex: null,
          selected: false,
          onTap: () {},
          routePending: true,
        ),
      );
      final Finder pending = find.byKey(
        keys.trip.stageRoutePendingOnCard('j2'),
      );
      expect(tester.widget<Text>(pending).data, 'Parcours à venir');
      expect(
        tester.getTopLeft(pending).dy,
        greaterThan(tester.getTopLeft(find.text('J2')).dy),
      );

      await pump(
        tester,
        StageCard(
          stage: bare,
          paletteIndex: null,
          selected: false,
          onTap: () {},
        ),
      );
      expect(find.text('Parcours à venir'), findsNothing);
    });

    test('« Parcours à venir » : une étape à venir d’un voyage publié, sans '
        'parcours ; ni passée, ni avec un parcours, ni d’un brouillon ou d’un '
        'voyage annulé', () {
      final DateTime before = DateTime.utc(2036, 8, 1);
      final TripDto trip = fixtureTrip(dateTime: '2036-08-12T06:30:00Z');
      final TripStageDto bare = fixtureStage(
        index: 1,
        dateTime: '2036-08-12T06:30:00Z',
      );
      expect(stageRoutePending(trip, bare, now: before), isTrue);
      expect(
        stageRoutePending(trip, bare, now: DateTime.utc(2036, 8, 13)),
        isFalse,
      );
      expect(
        stageRoutePending(
          trip,
          bare.copyWith(route: fixtureStageRoute()),
          now: before,
        ),
        isFalse,
      );
      expect(
        stageRoutePending(trip.copyWith(status: 'DRAFT'), bare, now: before),
        isFalse,
      );
      expect(
        stageRoutePending(
          trip.copyWith(status: 'CANCELLED'),
          bare,
          now: before,
        ),
        isFalse,
      );
    });

    test('règle R11 : la ligne des lieux ne répète pas le titre, et se '
        'contente d’un seul lieu', () {
      expect(
        stagePlacesLine(
          fixtureStage(
            index: 1,
            name: 'Clermont-Ferrand → Issoire',
            startPlaceName: 'Clermont-Ferrand',
            endPlaceName: 'Issoire',
          ),
        ),
        isNull,
      );
      expect(
        stagePlacesLine(fixtureStage(index: 1, startPlaceName: 'Autun')),
        'Autun',
      );
      expect(stagePlacesLine(fixtureStage(index: 1)), isNull);
    });
  });
}

class _FakeAuthRepository implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeSecureStorage implements SecureTokenStorage {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(Ref ref)
    : super(_FakeAuthRepository(), _FakeSecureStorage(), ref) {
    state = const AuthState(isInitialized: true);
  }
}
