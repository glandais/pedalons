import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_timezone/flutter_timezone.dart';

import '../../../core/utils/formatters.dart';
import '../domain/team_form.dart';

/// Le nom IANA que rend l'appareil, gardé s'il est dans la base de fuseaux de
/// l'app ([AppFormatters.timezoneNames], ce que le serveur sait lire aussi) ;
/// sinon le défaut, [kTeamDefaultTimezone] (ledger `MOB-291`).
String teamTimezoneFromDevice(String? deviceId) {
  final String id = (deviceId ?? '').trim();
  if (id.isEmpty) return kTeamDefaultTimezone;
  return AppFormatters.timezoneNames().contains(id) ? id : kTeamDefaultTimezone;
}

/// Lit le fuseau de l'appareil ; un appareil qui ne répond pas rend le défaut.
typedef DeviceTimezoneReader = Future<String?> Function();

Future<String?> _readNative() async =>
    (await FlutterTimezone.getLocalTimezone()).identifier;

final deviceTimezoneReaderProvider = Provider<DeviceTimezoneReader>(
  (Ref ref) => _readNative,
);

/// Le fuseau proposé à une nouvelle équipe quand le profil n'en a pas : celui
/// de l'appareil, sinon `Europe/Paris`. Jamais en erreur.
final deviceTimezoneProvider = FutureProvider<String>((Ref ref) async {
  try {
    return teamTimezoneFromDevice(
      await ref.read(deviceTimezoneReaderProvider)(),
    );
  } catch (_) {
    return kTeamDefaultTimezone;
  }
});
