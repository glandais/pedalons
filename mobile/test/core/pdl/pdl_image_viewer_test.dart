import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:pedalons/core/pdl/pdl.dart';
import 'package:pedalons/core/theme/pdl_colors.dart';
import 'package:pedalons/core/theme/pdl_icons.dart';
import 'package:pedalons/core/theme/pedalons_theme.dart';

/// Fournisseur d'image qui n'aboutit jamais : la visionneuse reste en chargement.
class _PendingProvider extends ImageProvider<_PendingProvider> {
  @override
  Future<_PendingProvider> obtainKey(ImageConfiguration configuration) =>
      SynchronousFuture<_PendingProvider>(this);

  @override
  ImageStreamCompleter loadImage(
    _PendingProvider key,
    ImageDecoderCallback decode,
  ) => OneFrameImageStreamCompleter(Completer<ImageInfo>().future);
}

/// Fournisseur d'image qui échoue.
class _FailingProvider extends ImageProvider<_FailingProvider> {
  @override
  Future<_FailingProvider> obtainKey(ImageConfiguration configuration) =>
      SynchronousFuture<_FailingProvider>(this);

  @override
  ImageStreamCompleter loadImage(
    _FailingProvider key,
    ImageDecoderCallback decode,
  ) => OneFrameImageStreamCompleter(
    Future<ImageInfo>.error(Exception('échec de chargement')),
  );
}

void main() {
  Future<void> pump(WidgetTester tester, ImageProvider provider) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: PedalonsTheme.build(Brightness.light),
        home: PdlImageViewer(
          imageProvider: provider,
          closeSemanticLabel: 'Fermer',
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
  }

  testWidgets('image en attente : le chargement du design system', (
    WidgetTester tester,
  ) async {
    await pump(tester, _PendingProvider());

    expect(
      find.byKey(const ValueKey<String>('pdl-image-viewer-loading')),
      findsOneWidget,
    );
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    final CircularProgressIndicator ring = tester
        .widget<CircularProgressIndicator>(
          find.byType(CircularProgressIndicator),
        );
    expect(ring.color, PdlColors.of(Brightness.light).onPrimary);
  });

  testWidgets('image en échec : l\'erreur du design system', (
    WidgetTester tester,
  ) async {
    await pump(tester, _FailingProvider());

    expect(
      find.byKey(const ValueKey<String>('pdl-image-viewer-error')),
      findsOneWidget,
    );
    expect(find.byType(CircularProgressIndicator), findsNothing);
    final Icon icon = tester.widget<Icon>(
      find.byKey(const ValueKey<String>('pdl-image-viewer-error')),
    );
    expect(icon.icon, PdlIcons.brokenImage);
    expect(icon.icon, isNot(Icons.broken_image));
  });
}
