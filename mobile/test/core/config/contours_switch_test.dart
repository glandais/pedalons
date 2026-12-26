import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/api/generated/models/map_contours_dto.dart';
import 'package:pedalons/core/config/config_provider.dart';
import 'package:pedalons/core/config/map_style_options.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/preferences/user_preferences_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// L'interrupteur « Courbes de niveau » de la feuille des couches (MOB-252).
void main() {
  const MapContoursDto served = MapContoursDto(
    tileUrl: 'https://tiles.example/{z}/{x}/{y}',
    minZoom: 4,
    maxZoom: 13,
    attribution: 'crédit',
  );

  late SharedPreferences prefs;
  late List<PdlMapHeroSwitch> switches;

  Future<void> pump(WidgetTester tester, MapContoursDto? contours) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    prefs = await SharedPreferences.getInstance();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesProvider.overrideWithValue(prefs),
          mapContoursProvider.overrideWithValue(contours),
        ],
        child: Consumer(
          builder: (BuildContext context, WidgetRef ref, _) {
            switches = servedContoursSwitch(ref);
            return const SizedBox();
          },
        ),
      ),
    );
  }

  testWidgets('éteint par défaut, puis mémorisé', (WidgetTester tester) async {
    await pump(tester, served);
    expect(switches.single.id, 'contours');
    expect(switches.single.value, isFalse);

    switches.single.onChanged(true);
    await tester.pump();
    expect(switches.single.value, isTrue);
    expect(prefs.getBool('map.contours'), isTrue);
  });

  testWidgets('aucune source servie : pas de ligne', (
    WidgetTester tester,
  ) async {
    await pump(tester, null);
    expect(switches, isEmpty);
  });
}
