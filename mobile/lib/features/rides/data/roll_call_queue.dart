import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/preferences/user_preferences_provider.dart';

/// Les coches gardées plus longtemps que le pointage lui-même n'ont plus de
/// sens : la même durée qu'au serveur et dans la politique de confidentialité.
const Duration kRollCallQueueRetention = Duration(days: 30);

/// Les coches d'un groupe que le serveur n'a pas encore confirmées.
class RollCallEntry {
  const RollCallEntry({
    required this.teamSlug,
    required this.rideSlug,
    required this.marks,
    required this.savedAt,
  });

  final String teamSlug;
  final String rideSlug;

  /// Identifiant de la personne → présente ou non. Jamais de nom.
  final Map<String, bool> marks;

  /// La dernière coche.
  final DateTime savedAt;

  Map<String, Object> toJson() => <String, Object>{
    'teamSlug': teamSlug,
    'rideSlug': rideSlug,
    'marks': marks,
    'savedAt': savedAt.millisecondsSinceEpoch,
  };

  static RollCallEntry? fromJson(Object? json) {
    if (json case {
      'teamSlug': final String teamSlug,
      'rideSlug': final String rideSlug,
      'marks': final Map<String, dynamic> marks,
      'savedAt': final int savedAt,
    }) {
      return RollCallEntry(
        teamSlug: teamSlug,
        rideSlug: rideSlug,
        marks: <String, bool>{
          for (final MapEntry<String, dynamic> m in marks.entries)
            if (m.value is bool) m.key: m.value as bool,
        },
        savedAt: DateTime.fromMillisecondsSinceEpoch(savedAt),
      );
    }
    return null;
  }
}

/// La file des pointages, une par compte (ledger `API-348`) : gardée à la
/// déconnexion, lue seulement pour le même compte, supprimée avec lui. Si
/// l'appareil refuse d'écrire, elle vit en mémoire et [persisted] le dit.
class RollCallQueue {
  RollCallQueue(this._preferences, {DateTime Function()? now})
    : _now = now ?? DateTime.now;

  final SharedPreferences _preferences;
  final DateTime Function() _now;
  final Map<String, Map<String, RollCallEntry>> _memory =
      <String, Map<String, RollCallEntry>>{};
  final Set<String> _unwritten = <String>{};
  final Map<String, int> _lost = <String, int>{};

  static const String _prefix = 'pedalons.rollCall.';

  static String keyOf(String userId) => '$_prefix$userId';

  /// Le nombre de coches perdues que la personne n'a pas encore vu : un
  /// compte, aucun identifiant de personne pointée.
  static String lostKeyOf(String userId) => 'pedalons.rollCallLost.$userId';

  bool persisted(String userId) => !_unwritten.contains(userId);

  /// Au démarrage et au premier plan : les entrées périmées de **tous** les
  /// comptes de l'appareil partent, pas seulement celles du compte connecté.
  void purge() {
    for (final String key in _preferences.getKeys().toList()) {
      if (key.startsWith(_prefix)) read(key.substring(_prefix.length));
    }
  }

  int lost(String userId) =>
      _lost[userId] ??= _preferences.getInt(lostKeyOf(userId)) ?? 0;

  Future<void> addLost(String userId, int count) =>
      _setLost(userId, lost(userId) + count);

  /// La personne a vu [count] coches perdues.
  Future<void> seeLost(String userId, int count) =>
      _setLost(userId, lost(userId) - count);

  Future<void> _setLost(String userId, int count) async {
    _lost[userId] = count < 0 ? 0 : count;
    try {
      if (count <= 0) {
        await _preferences.remove(lostKeyOf(userId));
      } else {
        await _preferences.setInt(lostKeyOf(userId), count);
      }
    } catch (_) {
      // Reste en mémoire.
    }
  }

  /// Les entrées du compte, par groupe ; les périmées sont supprimées, et
  /// leurs coches comptées perdues.
  Map<String, RollCallEntry> read(String userId) {
    final Map<String, RollCallEntry> entries = _memory[userId] ??= _load(
      userId,
    );
    final DateTime limit = _now().subtract(kRollCallQueueRetention);
    final int before = entries.length;
    int expired = 0;
    entries.removeWhere((String _, RollCallEntry e) {
      if (e.marks.isEmpty) return true;
      if (!e.savedAt.isBefore(limit)) return false;
      expired += e.marks.length;
      return true;
    });
    if (entries.length != before) _store(userId);
    // Jamais en silence.
    if (expired > 0) addLost(userId, expired);
    return Map<String, RollCallEntry>.of(entries);
  }

  /// Remplace l'entrée d'un groupe, `null` ou vide : la retire.
  Future<void> put(String userId, String groupId, RollCallEntry? entry) {
    read(userId);
    final Map<String, RollCallEntry> entries = _memory[userId]!;
    if (entry == null || entry.marks.isEmpty) {
      entries.remove(groupId);
    } else {
      entries[groupId] = entry;
    }
    return _store(userId);
  }

  /// Le compte est supprimé : sa file part avec lui.
  Future<void> clear(String userId) async {
    _memory[userId] = <String, RollCallEntry>{};
    await _setLost(userId, 0);
    await _store(userId);
  }

  Map<String, RollCallEntry> _load(String userId) {
    final Map<String, RollCallEntry> entries = <String, RollCallEntry>{};
    try {
      final String? raw = _preferences.getString(keyOf(userId));
      if (raw == null) return entries;
      final Object? json = jsonDecode(raw);
      if (json is! Map<String, dynamic>) return entries;
      for (final MapEntry<String, dynamic> e in json.entries) {
        final RollCallEntry? entry = RollCallEntry.fromJson(e.value);
        if (entry != null) entries[e.key] = entry;
      }
    } catch (_) {
      // Illisible : rien à envoyer, l'écriture suivante la remplace.
    }
    return entries;
  }

  Future<void> _store(String userId) async {
    final Map<String, RollCallEntry> entries = _memory[userId]!;
    bool written;
    try {
      written = entries.isEmpty
          ? await _preferences.remove(keyOf(userId))
          : await _preferences.setString(
              keyOf(userId),
              jsonEncode(<String, Object>{
                for (final MapEntry<String, RollCallEntry> e in entries.entries)
                  e.key: e.value.toJson(),
              }),
            );
    } catch (_) {
      written = false;
    }
    if (written) {
      _unwritten.remove(userId);
    } else {
      _unwritten.add(userId);
    }
  }
}

final Provider<RollCallQueue> rollCallQueueProvider = Provider<RollCallQueue>(
  (ref) => RollCallQueue(
    ref.watch(sharedPreferencesProvider),
    now: ref.watch(rollCallClockProvider),
  ),
);

/// L'horloge du pointage, remplacée dans les tests.
final Provider<DateTime Function()> rollCallClockProvider =
    Provider<DateTime Function()>((ref) => DateTime.now);
