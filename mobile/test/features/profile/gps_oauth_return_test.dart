import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/features/profile/data/gps_oauth_return.dart';
import 'package:pedalons/features/profile/data/profile_repository.dart';

class _Repository implements ProfileRepository {
  _Repository({this.refuses = false});

  final bool refuses;
  final List<(GpsServiceType, String, String)> calls =
      <(GpsServiceType, String, String)>[];

  @override
  Future<void> completeGpsConnection(
    GpsServiceType service, {
    required String code,
    required String state,
  }) async {
    calls.add((service, code, state));
    if (refuses) throw Exception('GPS_INVALID_STATE');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('le code rendu par le navigateur part avec la session', () async {
    final GpsOAuthReturn result = GpsOAuthReturn.parse(
      Uri.parse(
        'pedalons://gps/callback?service=GARMIN&returnTo=PROFILE'
        '&code=a%20code%26more%2B&state=st-1_x',
      ),
    )!;
    final _Repository repository = _Repository();

    expect(await result.complete(repository), isNull);
    expect(repository.calls, <(GpsServiceType, String, String)>[
      (GpsServiceType.garmin, 'a code&more+', 'st-1_x'),
    ]);
    expect(Uri.parse(result.location(null)).queryParameters, <String, String>{
      'gps_connected': 'garmin',
    });
  });

  test('un refus du serveur se dit sur la page de départ', () async {
    final GpsOAuthReturn result = GpsOAuthReturn.parse(
      Uri.parse(
        'pedalons://gps/callback?service=HAMMERHEAD&returnTo=DEVICE_KAROO'
        '&code=c&state=s',
      ),
    )!;

    final String? error = await result.complete(_Repository(refuses: true));
    expect(error, 'connection_failed');
    expect(result.location(error), '/karoo?gps_error=connection_failed');
  });

  test(
    "un accès refusé chez le fournisseur n'appelle pas le serveur",
    () async {
      final GpsOAuthReturn result = GpsOAuthReturn.parse(
        Uri.parse(
          'pedalons://gps/callback?service=HAMMERHEAD&returnTo=DEVICE_KAROO'
          '&error=access_denied',
        ),
      )!;
      final _Repository repository = _Repository();

      expect(await result.complete(repository), 'access_denied');
      expect(repository.calls, isEmpty);
    },
  );

  test("tout autre lien est ignoré", () {
    for (final String link in <String>[
      'https://www.pedalons.fr/gps/callback?service=GARMIN&code=c&state=s',
      'pedalons://teams/une-equipe',
      'pedalons://gps/callback?service=INCONNU&code=c&state=s',
    ]) {
      expect(GpsOAuthReturn.parse(Uri.parse(link)), isNull, reason: link);
    }
  });
}
