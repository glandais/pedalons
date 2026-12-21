import 'dart:async';
import 'dart:math' as math;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/comments/data/comment_repository.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';
import 'package:pedalons/features/teams/data/team_repository.dart';
import 'package:pedalons/features/trips/data/trip_repository.dart';
import 'package:pedalons/features/trips/presentation/pages/trip_detail_page.dart';
import 'package:pedalons/features/trips/presentation/widgets/trip_map.dart';
import 'package:pedalons/keys.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../support/content_permissions.dart';
import '../../support/localization.dart';
import 'trip_fixtures.dart';

/// MOB-37 : l'écran de `patrol_test/user_timezone_test.dart` — l'unique étape
/// d'un voyage, à 08:00 à Paris, lue par un membre dont le fuseau est celui
/// d'Auckland — ne déborde pas à 320 points de large, en français et en
/// anglais, ni à la taille de texte 1,3 : pendant le chargement, puis de haut
/// en bas. Le débordement de 32 px relevé la nuit du 2026-12-18 venait du
/// squelette de l'ancienne page d'étape (quatre pastilles de 74 en ligne),
/// partie avec elle (MOB-261).
class _Trips implements TripRepository {
  /// Le détail n'arrive que quand le test le donne : le squelette se voit.
  final Completer<TripDto> detail = Completer<TripDto>();

  @override
  Future<TripDto> getTrip(String teamSlug, String tripSlug) => detail.future;

  @override
  Future<TripWeatherDto> getTripWeather(String t, String s) =>
      Completer<TripWeatherDto>().future;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Routes implements RouteRepository {
  @override
  Future<RoutesBulkResponse> getRoutesBulk(
    String teamSlug,
    List<String> slugs, {
    bool geometry = true,
  }) async => const RoutesBulkResponse(
    routes: <RouteDetailDto>[],
    extent: BoundsDto(minLon: 0, minLat: 40, maxLon: 10, maxLat: 50),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Comments implements CommentRepository {
  @override
  Future<CommentListResponse> list(
    CommentTarget target, {
    int page = 0,
    int size = 20,
    String? parentId,
    SortDirection? sort,
  }) async => CommentListResponse(
    items: const <CommentDto>[],
    total: 0,
    itemTotal: 0,
    page: page,
    size: size,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Teams implements TeamRepository {
  @override
  Future<List<TeamDetailDto>> getMyTeams() async => <TeamDetailDto>[];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => TripMap.debugSkipNativeMap = true);
  tearDown(() {
    TripMap.debugSkipNativeMap = false;
    AppFormatters.setDisplayTimezone(null);
  });

  for (final String language in <String>['fr', 'en']) {
    for (final double scale in <double>[1, 1.3]) {
      testWidgets(
        'étape lue d\'Auckland à 320 points, $language, texte ×$scale',
        (WidgetTester tester) async {
          late final SharedPreferences prefs;
          await tester.runAsync(() async {
            await loadTestTranslations(languageCode: language);
            SharedPreferences.setMockInitialValues(<String, Object>{});
            prefs = await SharedPreferences.getInstance();
          });
          AppFormatters.setDisplayTimezone('Pacific/Auckland');
          tester.view.physicalSize = const Size(320 * 3, 640 * 3);
          tester.view.devicePixelRatio = 3;
          addTearDown(tester.view.reset);

          final TripDto trip = fixtureTrip(
            stages: <TripStageDto>[
              fixtureStage(
                index: 1,
                stageCount: 1,
                name: 'Etape antipodes 1234567',
                startPlaceName: 'Place de la Mairie',
                endPlaceName: 'Gare',
                dateTime: '2099-08-12T06:00:00Z',
                route: fixtureStageRoute(),
                commentCount: 0,
              ).copyWith(permissions: permissionsFor(member: true)),
            ],
          ).copyWith(permissions: permissionsFor(member: true));
          final _Trips trips = _Trips();
          final ProviderContainer container = ProviderContainer(
            retry: (int _, Object _) => null,
            overrides: [
              sharedPreferencesProvider.overrideWithValue(prefs),
              unitSystemProvider.overrideWithValue(UnitSystem.metric),
              tripRepositoryProvider.overrideWithValue(trips),
              routeRepositoryProvider.overrideWithValue(_Routes()),
              teamRepositoryProvider.overrideWithValue(_Teams()),
              commentRepositoryProvider.overrideWithValue(_Comments()),
              appConfigProvider.overrideWith(
                (Ref ref) => Completer<ConfigDto>().future,
              ),
            ],
          );
          addTearDown(container.dispose);
          await tester.pumpWidget(
            UncontrolledProviderScope(
              container: container,
              child: MaterialApp(
                theme: PedalonsTheme.build(Brightness.light),
                builder: (BuildContext context, Widget? child) => MediaQuery(
                  data: MediaQuery.of(context)
                      .copyWith(textScaler: TextScaler.linear(scale)),
                  child: child!,
                ),
                home: TripDetailPage(
                  teamSlug: 'n-peloton',
                  tripSlug: 'gtmc-bromance',
                  now: DateTime.utc(2026, 1, 1),
                ),
              ),
            ),
          );
          Future<void> settle() async {
            for (int i = 0; i < 16; i++) {
              await tester.pump(const Duration(milliseconds: 50));
            }
          }

          await settle();
          expect(find.byType(PdlSkeleton), findsWidgets);
          expect(tester.takeException(), isNull);

          trips.detail.complete(trip);
          await settle();
          expect(tester.takeException(), isNull);

          // Le reste de la page, bâti au défilement : jusqu'au composeur du
          // fil du voyage, le dernier de la page.
          final ScrollPosition page = tester
              .state<ScrollableState>(find.byType(Scrollable).first)
              .position;
          final Finder mention = find.textContaining(
            language == 'fr' ? 'chez vous' : 'your time',
            findRichText: true,
          );
          bool mentioned = tester.any(mention);
          int steps = 0;
          while (page.pixels < page.maxScrollExtent) {
            expect(steps++, lessThan(60));
            page.jumpTo(math.min(page.pixels + 300, page.maxScrollExtent));
            await settle();
            expect(tester.takeException(), isNull);
            mentioned = mentioned || tester.any(mention);
          }
          expect(mentioned, isTrue);
          expect(find.byKey(keys.comments.composerField), findsWidgets);
        },
      );
    }
  }
}
