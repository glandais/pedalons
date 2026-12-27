import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../auth/data/secure_storage.dart';
import '../domain/pending_message.dart';

/// Les messages en attente d'un compte, gardés dans le stockage **chiffré** du
/// téléphone (trousseau iOS, Keystore Android), jamais dans les préférences :
/// c'est le seul texte de conversation que l'app écrit sur l'appareil (ledger
/// `MSG-2`). Une file par compte, lue seulement pour lui, supprimée avec lui.
abstract class OutboxStorage {
  Future<List<PendingMessage>> read(String userId);
  Future<void> write(String userId, List<PendingMessage> messages);
}

class SecureOutboxStorage implements OutboxStorage {
  const SecureOutboxStorage();

  static const FlutterSecureStorage _storage =
      SecureTokenStorage.platformStorage;

  static String _keyOf(String userId) => 'messages_outbox_$userId';

  @override
  Future<List<PendingMessage>> read(String userId) async {
    final String? raw = await _storage.read(key: _keyOf(userId));
    if (raw == null) return <PendingMessage>[];
    final Object? json = jsonDecode(raw);
    if (json is! List<dynamic>) return <PendingMessage>[];
    return <PendingMessage>[
      for (final Object? item in json) ?PendingMessage.fromJson(item),
    ];
  }

  @override
  Future<void> write(String userId, List<PendingMessage> messages) =>
      messages.isEmpty
      ? _storage.delete(key: _keyOf(userId))
      : _storage.write(
          key: _keyOf(userId),
          value: jsonEncode(<Object>[
            for (final PendingMessage m in messages) m.toJson(),
          ]),
        );
}

final Provider<OutboxStorage> outboxStorageProvider = Provider<OutboxStorage>(
  (Ref ref) => const SecureOutboxStorage(),
);
