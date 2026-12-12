import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/routes/data/route_repository.dart';

import '../../../support/content_permissions.dart';

/// Un client de parcours gréé à la main : seul `getRoutesBulk` sert ici, le
/// reste tombe dans `noSuchMethod`.
class _FakeRoutesClient implements RoutesClient {
  /// Un élément par appel, avec les slugs et le drapeau `geometry` demandés.
  final List<(List<String>, bool?)> calls = <(List<String>, bool?)>[];

  @override
  Future<RoutesBulkResponse> getRoutesBulk({
    required String teamSlug,
    List<String>? slug,
    bool? geometry = true,
  }) async {
    final List<String> slugs = slug ?? const <String>[];
    calls.add((slugs, geometry));
    // Comme le serveur : un lot avec géométrie au-delà du plafond fait 400.
    if (geometry != false && slugs.length > kRoutesBulkMaxGeometries) {
      throw StateError('400: ${slugs.length} slugs with geometry');
    }
    final int index = calls.length;
    return RoutesBulkResponse(
      routes: <RouteDetailDto>[for (final String s in slugs) _route(s)],
      // Chaque tranche décale sa boîte, l'union doit les couvrir toutes.
      extent: geometry == false
          ? null
          : BoundsDto(
              minLon: -1.0 - index,
              minLat: 47.0 - index,
              maxLon: -1.0 + index,
              maxLat: 47.0 + index,
            ),
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

RouteDetailDto _route(String slug) => RouteDetailDto(
  permissions: kNoPermissions,
  elevationState: 'HD',
  tags: const [],
  id: 'r-$slug',
  slug: slug,
  team: const TeamPublicationDto(
    enableRoutes: true,
    accessible: true,
    id: 't1',
    slug: 'n-peloton',
    name: 'N-Peloton',
    visibility: 'PUBLIC',
  ),
  name: slug,
  media: const MediaDto(
    markdown: '',
    assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
  ),
  distance: 50000,
  elevationGain: 800,
  elevationLoss: 800,
  surfaceType: 'GRAVEL',
  visibility: 'PUBLIC',
  createdBy: const PublicUserDto(id: 'u9', displayName: 'Créatrice'),
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  deleted: false,
  tracks: const <TrackDto>[],
  waypoints: const <WaypointDto>[],
);

List<String> _slugs(int n) => <String>[
  for (int i = 0; i < n; i++) 'route-${i.toString().padLeft(2, '0')}',
];

/// docs/LEDGER_*.md API-27 : le serveur refuse plus de 15 slugs par lot avec
/// géométrie, alors qu'une sortie peut en nommer jusqu'à 50.
void main() {
  test(
    '31 slugs avec géométrie partent en trois tranches, ordre gardé',
    () async {
      final _FakeRoutesClient client = _FakeRoutesClient();
      final RoutesBulkResponse response = await RouteRepository(client)
          .getRoutesBulk('n-peloton', _slugs(31));

      expect(
        client.calls.map(((List<String>, bool?) c) => c.$1.length).toList(),
        <int>[15, 15, 1],
      );
      expect(
        response.routes.map((RouteDetailDto r) => r.slug).toList(),
        _slugs(31),
      );
      // L'union des boîtes des trois tranches (décalées de 1, 2 et 3 degrés).
      expect(
        response.extent,
        const BoundsDto(minLon: -4.0, minLat: 44.0, maxLon: 2.0, maxLat: 50.0),
      );
    },
  );

  test('les doublons ne partent qu’une fois quand on découpe', () async {
    final _FakeRoutesClient client = _FakeRoutesClient();
    final List<String> slugs = <String>[..._slugs(16), ..._slugs(16)];
    final RoutesBulkResponse response = await RouteRepository(client)
        .getRoutesBulk('n-peloton', slugs);

    expect(
      client.calls.map(((List<String>, bool?) c) => c.$1.length).toList(),
      <int>[15, 1],
    );
    expect(
      response.routes.map((RouteDetailDto r) => r.slug).toList(),
      _slugs(16),
    );
  });

  test(
    '15 slugs distincts et un doublon, avec géométrie : un appel dédoublonné',
    () async {
      final _FakeRoutesClient client = _FakeRoutesClient();
      final List<String> slugs = <String>[..._slugs(15), 'route-00'];
      final RoutesBulkResponse response = await RouteRepository(client)
          .getRoutesBulk('n-peloton', slugs);

      expect(client.calls, hasLength(1));
      expect(client.calls.single.$1, _slugs(15));
      expect(response.routes, hasLength(15));
    },
  );

  test('15 slugs avec géométrie tiennent en un appel', () async {
    final _FakeRoutesClient client = _FakeRoutesClient();
    await RouteRepository(client).getRoutesBulk('n-peloton', _slugs(15));
    expect(client.calls, hasLength(1));
  });

  test('sans géométrie, un seul appel jusqu’à 50 slugs', () async {
    final _FakeRoutesClient client = _FakeRoutesClient();
    final RoutesBulkResponse response = await RouteRepository(client)
        .getRoutesBulk('n-peloton', _slugs(31), geometry: false);

    expect(client.calls, hasLength(1));
    expect(client.calls.single.$2, isFalse);
    expect(response.routes, hasLength(31));
    expect(response.extent, isNull);
  });

  test('aucun slug, aucun appel', () async {
    final _FakeRoutesClient client = _FakeRoutesClient();
    final RoutesBulkResponse response = await RouteRepository(client)
        .getRoutesBulk('n-peloton', const <String>[]);
    expect(client.calls, isEmpty);
    expect(response.routes, isEmpty);
  });
}
