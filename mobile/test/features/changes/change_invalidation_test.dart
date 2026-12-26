import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderOrFamily;
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/changes/change_invalidation.dart';
import 'package:pedalons/features/gpxtools/providers/gpx_preview_provider.dart';
import 'package:pedalons/features/rides/providers/ride_detail_provider.dart';
import 'package:pedalons/features/rides/providers/ride_stories_provider.dart';
import 'package:pedalons/features/rides/providers/ride_weather_provider.dart';
import 'package:pedalons/features/routes/providers/route_detail_provider.dart';
import 'package:pedalons/features/teams/providers/team_providers.dart';
import 'package:pedalons/features/trips/providers/trip_detail_provider.dart';
import 'package:pedalons/features/trips/providers/trip_weather_provider.dart';
import 'package:pedalons/features/feed/providers/publication_feed_provider.dart';
import 'package:pedalons/features/routes/providers/route_list_provider.dart';
import 'package:pedalons/features/calendar/providers/calendar_month_provider.dart';
import 'package:pedalons/features/home/providers/next_ride_provider.dart';
import 'package:pedalons/features/rides/providers/ride_editor_providers.dart';

/// La table de traduction du canal de changements (ledger `MOB-210`) : un
/// événement invalide les bons providers, pas les autres. Les invalidations
/// passent par un vrai `ProviderContainer` (ce que `Ref.invalidate` reçoit en
/// production) et sont aussi relevées pour être comparées.
void main() {
  const RideKey ride = RideKey(teamSlug: 'n-peloton', rideSlug: 'np-1');
  const TripKey trip = TripKey(teamSlug: 'n-peloton', tripSlug: 'alpes');
  const RouteKey route = RouteKey(teamSlug: 'n-peloton', routeSlug: 'col');

  late ProviderContainer container;
  late List<ProviderOrFamily> seen;
  late List<String?> reloaded;

  setUp(() {
    container = ProviderContainer();
    addTearDown(container.dispose);
    seen = <ProviderOrFamily>[];
    reloaded = <String?>[];
  });

  void send(
    ChangeEventDtoTypeType type,
    List<String> natures, {
    String? team = 'n-peloton',
    String? slug,
    String id = 'x1',
  }) {
    invalidateForChange(
      (ProviderOrFamily p) {
        seen.add(p);
        container.invalidate(p);
      },
      ChangeEventDto(
        type: type,
        id: id,
        natures: natures,
        team: team,
        slug: slug,
      ),
      reloadGeometries: reloaded.add,
    );
  }

  test('WEATHER d\'une sortie : sa météo, rien d\'autre', () {
    send(ChangeEventDtoTypeType.ride, <String>['WEATHER'], slug: 'np-1');
    expect(seen, <ProviderOrFamily>[rideWeatherProvider(ride)]);
  });

  test('WEATHER d\'un voyage : sa météo, rien d\'autre', () {
    send(ChangeEventDtoTypeType.trip, <String>['WEATHER'], slug: 'alpes');
    expect(seen, <ProviderOrFamily>[tripWeatherProvider(trip)]);
  });

  test('WEATHER d\'un aperçu : sa météo, pas sa fiche', () {
    send(
      ChangeEventDtoTypeType.preview,
      <String>['WEATHER'],
      team: null,
      id: 'p-uuid',
    );
    expect(seen, <ProviderOrFamily>[gpxPreviewWeatherProvider('p-uuid')]);
  });

  test('STORY : ce qui a été écrit après la sortie, pas la fiche', () {
    send(ChangeEventDtoTypeType.ride, <String>['STORY'], slug: 'np-1');
    expect(seen, <ProviderOrFamily>[rideStoriesProvider(ride)]);
  });

  test('STORY à côté d\'une autre nature : les deux', () {
    send(ChangeEventDtoTypeType.ride, <String>[
      'STORY',
      'WEATHER',
    ], slug: 'np-1');
    expect(seen, <ProviderOrFamily>[
      rideStoriesProvider(ride),
      rideWeatherProvider(ride),
    ]);
  });

  test('une sortie modifiée : détail, météo et fils', () {
    send(ChangeEventDtoTypeType.ride, <String>[
      'EDITED',
      'TRACK',
    ], slug: 'np-1');
    expect(seen, contains(rideDetailProvider(ride)));
    expect(seen, contains(rideWeatherProvider(ride)));
    expect(seen, contains(publicationFeedProvider));
    expect(seen, isNot(contains(tripDetailProvider(trip))));
    expect(seen, isNot(contains(routeDetailProvider(route))));
  });

  test('WEATHER avec une autre nature relit tout, pas seulement la météo', () {
    send(ChangeEventDtoTypeType.ride, <String>[
      'WEATHER',
      'STATUS',
    ], slug: 'np-1');
    expect(seen, contains(rideDetailProvider(ride)));
  });

  test('un voyage modifié : détail et météo du voyage', () {
    send(ChangeEventDtoTypeType.trip, <String>['STATUS'], slug: 'alpes');
    expect(seen, contains(tripDetailProvider(trip)));
    expect(seen, contains(tripWeatherProvider(trip)));
    expect(seen, isNot(contains(rideDetailProvider(ride))));
  });

  test('TRACK d\'un parcours : le parcours et les géométries des sorties', () {
    send(ChangeEventDtoTypeType.route, <String>['TRACK'], slug: 'col');
    expect(seen, contains(routeDetailProvider(route)));
    expect(seen, contains(routeListProvider));
    expect(reloaded, <String?>['col']);
    expect(seen, contains(rideDetailProvider));
    expect(seen, contains(tripDetailProvider));
    expect(seen, contains(rideWeatherProvider));
    expect(seen, contains(tripWeatherProvider));
  });

  test(
    'ELEVATION_HD, DELETED, RESTORED d\'un parcours : les sorties aussi',
    () {
      for (final String nature in <String>[
        'ELEVATION_HD',
        'DELETED',
        'RESTORED',
      ]) {
        seen.clear();
        reloaded.clear();
        send(ChangeEventDtoTypeType.route, <String>[nature], slug: 'col');
        expect(reloaded, <String?>['col'], reason: nature);
        expect(seen, contains(rideDetailProvider), reason: nature);
      }
    },
  );

  test(
    'THUMBNAIL ou EDITED d\'un parcours : ni les géométries ni les sorties',
    () {
      for (final String nature in <String>['THUMBNAIL', 'EDITED']) {
        send(ChangeEventDtoTypeType.route, <String>[nature], slug: 'col');
        expect(seen, isNot(contains(rideDetailProvider)), reason: nature);
        expect(reloaded, isEmpty, reason: nature);
      }
    },
  );

  test('EDITED d\'un parcours relit son détail', () {
    send(ChangeEventDtoTypeType.route, <String>['EDITED'], slug: 'col');
    expect(seen, contains(routeDetailProvider(route)));
  });

  test('THUMBNAIL d\'un parcours : seulement ce qui montre la vignette, '
      '« Ma prochaine sortie » comprise (MOB-237, MOB-240)', () {
    send(ChangeEventDtoTypeType.route, <String>['THUMBNAIL'], slug: 'col');
    expect(seen, contains(routeListProvider));
    expect(seen, contains(nextRideProvider));
    expect(seen, isNot(contains(routeDetailProvider(route))));
    expect(seen, isNot(contains(editorRouteProvider)));
  });

  test('THUMBNAIL d\'une sortie : ni détail, ni météo, ni calendrier '
      '(MOB-237)', () {
    send(ChangeEventDtoTypeType.ride, <String>['THUMBNAIL'], slug: 'np-1');
    expect(seen, contains(publicationFeedProvider));
    expect(seen, contains(nextRideProvider));
    expect(seen, isNot(contains(rideDetailProvider(ride))));
    expect(seen, isNot(contains(rideWeatherProvider(ride))));
    expect(seen, isNot(contains(calendarMonthProvider)));
  });

  test('ELEVATION_HD d\'un parcours : géométries et détails, sans les listes '
      '(MOB-237)', () {
    send(ChangeEventDtoTypeType.route, <String>['ELEVATION_HD'], slug: 'col');
    expect(reloaded, <String?>['col']);
    expect(seen, contains(rideDetailProvider));
    expect(seen, contains(tripDetailProvider));
    expect(seen, isNot(contains(publicationFeedProvider)));
    expect(seen, isNot(contains(calendarMonthProvider)));
  });

  test('une sortie changée d\'adresse relit aussi l\'ancienne (API-260)', () {
    invalidateForChange(
      (ProviderOrFamily p) {
        seen.add(p);
        container.invalidate(p);
      },
      const ChangeEventDto(
        type: ChangeEventDtoTypeType.ride,
        id: 'x1',
        natures: <String>['EDITED'],
        team: 'n-peloton',
        slug: 'nouvelle',
        previousSlug: 'np-1',
      ),
      reloadGeometries: reloaded.add,
    );
    expect(seen, contains(rideDetailProvider(ride)));
    expect(
      seen,
      contains(
        rideDetailProvider(
          const RideKey(teamSlug: 'n-peloton', rideSlug: 'nouvelle'),
        ),
      ),
    );
  });

  test('un écran resté sous l\'ancienne adresse reçoit les signaux suivants '
      '(MOB-289)', () {
    final FormerSlugs former = FormerSlugs();
    void sendEvent(
      String slug, {
      String? previousSlug,
      String nature = 'EDITED',
    }) => invalidateForChange(
      (ProviderOrFamily p) {
        seen.add(p);
        container.invalidate(p);
      },
      ChangeEventDto(
        type: ChangeEventDtoTypeType.ride,
        id: 'x1',
        natures: <String>[nature],
        team: 'n-peloton',
        slug: slug,
        previousSlug: previousSlug,
      ),
      reloadGeometries: reloaded.add,
      formerSlugs: former,
    );
    RideKey key(String s) => RideKey(teamSlug: 'n-peloton', rideSlug: s);

    sendEvent('b', previousSlug: 'a');
    seen.clear();
    // Plus tard, l'événement ne porte que l'adresse d'aujourd'hui.
    sendEvent('b', nature: 'WEATHER');
    expect(seen, contains(rideWeatherProvider(key('b'))));
    expect(seen, contains(rideWeatherProvider(key('a'))));

    // Une deuxième nouvelle adresse garde la première.
    sendEvent('c', previousSlug: 'b');
    seen.clear();
    sendEvent('c', nature: 'WEATHER');
    expect(seen, contains(rideWeatherProvider(key('a'))));
    expect(seen, contains(rideWeatherProvider(key('b'))));
    expect(seen, contains(rideWeatherProvider(key('c'))));

    // Une autre sortie n'est pas touchée.
    seen.clear();
    sendEvent('z', nature: 'WEATHER');
    expect(seen, <ProviderOrFamily>[rideWeatherProvider(key('z'))]);
  });

  test('FormerSlugs : mémoire bornée', () {
    final FormerSlugs former = FormerSlugs(maxObjects: 2, maxPerObject: 2);
    const ChangeEventDtoTypeType t = ChangeEventDtoTypeType.ride;
    former.remember(t, 'e', 'b1', 'a1');
    former.remember(t, 'e', 'b2', 'a2');
    former.remember(t, 'e', 'b3', 'a3');
    expect(former.of(t, 'e', 'b1'), isEmpty);
    expect(former.of(t, 'e', 'b3'), <String>['a3']);
    former.remember(t, 'e', 'b3', 'x');
    former.remember(t, 'e', 'b3', 'y');
    // Les plus récentes restent.
    expect(former.of(t, 'e', 'b3'), <String>['x', 'y']);
    // Une chaîne de renommages aussi : la dernière adresse n'est pas celle
    // qu'on oublie.
    former.remember(t, 'e', 'b4', 'b3');
    expect(former.of(t, 'e', 'b4'), <String>['y', 'b3']);
    expect(former.of(t, 'e', 'b3'), isEmpty);
  });

  test('un aperçu modifié : sa fiche, sa météo et « Mes fichiers »', () {
    send(
      ChangeEventDtoTypeType.preview,
      <String>['TRACK'],
      team: null,
      id: 'p-uuid',
    );
    expect(seen, contains(gpxPreviewProvider('p-uuid')));
    expect(seen, contains(gpxPreviewWeatherProvider('p-uuid')));
    expect(seen, contains(myGpxPreviewsProvider));
  });

  test('un événement sans nature ne change rien (MOB-240)', () {
    send(ChangeEventDtoTypeType.ride, <String>[], slug: 'np-1');
    send(ChangeEventDtoTypeType.route, <String>[], slug: 'col');
    expect(seen, isEmpty);
    expect(reloaded, isEmpty);
  });

  test('un voyage sans équipe : sa météo seule passe, le reste est ignoré '
      '(MOB-240)', () {
    send(ChangeEventDtoTypeType.trip, <String>['EDITED'], team: null);
    expect(seen, isEmpty);
    send(ChangeEventDtoTypeType.trip, <String>['WEATHER'], team: null);
    expect(seen, isEmpty);
  });

  test('une nature inconnue ou un type inconnu ne change rien', () {
    send(ChangeEventDtoTypeType.ride, <String>['FUTURE'], slug: 'np-1');
    send(ChangeEventDtoTypeType.$unknown, <String>['EDITED'], slug: 'np-1');
    expect(seen, isEmpty);
  });

  test('la nature inconnue à côté d\'une connue est ignorée', () {
    send(ChangeEventDtoTypeType.ride, <String>[
      'FUTURE',
      'WEATHER',
    ], slug: 'np-1');
    expect(seen, <ProviderOrFamily>[rideWeatherProvider(ride)]);
  });

  test('un resync relit toutes les familles calculées', () {
    invalidateAllComputed((ProviderOrFamily p) {
      seen.add(p);
      container.invalidate(p);
    }, reloadGeometries: reloaded.add);
    expect(reloaded, <String?>[null]);
    expect(
      seen,
      containsAll(<ProviderOrFamily>[
        rideDetailProvider,
        rideWeatherProvider,
        tripDetailProvider,
        tripWeatherProvider,
        routeDetailProvider,
        gpxPreviewProvider,
        gpxPreviewWeatherProvider,
        publicationFeedProvider,
        routeListProvider,
        myGpxPreviewsProvider,
        // Aucun événement ne dit un module coupé (ledger `MOB-257`).
        teamDetailProvider,
        myTeamsProvider,
      ]),
    );
  });
}
