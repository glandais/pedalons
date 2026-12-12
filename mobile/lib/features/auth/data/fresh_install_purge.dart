import 'dart:io' show Platform;

import 'package:shared_preferences/shared_preferences.dart';

import 'secure_storage.dart';

/// Vide le jeton de session que le trousseau iOS a gardé d'une installation
/// précédente (MOB-250).
///
/// Sur iOS le trousseau survit à la désinstallation, pas les préférences. Une
/// app réinstallée retrouverait donc la session de trente jours.
///
/// **Comment on reconnaît une réinstallation.** Aucun signe laissé par les
/// versions 1.0.0 à 1.3.5 n'est sûr : leurs préférences peuvent être vides sur
/// une installation en service (le miroir des préférences n'est écrit que si
/// une valeur diffère du défaut) et le journal n'existe que depuis la 1.1. Une
/// mise à jour, qui n'a pas non plus le drapeau, ne se distingue donc pas d'une
/// réinstallation — et la prendre pour une réinstallation déconnecterait toutes
/// les personnes déjà connectées. On pose donc, dès cette version, un
/// **repère dans le trousseau** à côté du drapeau des préférences :
///
/// * drapeau absent, repère absent : première fois que cette version tourne
///   (mise à jour, ou installation neuve sans reste) — on ne purge pas, on pose
///   les deux ;
/// * drapeau absent, repère présent : les préférences ont disparu mais pas le
///   trousseau, c'est une réinstallation — on supprime le jeton ;
/// * drapeau présent : rien.
///
/// Limite : une réinstallation dont la désinstallation précédente date d'une
/// version sans repère (≤ 1.3.5) garde son jeton une fois ; il est de toute
/// façon réécrit en `first_unlock_this_device` au premier rafraîchissement, et
/// expire au bout de trente jours. Android n'est pas concerné : `allowBackup`
/// est à `false` et le stockage part avec l'app.
///
/// À appeler avant tout ce qui lit le jeton (`AuthNotifier.initialize`).
Future<void> purgeKeychainOnFreshInstall(
  SharedPreferences preferences, {
  required SecureTokenStorage tokens,
  InstallMarker? marker,
  bool? enabled,
}) async {
  if (!(enabled ?? Platform.isIOS)) return;
  if (preferences.getBool(kLaunchedBeforeKey) ?? false) return;
  final InstallMarker installMarker = marker ?? KeychainInstallMarker();
  try {
    final bool reinstalled = await installMarker.isPresent();
    if (reinstalled) await tokens.deleteRefreshToken();
    // Le drapeau avant le repère : un arrêt entre les deux laisse seulement
    // une app sans repère, jamais un repère sans drapeau (qui purgerait à tort).
    // Et pas de repère si le drapeau n'a pas été écrit : au lancement suivant
    // on y lirait une réinstallation et on déconnecterait à tort.
    final bool saved = await preferences.setBool(kLaunchedBeforeKey, true);
    if (!reinstalled && saved) await installMarker.place();
  } catch (_) {
    // Un trousseau illisible ne doit ni bloquer le démarrage ni effacer un
    // jeton : sans certitude, on ne purge pas.
  }
}

const String kLaunchedBeforeKey = 'app.launchedBefore';

/// Le repère qui, lui, survit à la désinstallation comme le jeton.
abstract class InstallMarker {
  Future<bool> isPresent();
  Future<void> place();
}

class KeychainInstallMarker implements InstallMarker {
  static const String _key = 'install_marker';

  @override
  Future<bool> isPresent() async =>
      await SecureTokenStorage.platformStorage.read(key: _key) != null;

  @override
  Future<void> place() =>
      SecureTokenStorage.platformStorage.write(key: _key, value: '1');
}
