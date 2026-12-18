import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/features/auth/data/fresh_install_purge.dart';
import 'package:pedalons/features/auth/data/secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Tokens extends Fake implements SecureTokenStorage {
  String? token;
  @override
  Future<void> deleteRefreshToken() async => token = null;
}

class _Marker implements InstallMarker {
  _Marker({this.present = false});
  bool present;
  @override
  Future<bool> isPresent() async => present;
  @override
  Future<void> place() async => present = true;
}

class _ThrowingMarker implements InstallMarker {
  @override
  Future<bool> isPresent() async => throw StateError('keychain');
  @override
  Future<void> place() async {}
}

class _FailingPrefs extends Fake implements SharedPreferences {
  @override
  bool? getBool(String key) => null;
  @override
  Future<bool> setBool(String key, bool value) async => false;
}

void main() {
  late _Tokens tokens;

  setUp(() => tokens = _Tokens()..token = 'rt');

  Future<SharedPreferences> prefs() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    return SharedPreferences.getInstance();
  }

  test('reinstall: marker survived, flag gone -> token deleted', () async {
    final p = await prefs();
    final marker = _Marker(present: true);
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: marker,
      enabled: true,
    );
    expect(tokens.token, isNull);
    expect(p.getBool(kLaunchedBeforeKey), isTrue);
    expect(marker.present, isTrue);
  });

  test('update of a running app: no flag, no marker -> token kept', () async {
    final p = await prefs();
    final marker = _Marker();
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: marker,
      enabled: true,
    );
    expect(tokens.token, 'rt');
    expect(p.getBool(kLaunchedBeforeKey), isTrue);
    expect(marker.present, isTrue);
  });

  test(
    'later launches keep the token; a reinstall afterwards is caught',
    () async {
      final p = await prefs();
      final marker = _Marker();
      for (var i = 0; i < 3; i++) {
        await purgeKeychainOnFreshInstall(
          p,
          tokens: tokens,
          marker: marker,
          enabled: true,
        );
        expect(tokens.token, 'rt');
      }
      // Reinstall: the preferences go, the marker stays.
      final fresh = await prefs();
      await purgeKeychainOnFreshInstall(
        fresh,
        tokens: tokens,
        marker: marker,
        enabled: true,
      );
      expect(tokens.token, isNull);
    },
  );

  test('after a purge, a new sign-in survives later launches', () async {
    final p = await prefs();
    final marker = _Marker(present: true);
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: marker,
      enabled: true,
    );
    expect(tokens.token, isNull);
    // The person signs in again after the reinstall.
    tokens.token = 'rt2';
    for (var i = 0; i < 3; i++) {
      await purgeKeychainOnFreshInstall(
        p,
        tokens: tokens,
        marker: marker,
        enabled: true,
      );
      expect(tokens.token, 'rt2');
      expect(marker.present, isTrue);
    }
  });

  test('Patrol start (keychain wiped, then token saved): token kept', () async {
    final p = await prefs();
    final marker = _Marker(); // clearAll() removed it too
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: marker,
      enabled: true,
    );
    expect(tokens.token, 'rt');
  });

  test('not iOS: nothing happens', () async {
    final p = await prefs();
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: _Marker(present: true),
      enabled: false,
    );
    expect(tokens.token, 'rt');
    expect(p.getBool(kLaunchedBeforeKey), isNull);
  });

  test('unreadable keychain: no purge, no crash', () async {
    final p = await prefs();
    await purgeKeychainOnFreshInstall(
      p,
      tokens: tokens,
      marker: _ThrowingMarker(),
      enabled: true,
    );
    expect(tokens.token, 'rt');
  });

  test('flag not saved: marker not placed', () async {
    final marker = _Marker();
    await purgeKeychainOnFreshInstall(
      _FailingPrefs(),
      tokens: tokens,
      marker: marker,
      enabled: true,
    );
    expect(tokens.token, 'rt');
    expect(marker.present, isFalse);
  });

  test('keychain storage is this-device-only after first unlock', () {
    expect(
      SecureTokenStorage.platformStorage.iOptions.params['accessibility'],
      KeychainAccessibility.first_unlock_this_device.name,
    );
  });
}
