import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/gpxtools/data/received_gpx_file.dart';
import 'package:pedalons/features/routes/domain/gpx_check.dart';

/// docs/LEDGER_*.md MOB-191 : le lecteur du fichier reçu. Il ne rend que la
/// copie faite pour l'app — l'écran « Fichier reçu » efface ce qu'il a reçu en
/// se fermant, une adresse hors de la copie ferait effacer un fichier de l'app.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Android', () {
    late Directory cache;
    late Directory received;
    late DeviceReceivedFileReader reader;

    setUp(() {
      cache = Directory.systemTemp.createTempSync('received_cache');
      received = Directory('${cache.path}/received')..createSync();
      reader = DeviceReceivedFileReader(
        android: true,
        temporaryDirectory: () async => cache,
      );
    });
    tearDown(() => cache.deleteSync(recursive: true));

    test('rend la copie du relais, avec son nom et sa taille', () async {
      final File copy = File('${received.path}/Col du Galibier.gpx')
        ..writeAsStringSync('<gpx></gpx>');
      final GpxFile? file = await reader.read(Uri.file(copy.path));
      expect(file, isNotNull);
      expect(file!.path, copy.path);
      expect(file.name, 'Col du Galibier.gpx');
      expect(file.size, 11);
    });

    test('refuse un fichier hors de received/', () async {
      final File prefs = File('${cache.path}/x.gpx')..writeAsStringSync('x');
      expect(await reader.read(Uri.file(prefs.path)), isNull);
    });

    test('refuse de remonter par .. ou %2e%2e', () async {
      File('${cache.path}/x.gpx').writeAsStringSync('x');
      for (final String up in <String>['..', '%2e%2e', '%2E%2E']) {
        final Uri uri = Uri.parse('file://${received.path}/$up/x.gpx');
        expect(await reader.read(uri), isNull, reason: up);
      }
    });

    test('rend null pour un %2F dans le nom, sans lever', () async {
      // `Uri.toFilePath()` lève « Illegal path character » sur un `/` encodé.
      final Uri uri = Uri.parse('file://${received.path}/a%2Fb.gpx');
      expect(() => uri.toFilePath(), throwsUnsupportedError);
      expect(await reader.read(uri), isNull);
    });

    test('refuse un fichier absent', () async {
      expect(await reader.read(Uri.file('${received.path}/parti.gpx')), isNull);
    });

    test('refuse les adresses qui ne sont pas des fichiers', () async {
      for (final String s in <String>[
        'content://com.android.providers.downloads.documents/document/12',
        'https://www.pedalons.fr/outils-gpx',
      ]) {
        expect(await reader.read(Uri.parse(s)), isNull, reason: s);
      }
    });
  });

  group('iOS', () {
    const MethodChannel channel = MethodChannel('test/received_file');
    final List<MethodCall> calls = <MethodCall>[];
    Object? reply;

    setUp(() {
      calls.clear();
      reply = null;
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, (MethodCall call) async {
            calls.add(call);
            return reply;
          });
    });
    tearDown(
      () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, null),
    );

    const DeviceReceivedFileReader reader = DeviceReceivedFileReader(
      android: false,
      channel: channel,
    );

    test('demande la copie au canal avec l\'adresse reçue', () async {
      const String url =
          'file:///private/var/mobile/Library/Mobile%20Documents/'
          'com~apple~CloudDocs/Sortie%20d%C3%A9tente.gpx';
      reply = <String, Object>{
        'path': '/tmp/received/Sortie détente.gpx',
        'name': 'Sortie détente.gpx',
        'size': 2048,
      };
      final GpxFile? file = await reader.read(Uri.parse(url));
      expect(calls.single.method, 'copy');
      expect(calls.single.arguments, <String, String>{'uri': url});
      expect(
        file,
        const GpxFile(
          path: '/tmp/received/Sortie détente.gpx',
          name: 'Sortie détente.gpx',
          size: 2048,
        ),
      );
    });

    test('pas de copie : null', () async {
      expect(
        await reader.read(Uri.parse('file:///private/var/Inbox/a.gpx')),
        isNull,
      );
      expect(calls, hasLength(1));
    });

    test(
      "une adresse qui n'est pas un fichier n'appelle pas le canal",
      () async {
        expect(await reader.read(Uri.parse('https://x.fr/a.gpx')), isNull);
        expect(calls, isEmpty);
      },
    );

    test('la clé de la copie survit à Uri : ce que Foundation encode revient tel quel', () {
      // `ReceivedFilePlugin` range la copie sous `url.absoluteString`,
      // app_links remet la même chaîne, le lecteur renvoie `uri.toString()`.
      // Foundation n'encode jamais un caractère non réservé (`%7E`, que Dart
      // ramènerait à `~`).
      for (final String s in <String>[
        'file:///private/var/mobile/Containers/Data/Application/1/Documents/Inbox/sortie.gpx',
        'file:///private/var/mobile/tmp/Boucle%20du%20Vercors%20(2).gpx',
        'file:///private/var/Inbox/Col%20d\'Izoard%20&%20Agnel!.gpx',
        'file:///private/var/Inbox/%C3%89tape%20%231%20%5Bv2%5D.gpx',
        'file:///private/var/mobile/Library/Mobile%20Documents/com~apple~CloudDocs/a.gpx',
      ]) {
        expect(Uri.parse(s).toString(), s);
      }
    });
  });
}
