import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Provider for secure token storage
final secureStorageProvider = Provider<SecureTokenStorage>((ref) {
  return SecureTokenStorage();
});

/// Secure storage for authentication tokens
class SecureTokenStorage {
  static const _refreshTokenKey = 'refresh_token';

  /// `first_unlock_this_device` : l'élément ne suit ni une sauvegarde ni un
  /// transfert vers un autre téléphone (MOB-250). Les éléments écrits avant,
  /// en `first_unlock`, restent lisibles : `flutter_secure_storage_darwin`
  /// (0.4.3, `FlutterSecureStorage.swift`, `read`) refait la lecture sur
  /// chacun des autres niveaux d'accessibilité quand le sien ne trouve rien, et
  /// `write` supprime l'ancien élément avant d'ajouter le nouveau. Le jeton se
  /// réécrit à chaque rafraîchissement : la migration se fait d'elle-même au
  /// premier lancement, sans code de notre part.
  static const FlutterSecureStorage platformStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  final FlutterSecureStorage _storage = platformStorage;

  /// Save the refresh token
  Future<void> saveRefreshToken(String token) async {
    await _storage.write(key: _refreshTokenKey, value: token);
  }

  /// Get the stored refresh token
  Future<String?> getRefreshToken() async {
    return _storage.read(key: _refreshTokenKey);
  }

  /// Delete the refresh token
  Future<void> deleteRefreshToken() async {
    await _storage.delete(key: _refreshTokenKey);
  }

  /// Clear all stored data
  Future<void> clearAll() async {
    await _storage.deleteAll();
  }
}
