import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/changes/sse_parser.dart';

/// Le parseur SSE (ledger `MOB-210`), sur la spec WHATWG et sur ce que le
/// serveur écrit vraiment : pas d'espace après les deux-points, et une ligne
/// `content-type:text/plain` avant chaque événement.
void main() {
  List<SseEvent> parse(String text) => SseParser().add(text);

  test('sans espace après les deux-points, comme le serveur', () {
    final List<SseEvent> events = parse(
      ':ok\n\ncontent-type:text/plain\nevent:change\nid:7\ndata:{"a":1}\n\n',
    );
    expect(events, hasLength(1));
    expect(events.single.event, 'change');
    expect(events.single.data, '{"a":1}');
    expect(events.single.id, '7');
  });

  test('un espace après les deux-points est retiré, un seul', () {
    final List<SseEvent> events = parse('event: change\ndata:  x\n\n');
    expect(events.single.event, 'change');
    expect(events.single.data, ' x');
  });

  test('les commentaires et les champs inconnus sont ignorés', () {
    final List<SseEvent> events = parse(
      ':ping\n:ok\nretry:5000\nfoo:bar\ncontent-type:text/plain\n\n'
      'event:resync\ndata:{}\n\n',
    );
    expect(events, hasLength(1));
    expect(events.single.event, 'resync');
    expect(events.single.data, '{}');
  });

  test('une ligne vide sans donnée ne produit rien', () {
    expect(parse('event:change\n\n'), isEmpty);
    expect(parse('\n\n\n'), isEmpty);
  });

  test('sans nom d\'événement, c\'est « message »', () {
    expect(parse('data:x\n\n').single.event, 'message');
  });

  test('plusieurs lignes data se joignent par un saut de ligne', () {
    expect(parse('data:a\ndata:b\ndata\n\n').single.data, 'a\nb\n');
  });

  test('\\r\\n, \\n et \\r terminent une ligne', () {
    final List<SseEvent> events = parse(
      'event:a\r\ndata:1\r\n\r\nevent:b\ndata:2\n\nevent:c\rdata:3\r\r',
    );
    expect(events.map((SseEvent e) => '${e.event}=${e.data}'), <String>[
      'a=1',
      'b=2',
      'c=3',
    ]);
  });

  test('coupé en morceaux n\'importe où, même résultat', () {
    const String text =
        ':ok\r\n\r\ncontent-type:text/plain\r\nevent:change\r\nid:1\r\n'
        'data:{"x":"é"}\r\n\r\nevent:resync\r\ndata:{}\r\n\r\n';
    final List<SseEvent> whole = parse(text);
    for (int size = 1; size < 12; size++) {
      final SseParser parser = SseParser();
      final List<SseEvent> got = <SseEvent>[];
      for (int i = 0; i < text.length; i += size) {
        got.addAll(
          parser.add(
            text.substring(i, i + size > text.length ? text.length : i + size),
          ),
        );
      }
      expect(
        got.map((SseEvent e) => '${e.event}|${e.data}|${e.id}'),
        whole.map((SseEvent e) => '${e.event}|${e.data}|${e.id}'),
        reason: 'morceaux de $size',
      );
    }
    expect(whole, hasLength(2));
  });

  test(
    '\\r en fin de morceau puis \\n au suivant : une seule fin de ligne',
    () {
      final SseParser parser = SseParser();
      expect(parser.add('data:x\r'), isEmpty);
      expect(parser.add('\n'), isEmpty);
      // Si le `\n` comptait pour une ligne vide, l'événement serait parti.
      expect(parser.add('\r\n'), hasLength(1));
    },
  );

  test('un événement incomplet attend sa ligne vide', () {
    final SseParser parser = SseParser();
    expect(parser.add('event:change\ndata:{"a"'), isEmpty);
    expect(parser.add(':1}\n'), isEmpty);
    expect(parser.add('\n').single.data, '{"a":1}');
  });

  test('la marque d\'ordre des octets en tête est ignorée', () {
    expect(parse('﻿data:x\n\n').single.data, 'x');
  });

  test('parseSse décode l\'UTF-8 coupé au milieu d\'un caractère', () async {
    final List<int> bytes = utf8.encode('event:change\ndata:é€\n\n');
    final Stream<List<int>> chunks = Stream<List<int>>.fromIterable(<List<int>>[
      for (final int b in bytes) <int>[b],
    ]);
    final List<SseEvent> events = await parseSse(chunks).toList();
    expect(events.single.data, 'é€');
  });
}
