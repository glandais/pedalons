import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

void main() {
  testWidgets('dans une liste, la zone annoncée est celle du bouton (MOB-77)', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: Scaffold(
          body: ListView(
            children: <Widget>[
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: PdlButton(label: 'Charger', onPressed: () {}),
              ),
            ],
          ),
        ),
      ),
    );
    final SemanticsNode node = tester.getSemantics(find.text('Charger'));
    expect(node.rect.width, tester.getSize(find.byType(PdlButton)).width);
    handle.dispose();
  });
}
