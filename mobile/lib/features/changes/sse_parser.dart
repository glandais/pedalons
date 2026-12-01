import 'dart:async';
import 'dart:convert';

/// Un événement SSE, tel que la spec le découpe : [event] vaut `message`
/// quand le flux n'en nomme pas, [data] joint ses lignes par `\n`.
class SseEvent {
  const SseEvent({required this.event, required this.data, this.id});

  final String event;
  final String data;
  final String? id;

  @override
  String toString() => 'SseEvent($event, $data, id: $id)';
}

/// Le découpage d'un flux `text/event-stream` (spec WHATWG « Server-sent
/// events »), sans réseau : on lui donne du texte par morceaux de n'importe
/// quelle taille, il rend les événements complets.
///
/// Ce que le serveur de Pédalons écrit sans espace après les deux-points
/// (`event:change`, `:ok`) et avec une ligne `content-type:text/plain` avant
/// chaque événement n'est qu'un cas des règles générales : un espace
/// optionnel après `:`, un champ inconnu ignoré, une ligne vide qui clôt
/// l'événement, une ligne qui commence par `:` qui est un commentaire, des
/// fins de ligne `\r\n`, `\n` ou `\r` (ledger `MOB-210`).
class SseParser {
  String _pending = '';
  bool _skipLeadingLf = false;
  bool _started = false;

  String _event = '';
  final StringBuffer _data = StringBuffer();
  bool _hasData = false;
  String? _id;

  /// Ajoute [chunk] et rend les événements qu'il achève.
  List<SseEvent> add(String chunk) {
    String text = chunk;
    if (!_started && text.isNotEmpty) {
      _started = true;
      // Une marque d'ordre des octets en tête de flux n'est pas du contenu.
      if (text.codeUnitAt(0) == 0xFEFF) text = text.substring(1);
    }
    if (_skipLeadingLf && text.isNotEmpty) {
      // Le `\r` qui terminait le morceau précédent était la moitié d'un `\r\n`.
      if (text.codeUnitAt(0) == 0x0A) text = text.substring(1);
      _skipLeadingLf = false;
    }
    final String buffer = _pending + text;
    final List<SseEvent> out = <SseEvent>[];
    int start = 0;
    int i = 0;
    while (i < buffer.length) {
      final int unit = buffer.codeUnitAt(i);
      if (unit != 0x0A && unit != 0x0D) {
        i++;
        continue;
      }
      _line(buffer.substring(start, i), out);
      if (unit == 0x0D) {
        if (i + 1 < buffer.length) {
          if (buffer.codeUnitAt(i + 1) == 0x0A) i++;
        } else {
          _skipLeadingLf = true;
        }
      }
      i++;
      start = i;
    }
    _pending = buffer.substring(start);
    return out;
  }

  void _line(String line, List<SseEvent> out) {
    if (line.isEmpty) {
      _dispatch(out);
      return;
    }
    if (line.startsWith(':')) return;
    final int colon = line.indexOf(':');
    final String field;
    String value;
    if (colon < 0) {
      field = line;
      value = '';
    } else {
      field = line.substring(0, colon);
      value = line.substring(colon + 1);
      if (value.startsWith(' ')) value = value.substring(1);
    }
    switch (field) {
      case 'event':
        _event = value;
      case 'data':
        if (_hasData) _data.write('\n');
        _data.write(value);
        _hasData = true;
      case 'id':
        if (!value.contains('\u0000')) _id = value;
      // `retry` et tout champ inconnu (`content-type`…) : ignorés.
    }
  }

  void _dispatch(List<SseEvent> out) {
    if (_hasData) {
      out.add(
        SseEvent(
          event: _event.isEmpty ? 'message' : _event,
          data: _data.toString(),
          id: _id,
        ),
      );
    }
    _event = '';
    _data.clear();
    _hasData = false;
  }
}

/// Les événements d'un corps de réponse en octets. Le décodage UTF-8 est
/// fait par morceaux sans couper un caractère en deux ; un événement resté
/// incomplet à la fin du flux est abandonné, comme la spec le veut.
Stream<SseEvent> parseSse(Stream<List<int>> bytes) async* {
  final SseParser parser = SseParser();
  await for (final String chunk in bytes.cast<List<int>>().transform(
    const Utf8Decoder(allowMalformed: true),
  )) {
    for (final SseEvent event in parser.add(chunk)) {
      yield event;
    }
  }
}
